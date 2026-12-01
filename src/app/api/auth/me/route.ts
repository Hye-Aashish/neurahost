import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession, signToken, isPlainString } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const session = await getSession(request);

    if (!session) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
    }

    const user = await db.getUserById(session.id);

    if (!user) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        company: user.company || '',
        gstin: user.gstin || '',
        phone: user.phone || '',
        address: user.address || '',
        city: user.city || '',
        state: user.state || '',
        pinCode: user.pinCode || '',
        walletBalance: user.walletBalance ?? 0,
        createdAt: user.createdAt,
      },
    });
  } catch {
    return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession(request);

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized: Active login session required' }, { status: 401 });
    }

    const body = await request.json();

    // Strict allow-list prevents mass assignment (role, walletBalance, password, sshKeys, twoFactorEnabled, id)
    const allowedUpdates: Record<string, string> = {};
    const stringFields = ['name', 'phone', 'company', 'gstin', 'address', 'city', 'state', 'pinCode'] as const;
    for (const field of stringFields) {
      if (body[field] !== undefined) {
        if (!isPlainString(body[field], 300)) {
          return NextResponse.json({ error: `Invalid value for ${field}` }, { status: 400 });
        }
        allowedUpdates[field] =
          field === 'gstin' ? body[field].trim().toUpperCase() : body[field].trim();
      }
    }

    if (Object.keys(allowedUpdates).length === 0) {
      return NextResponse.json({ error: 'No valid profile fields provided' }, { status: 400 });
    }

    const updated = await db.updateUser(session.id, allowedUpdates);

    if (!updated) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const res = NextResponse.json({
      success: true,
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        company: updated.company || '',
        gstin: updated.gstin || '',
        phone: updated.phone || '',
        address: updated.address || '',
        city: updated.city || '',
        state: updated.state || '',
        pinCode: updated.pinCode || '',
        walletBalance: updated.walletBalance ?? 0,
      },
    });

    if (allowedUpdates.name) {
      const newToken = signToken({
        id: updated.id,
        email: updated.email,
        name: updated.name,
        role: updated.role,
      });

      res.cookies.set('nh_session', newToken, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
        secure: process.env.NODE_ENV === 'production',
      });
    }

    return res;
  } catch (error) {
    console.error('Error updating profile:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true, message: 'Signed out successfully' });
  res.cookies.set('nh_session', '', {
    path: '/',
    maxAge: 0,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  return res;
}
