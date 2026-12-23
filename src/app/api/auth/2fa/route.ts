import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { db } from '@/lib/db';
import { checkRateLimit, isPlainString, requireSession, verifyPassword } from '@/lib/auth';
import { demoPasswordFor } from '@/lib/demo-accounts';
import { decryptVaultSecret, encryptVaultSecret, generateTotpSecret, verifyTotpCode } from '@/lib/nexdeploy/crypto';
import { recordAudit } from '@/lib/mongo/repositories';

/**
 * setup   -> stores a new secret (not yet active) and returns it for the authenticator app
 * enable  -> activates it once the user proves the app shows the right code
 * disable -> needs the account password and a current code
 */
export async function POST(request: Request) {
  const auth = await requireSession(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { session } = auth;
  if (session.impersonatedBy) {
    return NextResponse.json({ error: 'Not available while impersonating a client' }, { status: 403 });
  }
  if (!checkRateLimit(`2fa_${session.id}`, 10, 5 * 60 * 1000).allowed) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a few minutes.' }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const user = await db.getUserById(session.id);
  if (!user) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  const active = Boolean(user.twoFactorEnabled && user.totpSecretEnc);
  const audit = (action: string, detail: string) =>
    recordAudit({ actorId: user.id, actorName: user.name, actorRole: user.role, action, category: 'auth', targetId: user.id, detail });

  if (body.action === 'setup') {
    if (active) return NextResponse.json({ error: 'Two-factor login is already enabled' }, { status: 409 });
    const secret = generateTotpSecret();
    await db.updateUser(user.id, { totpSecretEnc: encryptVaultSecret(secret), twoFactorEnabled: false });
    const label = encodeURIComponent(`NeuraHost:${user.email}`);
    const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=NeuraHost&digits=6&period=30`;
    return NextResponse.json({ success: true, secret, qrDataUrl: await QRCode.toDataURL(otpauthUrl, { margin: 1, width: 220 }) });
  }

  const codeOk =
    isPlainString(body.code, 10) &&
    Boolean(user.totpSecretEnc) &&
    verifyTotpCode(decryptVaultSecret(user.totpSecretEnc), body.code);

  if (body.action === 'enable') {
    if (!codeOk) return NextResponse.json({ error: 'That code is not correct. Check the time on your phone.' }, { status: 400 });
    await db.updateUser(user.id, { twoFactorEnabled: true });
    await audit('auth.2fa_enabled', `Two-factor login enabled for ${user.email}`);
    return NextResponse.json({ success: true });
  }

  if (body.action === 'disable') {
    const passwordOk =
      isPlainString(body.password, 200) && verifyPassword(body.password, user.password || demoPasswordFor(user.email));
    if (!codeOk || !passwordOk) {
      return NextResponse.json({ error: 'Password or authenticator code is incorrect' }, { status: 400 });
    }
    await db.updateUser(user.id, { twoFactorEnabled: false, totpSecretEnc: undefined });
    await audit('auth.2fa_disabled', `Two-factor login disabled for ${user.email}`);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'Unknown 2FA action' }, { status: 400 });
}