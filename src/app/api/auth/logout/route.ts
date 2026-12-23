import { NextResponse } from 'next/server';
import { ADMIN_RETURN_COOKIE, SESSION_COOKIE, getSession, revokeSessionByJti, sessionCookieOptions } from '@/lib/auth';
import { db } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const session = await getSession(request);
    if (session) {
      await revokeSessionByJti(session.jti);
      await db.addLog({
        type: 'auth',
        action: 'User Logged Out',
        detail: `Session ended for ${session.email}.`,
        actor: session.name,
      });
    }
  } catch (err) {
    // The cookie is cleared either way; only the server-side revocation failed.
    console.error('Logout could not revoke the session:', err);
  }

  const response = NextResponse.json({ success: true, message: 'Logged out successfully' });
  response.cookies.set(SESSION_COOKIE, '', sessionCookieOptions(0));
  response.cookies.set(ADMIN_RETURN_COOKIE, '', sessionCookieOptions(0));
  return response;
}