import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin, hashPassword, isPlainString, isValidEmail } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const rawUsers = await db.getUsers();
    const users = rawUsers.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      company: u.company,
      gstin: u.gstin,
      phone: u.phone,
      walletBalance: u.walletBalance ?? 0,
      createdAt: u.createdAt,
    }));
    return NextResponse.json({ success: true, count: users.length, users });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const { name, email, role = 'client', company, gstin, phone, password } = body;

    if (!isPlainString(name, 120) || !name.trim() || !isValidEmail(email)) {
      return NextResponse.json({ error: 'Valid name and email are required' }, { status: 400 });
    }

    const existing = await db.getUserByEmail(email.trim().toLowerCase());
    if (existing) {
      return NextResponse.json({ error: 'Account with this email already exists' }, { status: 409 });
    }

    const assignedRole: 'admin' | 'client' = role === 'admin' ? 'admin' : 'client';
    const rawPassword = isPlainString(password, 200) && password.length >= 6 ? password : 'client123';
    const hashedPassword = hashPassword(rawPassword);

    const newUser = await db.createUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: assignedRole,
      company: isPlainString(company, 200) ? company.trim() : '',
      gstin: isPlainString(gstin, 32) ? gstin.trim().toUpperCase() : '',
      phone: isPlainString(phone, 32) ? phone.trim() : '',
      walletBalance: 0,
      password: hashedPassword,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        company: newUser.company,
        gstin: newUser.gstin,
        phone: newUser.phone,
        createdAt: newUser.createdAt,
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}
