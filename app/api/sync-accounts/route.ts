import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const apiKey = process.env.ZERNIO_API_KEY;
    const baseUrl = process.env.ZERNIO_BASE_URL || 'https://zernio.com/api/v1';

    const localProfile = await prisma.zernioProfile.findFirst({
      include: { user: true },
    });

    if (!localProfile) {
      return NextResponse.json({ success: false, error: 'No Zernio profile in DB' }, { status: 400 });
    }

    // 1. Fetch connected accounts from Zernio for this profile
    const response = await fetch(`${baseUrl}/accounts?profileId=${localProfile.zernioProfileId}`, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: 'Failed to fetch accounts from Zernio', raw: data },
        { status: response.status }
      );
    }

    const accounts = data.accounts || (data.data && data.data.accounts) || [];

    // 2. Upsert each account into our Supabase Database
    const savedAccounts = [];
    for (const acc of accounts) {
      const zernioAccountId = acc._id || acc.id;
      const username = acc.username || acc.name || acc.platformUsername || 'Unknown';

      const saved = await prisma.socialAccount.upsert({
        where: { zernioAccountId },
        update: {
          username: username,
          displayName: acc.name || username,
          status: 'connected',
        },
        create: {
          userId: localProfile.userId,
          zernioProfileId: localProfile.zernioProfileId,
          zernioAccountId: zernioAccountId,
          platform: acc.platform || 'instagram',
          username: username,
          displayName: acc.name || username,
          status: 'connected',
        },
      });
      savedAccounts.push(saved);
    }

    return NextResponse.json({
      success: true,
      totalConnectedOnZernio: accounts.length,
      savedAccounts,
    });
  } catch (error: unknown) {
    const err = error as { message?: string };
    return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
  }
}