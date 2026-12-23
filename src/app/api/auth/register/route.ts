import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { repos, DEFAULT_ORG_ID } from '@/lib/mongo/repositories';
import {
  SESSION_COOKIE,
  createSession,
  sessionCookieOptions,
  hashPassword,
  checkRateLimit,
  getClientIp,
  isPlainString,
  isValidEmail,
} from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const platformSettings = await repos.platformSettings.findOne({ orgId: DEFAULT_ORG_ID });
    if (platformSettings && platformSettings.publicRegistrationEnabled === false) {
      return NextResponse.json(
        { error: 'Public registration is disabled by administrator. Contact support for an account.' },
        { status: 403 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`register_${ip}`, 10, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many registration requests. Please try again later.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { name, email, company, gstin, phone, password } = body;

    if (!isPlainString(name, 120) || !name.trim() || !isValidEmail(email)) {
      return NextResponse.json({ error: 'Valid name and email are required' }, { status: 400 });
    }

    if (!isPlainString(password, 200) || password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters long' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = await db.getUserByEmail(cleanEmail);
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
    }

    const hashedPassword = hashPassword(password);

    const newUser = await db.createUser({
      name: name.trim(),
      email: cleanEmail,
      role: 'client', // Registration can never grant admin role
      company: isPlainString(company, 200) ? company.trim() : '',
      gstin: isPlainString(gstin, 32) ? gstin.trim().toUpperCase() : '',
      phone: isPlainString(phone, 32) ? phone.trim() : '',
      walletBalance: 0,
      password: hashedPassword,
    });

    const { token, maxAgeSec } = await createSession(newUser, request);

    const response = NextResponse.json({
      success: true,
      message: 'Account created successfully',
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        company: newUser.company,
        gstin: newUser.gstin,
        phone: newUser.phone,
        walletBalance: newUser.walletBalance ?? 0,
      },
    });

    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(maxAgeSec));

    return response;
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: 'Failed to create account' }, { status: 500 });
  }
}
