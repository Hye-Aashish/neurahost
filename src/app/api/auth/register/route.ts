import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  signToken,
  hashPassword,
  checkRateLimit,
  getClientIp,
  isPlainString,
  isValidEmail,
} from '@/lib/auth';

export async function POST(request: Request) {
  try {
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

    if (!isPlainString(password, 200) || password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long' },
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
      company: isPlainString(company, 200) && company.trim() ? company.trim() : `${name.trim()}'s Organization`,
      gstin: isPlainString(gstin, 32) ? gstin.trim().toUpperCase() : '',
      phone: isPlainString(phone, 32) ? phone.trim() : '',
      walletBalance: 0,
      password: hashedPassword,
    });

    const token = signToken({
      id: newUser.id,
      role: newUser.role,
      name: newUser.name,
      email: newUser.email,
    });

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

    response.cookies.set('nh_session', token, {
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });

    return response;
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: 'Failed to create account' }, { status: 500 });
  }
}
