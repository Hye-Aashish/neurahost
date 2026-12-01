import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { db } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const session = await getSession(request);
    if (session) {
      await db.addLog({
        type: 'auth',
        action: 'User Logged Out',
        detail: `Session terminated cleanly for ${session.email}.`,
        actor: session.name,
      });
    }
  } catch {}

  const response = NextResponse.json({ success: true, message: 'Logged out successfully' });
  response.cookies.set('nh_session', '', {
    path: '/',
    maxAge: 0,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  return response;
}

