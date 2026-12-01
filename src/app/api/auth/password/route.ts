import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  requireSession,
  verifyPassword,
  hashPassword,
  checkRateLimit,
  getClientIp,
  isPlainString,
} from '@/lib/auth';

const LEGACY_DEMO_PASSWORDS: Record<string, string> = {
  'admin@neurahost.in': 'admin123',
  'rahul@vermatech.in': 'client123',
  'sneha@payindic.com': 'client123',
  'vikram@urbanbazaar.in': 'client123',
};

export async function POST(request: Request) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const ip = getClientIp(request);
    const rate = checkRateLimit(`pwd_${session.id}_${ip}`, 8, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many password change attempts. Please wait a few minutes.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { currentPassword, newPassword } = body;

    if (!isPlainString(currentPassword, 200) || !isPlainString(newPassword, 200)) {
      return NextResponse.json({ error: 'Invalid password payload' }, { status: 400 });
    }

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: 'Current password and new password are required' },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: 'New password must be at least 6 characters long' },
        { status: 400 }
      );
    }

    if (newPassword === currentPassword) {
      return NextResponse.json(
        { error: 'New password must be different from your current password' },
        { status: 400 }
      );
    }

    const user = await db.getUserById(session.id);
    if (!user) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    const storedCredential = user.password || LEGACY_DEMO_PASSWORDS[user.email.toLowerCase()] || '';
    if (!verifyPassword(currentPassword, storedCredential)) {
      return NextResponse.json(
        { error: 'Current password is incorrect' },
        { status: 401 }
      );
    }

    const newHash = hashPassword(newPassword);
    await db.updateUser(user.id, { password: newHash });

    await db.addLog({
      type: 'auth',
      action: 'Password Changed',
      detail: `Password updated securely for ${user.email}.`,
      actor: user.name,
    });

    return NextResponse.json({
      success: true,
      message: 'Password updated securely',
    });
  } catch {
    return NextResponse.json({ error: 'Failed to update password' }, { status: 500 });
  }
}

