import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const apiKey = process.env.ZERNIO_API_KEY;
    const baseUrl = process.env.ZERNIO_BASE_URL || 'https://zernio.com/api/v1';

    if (!apiKey) {
      return NextResponse.json({ success: false, error: 'ZERNIO_API_KEY missing' }, { status: 500 });
    }

    // 1. Get local profile from database
    const localProfile = await prisma.zernioProfile.findFirst();
    if (!localProfile) {
      return NextResponse.json(
        { success: false, error: 'No profile found. Please run /api/test-zernio first.' },
        { status: 400 }
      );
    }

    // 2. Ask Zernio for the Instagram OAuth Connect URL
    const response = await fetch(
      `${baseUrl}/connect/instagram?profileId=${localProfile.zernioProfileId}`,
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          error: data.message || data.error || 'Failed to get connect URL from Zernio',
          raw: data,
        },
        { status: response.status }
      );
    }

    // Zernio returns authUrl or connectUrl inside data
    const authUrl = data.authUrl || data.url || (data.data && data.data.authUrl);

    if (!authUrl) {
      return NextResponse.json(
        { success: false, error: 'No authUrl returned by Zernio API', raw: data },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, authUrl });
  } catch (error: unknown) {
    const err = error as { message?: string };
    return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
  }
}