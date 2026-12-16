import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function verifyZernioSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  try {
    const computedSignature = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(signature.toLowerCase()),
      Buffer.from(computedSignature.toLowerCase())
    );
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const webhookSecret = process.env.ZERNIO_WEBHOOK_SECRET || 'test_webhook_secret_123';

  const rawBody = await req.text();
  const signature = req.headers.get('X-Zernio-Signature');
  const eventIdHeader = req.headers.get('X-Zernio-Event-Id');

  const isValid = verifyZernioSignature(rawBody, signature, webhookSecret);

  let payload: Record<string, any> = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const eventId = eventIdHeader || payload.id || crypto.randomUUID();
  const eventType = payload.event || payload.type || 'unknown';
  const accountId = payload.account?.id || payload.accountId;

  console.log(`\n📬 WEBHOOK RECEIVED [${eventType}] - Event ID: ${eventId}`);

  // 1. Save Event to Supabase
  try {
    await prisma.webhookEvent.upsert({
      where: { eventId },
      update: { processingStatus: 'reprocessed' },
      create: {
        eventId,
        eventType,
        accountId,
        profileId: payload.profileId || payload.account?.profileId,
        payloadJson: payload,
        signatureVerified: isValid,
        processingStatus: 'received',
      },
    });
    console.log(`💾 Saved event to Supabase!`);
  } catch (dbErr) {
    console.warn('⚠️ Supabase log notice:', dbErr);
  }

  // 2. Post-Specific Filter & Match Engine
  if (eventType === 'comment.received' && payload.comment) {
    const commentText = (payload.comment.text || '').trim().toUpperCase();
    const commentPostId = payload.comment.platformPostId || payload.post?.platformPostId;
    const authorUsername = payload.comment.author?.username;

    console.log(`💬 Comment from @${authorUsername} on Post [${commentPostId || 'General'}]: "${commentText}"`);

    try {
      const activeAutomations = await prisma.automation.findMany({
        where: { status: 'active' },
      });

      // Match rules where keyword matches AND (automation is for ALL posts OR matches specific platformPostId)
      const matchingRule = activeAutomations.find((a) => {
        const keywordMatch = a.keyword.toUpperCase() === commentText;
        const postMatch = !a.platformPostId || a.platformPostId === commentPostId;
        return keywordMatch && postMatch;
      });

      if (matchingRule) {
        console.log(`🎯 AUTOMATION MATCHED for Post [${commentPostId || 'ALL'}]!`);
        console.log(`✅ Automated DM Message: "${matchingRule.dmMessage}"`);
      } else {
        console.log(`ℹ️ Comment received, but no rule matched keyword "${commentText}" on post "${commentPostId}"`);
      }
    } catch (err) {
      console.error('Error processing matching rule:', err);
    }
  }

  return NextResponse.json({ ok: true, processed: true }, { status: 200 });
}