import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  ADMIN_RETURN_COOKIE,
  SESSION_COOKIE,
  createSession,
  getClientIp,
  requireAdmin,
  requireSession,
  revokeSessionByJti,
  sessionCookieOptions,
  verifyToken,
} from '@/lib/auth';
import { db } from '@/lib/db';
import { recordAudit } from '@/lib/mongo/repositories';

const IMPERSONATION_HOURS = 2;

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const body = await req.json().catch(() => ({}));
  if (!body.clientId) return NextResponse.json({ error: 'clientId required' }, { status: 400 });

  const target = await db.getUserById(String(body.clientId));
  if (!target || target.role !== 'client') {
    return NextResponse.json({ error: 'Client account not found' }, { status: 404 });
  }

  const { token, maxAgeSec } = await createSession(target, req, {
    ttlHours: IMPERSONATION_HOURS,
    impersonatedBy: auth.session.id,
  });
  await recordAudit({
    actorId: auth.session.id,
    actorName: auth.session.name,
    actorRole: auth.session.role,
    action: 'auth.impersonate_client',
    category: 'auth',
    targetType: 'user',
    targetId: target.id,
    detail: `Admin ${auth.session.email} started audited impersonation of client ${target.email}`,
    ip: getClientIp(req),
  });

  const res = NextResponse.json({
    success: true,
    redirect: '/dashboard',
    client: { id: target.id, email: target.email, name: target.name },
  });
  const adminToken = cookies().get(SESSION_COOKIE)?.value;
  if (adminToken) res.cookies.set(ADMIN_RETURN_COOKIE, adminToken, sessionCookieOptions(maxAgeSec));
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(maxAgeSec));
  return res;
}

/** Ends impersonation and restores the administrator's own session. */
export async function DELETE(req: Request) {
  const auth = await requireSession(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { session } = auth;
  if (!session.impersonatedBy) return NextResponse.json({ error: 'Not impersonating a client' }, { status: 400 });

  await revokeSessionByJti(session.jti);
  await recordAudit({
    actorId: session.impersonatedBy,
    actorName: 'Administrator',
    actorRole: 'admin',
    action: 'auth.impersonate_end',
    category: 'auth',
    targetType: 'user',
    targetId: session.id,
    detail: `Ended impersonation of client ${session.email}`,
    ip: getClientIp(req),
  });

  const adminToken = cookies().get(ADMIN_RETURN_COOKIE)?.value || '';
  const admin = verifyToken(adminToken);
  const canReturn = admin?.role === 'admin' && admin.id === session.impersonatedBy;
  const res = NextResponse.json({ success: true, redirect: canReturn ? '/admin' : '/admin/login' });
  const secondsLeft = canReturn ? Math.floor(((admin?.exp || 0) - Date.now()) / 1000) : 0;
  res.cookies.set(SESSION_COOKIE, canReturn ? adminToken : '', sessionCookieOptions(secondsLeft));
  res.cookies.set(ADMIN_RETURN_COOKIE, '', sessionCookieOptions(0));
  return res;
}