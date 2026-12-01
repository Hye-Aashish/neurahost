import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  signToken,
  hashPassword,
  verifyPassword,
  checkRateLimit,
  resetRateLimit,
  getClientIp,
  isPlainString,
  isValidEmail,
} from '@/lib/auth';

const LEGACY_DEMO_PASSWORDS: Record<string, string> = {
  'admin@neurahost.in': 'admin123',
  'rahul@vermatech.in': 'client123',
  'sneha@payindic.com': 'client123',
  'vikram@urbanbazaar.in': 'client123',
};

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rateLimitKey = `login_${ip}`;

    const rate = checkRateLimit(rateLimitKey, 10, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please wait 5 minutes before trying again.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { email, password, portalType } = body;

    if (!isValidEmail(email) || !isPlainString(password, 200) || !password) {
      return NextResponse.json(
        { error: 'Valid email and password are required' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await db.getUserByEmail(cleanEmail);

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    if (portalType === 'admin' && user.role !== 'admin') {
      return NextResponse.json(
        { error: 'Access Denied: Account does not have Administrator privileges.' },
        { status: 403 }
      );
    }

    const storedCredential = user.password || LEGACY_DEMO_PASSWORDS[cleanEmail] || '';
    const isPasswordValid = verifyPassword(password, storedCredential);

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Transparently upgrade plaintext or missing seed passwords to salted PBKDF2 SHA-512
    if (!user.password || !user.password.startsWith('pbkdf2$')) {
      await db.updateUser(user.id, { password: hashPassword(password) });
    }

    resetRateLimit(rateLimitKey);

    const token = signToken({
      id: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Authentication successful',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        company: user.company,
        gstin: user.gstin,
        phone: user.phone,
        walletBalance: user.walletBalance ?? 0,
      },
    });

    response.cookies.set('nh_session', token, {
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });

    await db.addLog({
      type: 'auth',
      action: 'User Logged In',
      detail: `Authenticated session initiated for ${user.email} (${user.role.toUpperCase()}).`,
      actor: user.name,
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Authentication service error' }, { status: 500 });
  }
}
