import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const apiKey = process.env.ZERNIO_API_KEY;
    const baseUrl = process.env.ZERNIO_BASE_URL || 'https://zernio.com/api/v1';

    const localAccount = await prisma.socialAccount.findFirst();
    if (!localAccount) {
      return NextResponse.json({ error: 'No connected account in DB' }, { status: 400 });
    }

    // 1. Fetch automations from Zernio
    const response = await fetch(`${baseUrl}/automations?profileId=${localAccount.zernioProfileId}`, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();

    return NextResponse.json({
      success: true,
      zernioProfileId: localAccount.zernioProfileId,
      zernioResponse: data,
    });
  } catch (error: unknown) {
    const err = error as { message?: string };
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}