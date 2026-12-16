import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function POST(req: Request) {
  try {
    const { postUrl } = await req.json();

    if (!postUrl) {
      return NextResponse.json({ success: false, error: 'Post URL is required' }, { status: 400 });
    }

    const apiKey = process.env.ZERNIO_API_KEY;
    const baseUrl = process.env.ZERNIO_BASE_URL || 'https://zernio.com/api/v1';

    const localAccount = await prisma.socialAccount.findFirst();
    if (!localAccount) {
      return NextResponse.json({ success: false, error: 'No connected Instagram account found in database' }, { status: 400 });
    }

    // Call Zernio API to sync/verify external post
    const syncRes = await fetch(`${baseUrl}/posts/sync-external`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        accountId: localAccount.zernioAccountId,
        url: postUrl.trim(),
      }),
    });

    const syncData = await syncRes.json();
    const platformPostId = syncData.platformPostId || syncData.id || syncData.postId || null;

    return NextResponse.json({
      success: true,
      postUrl: postUrl.trim(),
      platformPostId: platformPostId,
      raw: syncData,
    });
  } catch (error: unknown) {
    const err = error as { message?: string };
    return NextResponse.json({ success: false, error: err.message || 'Failed to resolve post URL' }, { status: 500 });
  }
}