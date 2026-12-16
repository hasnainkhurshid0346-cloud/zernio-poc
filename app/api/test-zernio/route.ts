import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const apiKey = process.env.ZERNIO_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: 'ZERNIO_API_KEY is missing in .env.local' },
        { status: 500 }
      );
    }

    const baseUrl = process.env.ZERNIO_BASE_URL || 'https://zernio.com/api/v1';

    // 1. Call Zernio API to list profiles using native fetch
    const response = await fetch(`${baseUrl}/profiles`, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          error: data.message || data.error || `Zernio returned status ${response.status}`,
          raw: data,
        },
        { status: response.status }
      );
    }

    let zernioProfileId: string;
    const profiles = data.profiles || [];

    // 2. If no profile exists on Zernio, create one automatically!
    if (profiles.length > 0) {
      zernioProfileId = profiles[0]._id;
    } else {
      const createRes = await fetch(`${baseUrl}/profiles`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'POC Creator Profile',
          description: 'Created for testing Instagram SaaS',
        }),
      });

      const createData = await createRes.json();
      if (!createRes.ok) {
        return NextResponse.json(
          { success: false, error: 'Failed to create Zernio profile', raw: createData },
          { status: createRes.status }
        );
      }
      zernioProfileId = createData.profile._id;
    }

    // 3. Test writing to our Supabase database!
    let localUser = await prisma.user.findFirst();
    if (!localUser) {
      localUser = await prisma.user.create({
        data: {
          email: 'testcreator@example.com',
        },
      });
    }

    let localProfile = await prisma.zernioProfile.findUnique({
      where: { zernioProfileId },
    });

    if (!localProfile) {
      localProfile = await prisma.zernioProfile.create({
        data: {
          userId: localUser.id,
          zernioProfileId: zernioProfileId,
          name: 'POC Creator Profile',
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Zernio API & Supabase Database are BOTH working perfectly! 🎉',
      localUserId: localUser.id,
      zernioProfileId: zernioProfileId,
      totalZernioProfiles: profiles.length > 0 ? profiles.length : 1,
    });
  } catch (error: unknown) {
    const err = error as { message?: string };
    return NextResponse.json(
      {
        success: false,
        error: err.message || 'Server error occurred',
      },
      { status: 500 }
    );
  }
}