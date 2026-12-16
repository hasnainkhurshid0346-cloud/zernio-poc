import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { keyword, dmMessage, postUrl, platformPostId } = body;

    if (!keyword || !dmMessage) {
      return NextResponse.json(
        { success: false, error: 'Trigger keyword and DM message are required.' },
        { status: 400 }
      );
    }

    const apiKey = process.env.ZERNIO_API_KEY;
    const baseUrl = process.env.ZERNIO_BASE_URL || 'https://zernio.com/api/v1';

    const localAccount = await prisma.socialAccount.findFirst();
    if (!localAccount) {
      return NextResponse.json(
        { success: false, error: 'No connected Instagram account found in database.' },
        { status: 400 }
      );
    }

    // Call official Zernio endpoint: POST /v1/comment-automations
    const response = await fetch(`${baseUrl}/comment-automations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        profileId: localAccount.zernioProfileId,
        accountId: localAccount.zernioAccountId,
        platform: 'instagram',
        name: `Rule for ${keyword}`,
        keywords: [keyword.trim().toUpperCase()],
        matchType: 'exact',
        dmMessage: dmMessage,
        postId: platformPostId || undefined,
        status: 'active',
      }),
    });

    const data = await response.json();
    const zernioAutomationId = data._id || data.id || `auto_${Date.now()}`;

    // Save rule to Supabase DB
    const automation = await prisma.automation.create({
      data: {
        userId: localAccount.userId,
        socialAccountId: localAccount.id,
        zernioAutomationId: zernioAutomationId,
        name: `Keyword: ${keyword}`,
        keyword: keyword.trim().toUpperCase(),
        matchType: 'exact',
        dmMessage: dmMessage,
        postUrl: postUrl || null,
        platformPostId: platformPostId || null,
        status: 'active',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Automation rule created successfully!',
      automation,
      zernioResponse: data,
    });
  } catch (error: unknown) {
    const err = error as { message?: string };
    return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
  }
}