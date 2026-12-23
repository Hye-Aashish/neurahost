import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { demoPasswordFor, isPublicDemoPassword } from '@/lib/demo-accounts';
import { decryptVaultSecret, verifyTotpCode } from '@/lib/nexdeploy/crypto';
import {
  SESSION_COOKIE,
  createSession,
  recordLogin,
  sessionCookieOptions,
  hashPassword,
  verifyPassword,
  checkRateLimit,
  resetRateLimit,
  getClientIp,
  isPlainString,
  isValidEmail,
} from '@/lib/auth';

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
    const { email, password, portalType, totpCode } = body;

    if (!isValidEmail(email) || !isPlainString(password, 200) || !password) {
      return NextResponse.json(
        { error: 'Valid email and password are required' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    // The client address can be forged through proxy headers, so also limit per account.
    const accountKey = `login_acct_${cleanEmail}`;
    if (!checkRateLimit(accountKey, 10, 5 * 60 * 1000).allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please wait 5 minutes before trying again.' },
        { status: 429 }
      );
    }
    const user = await db.getUserByEmail(cleanEmail);

    if (!user) {
      await recordLogin(request, { userId: '', email: cleanEmail, success: false, reason: 'Unknown account' });
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    const storedCredential = user.password || demoPasswordFor(cleanEmail);
    if (!verifyPassword(password, storedCredential)) {
      await recordLogin(request, { userId: user.id, email: cleanEmail, success: false, reason: 'Wrong password' });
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

    if (process.env.NODE_ENV === 'production' && user.role === 'admin' && isPublicDemoPassword(password)) {
      await recordLogin(request, { userId: user.id, email: cleanEmail, success: false, reason: 'Public demo password' });
      return NextResponse.json(
        { error: 'This account still uses a public demo password. Set a new one with "npm run admin:set-password".' },
        { status: 403 }
      );
    }

    const needsTotp = Boolean(user.twoFactorEnabled && user.totpSecretEnc);
    if (needsTotp) {
      if (!totpCode) {
        return NextResponse.json({ success: false, requiresTwoFactor: true, error: 'Enter your 6-digit authenticator code' });
      }
      if (!isPlainString(totpCode, 10) || !verifyTotpCode(decryptVaultSecret(user.totpSecretEnc), totpCode)) {
        await recordLogin(request, { userId: user.id, email: cleanEmail, success: false, reason: 'Wrong 2FA code' });
        return NextResponse.json({ error: 'Invalid authenticator code', requiresTwoFactor: true }, { status: 401 });
      }
    }

    // Transparently upgrade plaintext or missing seed passwords to salted PBKDF2 SHA-512
    if (!user.password || !user.password.startsWith('pbkdf2$')) {
      await db.updateUser(user.id, { password: hashPassword(password) });
    }

    resetRateLimit(rateLimitKey);
    resetRateLimit(accountKey);

    const { token, maxAgeSec } = await createSession(user, request);
    await recordLogin(request, { userId: user.id, email: cleanEmail, success: true, twoFactorUsed: needsTotp });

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

    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(maxAgeSec));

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
