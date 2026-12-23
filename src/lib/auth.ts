import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { repos, DEFAULT_ORG_ID, genId } from './mongo/repositories';
import { requireSessionSecret, decryptOnlySecrets } from './secrets';
import { hasPermission, requiredPermissionFor, resolveRolePermissions } from './rbac';
import type { NxSession } from './nexdeploy/types';

export interface SessionUser {
  id: string;
  role: 'admin' | 'client';
  name: string;
  email: string;
  /** Registry id. Tokens without a live registry entry are rejected. */
  jti?: string;
  /** Staff role for admin accounts. Unset means full access. */
  roleSlug?: string;
  impersonatedBy?: string;
  exp?: number;
}

const DEFAULT_TTL_HOURS = 7 * 24;
const LAST_ACTIVE_REFRESH_MS = 5 * 60 * 1000;

// In-memory Rate Limiter
interface RateLimitRecord {
  count: number;
  resetAt: number;
}
const rateLimitMap = new Map<string, RateLimitRecord>();

export function getClientIp(req?: Request | NextRequest): string {
  if (!req || !req.headers) return '127.0.0.1';
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  const realIp = req.headers.get('x-real-ip');
  return realIp ? realIp.trim() : '127.0.0.1';
}

export function checkRateLimit(
  key: string,
  maxAttempts = 10,
  windowMs = 5 * 60 * 1000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  if (rateLimitMap.size > 5000) {
    Array.from(rateLimitMap.entries()).forEach(([k, v]) => {
      if (now > v.resetAt) rateLimitMap.delete(k);
    });
  }
  const record = rateLimitMap.get(key);

  if (!record || now > record.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxAttempts - 1 };
  }

  if (record.count >= maxAttempts) {
    return { allowed: false, remaining: 0 };
  }

  record.count += 1;
  return { allowed: true, remaining: maxAttempts - record.count };
}

export function resetRateLimit(key: string): void {
  rateLimitMap.delete(key);
}

// Cryptographic HMAC Session Signer & Verifier
export function signToken(data: SessionUser): string {
  const payloadObj: SessionUser = {
    id: data.id,
    role: data.role,
    name: data.name,
    email: data.email,
    jti: data.jti,
    impersonatedBy: data.impersonatedBy,
    exp: data.exp || Date.now() + DEFAULT_TTL_HOURS * 3600 * 1000,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', requireSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

export function verifyToken(token: string): SessionUser | null {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  if (!payload || !signature) return null;

  try {
    const expectedSignature = crypto
      .createHmac('sha256', requireSessionSecret())
      .update(payload)
      .digest('base64url');

    if (signature.length !== expectedSignature.length) return null;

    const isValid = crypto.timingSafeEqual(
      Buffer.from(signature, 'utf8'),
      Buffer.from(expectedSignature, 'utf8')
    );

    if (!isValid) return null;

    const jsonStr = Buffer.from(payload, 'base64url').toString('utf8');
    const user = JSON.parse(jsonStr);
    if (
      user &&
      typeof user.id === 'string' &&
      (user.role === 'admin' || user.role === 'client') &&
      typeof user.email === 'string'
    ) {
      if (typeof user.exp === 'number' && Date.now() > user.exp) {
        return null;
      }
      return user as SessionUser;
    }
  } catch {
    return null;
  }

  return null;
}

// Password Hashing & Verification (PBKDF2 SHA-512)
const PBKDF2_ITERATIONS = 100000;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 64, 'sha512')
    .toString('hex');
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${hash}`;
}

export function verifyPassword(password: string, storedHashOrPlain?: string): boolean {
  if (!password || !storedHashOrPlain || typeof password !== 'string') return false;

  // Modern format: pbkdf2$iterations$salt$hash
  if (storedHashOrPlain.startsWith('pbkdf2$')) {
    const parts = storedHashOrPlain.split('$');
    if (parts.length !== 4) return false;
    const iterations = Number(parts[1]) || PBKDF2_ITERATIONS;
    const salt = parts[2];
    const expectedHash = parts[3];
    const derived = crypto.pbkdf2Sync(password, salt, iterations, 64, 'sha512').toString('hex');
    if (derived.length !== expectedHash.length) return false;
    return crypto.timingSafeEqual(Buffer.from(derived, 'utf8'), Buffer.from(expectedHash, 'utf8'));
  }

  // Legacy salted PBKDF2 format: "salt:hash"
  if (storedHashOrPlain.includes(':')) {
    const [salt, expectedHash] = storedHashOrPlain.split(':');
    if (!salt || !expectedHash) return false;
    const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    if (hash.length !== expectedHash.length) return false;
    return crypto.timingSafeEqual(Buffer.from(hash, 'utf8'), Buffer.from(expectedHash, 'utf8'));
  }

  // Legacy plaintext seed fallback (upgraded transparently on login)
  if (password.length !== storedHashOrPlain.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(password, 'utf8'),
    Buffer.from(storedHashOrPlain, 'utf8')
  );
}

// Encryption at Rest for Sensitive Server Credentials (AES-256-GCM)
function aesKeyFrom(secret: string): Buffer {
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptSecret(plaintext?: string): string {
  if (!plaintext) return '';
  if (plaintext.startsWith('enc:v1:')) return plaintext;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKeyFrom(requireSessionSecret()), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptSecret(ciphertext?: string): string {
  if (!ciphertext) return '';
  if (!ciphertext.startsWith('enc:v1:')) {
    // Graceful compatibility for legacy unencrypted credentials in Atlas
    return ciphertext;
  }
  const parts = ciphertext.split(':');
  if (parts.length !== 5) return '';
  const [iv, tag, encrypted] = parts.slice(2).map((p) => Buffer.from(p, 'base64url'));
  for (const secret of [requireSessionSecret(), ...decryptOnlySecrets()]) {
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', aesKeyFrom(secret), iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
    } catch {
      // Authentication failed for this key; try the next one.
    }
  }
  return '';
}

// Sanitization & Validation Helpers
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isPlainString(val: unknown, maxLen = 500): val is string {
  return typeof val === 'string' && val.length <= maxLen;
}

export function isValidEmail(val: unknown): val is string {
  return typeof val === 'string' && val.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

export const SESSION_COOKIE = 'nh_session';
/** Holds the administrator's own token while they impersonate a client. */
export const ADMIN_RETURN_COOKIE = 'nh_admin_return';

export function sessionCookieOptions(maxAgeSec: number) {
  // Plain-HTTP deployments (for example a first run on a bare IP) can opt out explicitly.
  const secure = process.env.NODE_ENV === 'production' && process.env.COOKIE_INSECURE !== 'true';
  return { path: '/', maxAge: maxAgeSec, httpOnly: true, sameSite: 'lax' as const, secure };
}

/** Registers a session, then returns the signed token that refers to it. */
export async function createSession(
  user: { id: string; role: 'admin' | 'client'; name: string; email: string; roleSlug?: string },
  req: Request,
  opts: { ttlHours?: number; impersonatedBy?: string } = {}
): Promise<{ token: string; maxAgeSec: number }> {
  const settings = await repos.platformSettings.findOne({ orgId: DEFAULT_ORG_ID });
  const ttlHours = opts.ttlHours || settings?.sessionTimeoutHours || DEFAULT_TTL_HOURS;
  const now = Date.now();
  const expires = new Date(now + ttlHours * 3600 * 1000);
  const jti = crypto.randomBytes(24).toString('base64url');
  await repos.sessions.insert({
    id: genId('sess'),
    jti,
    userId: user.id,
    role: user.role,
    roleSlug: user.roleSlug,
    ip: getClientIp(req),
    userAgent: (req.headers.get('user-agent') || '').slice(0, 300),
    impersonatedBy: opts.impersonatedBy,
    revoked: false,
    createdAt: new Date(now).toISOString(),
    lastActiveAt: new Date(now).toISOString(),
    expiresAt: expires.toISOString(),
    expiresAtDate: expires,
  });
  const token = signToken({
    id: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    jti,
    impersonatedBy: opts.impersonatedBy,
    exp: expires.getTime(),
  });
  return { token, maxAgeSec: Math.floor(ttlHours * 3600) };
}

export async function revokeSessionByJti(jti?: string): Promise<void> {
  if (jti) await repos.sessions.updateOneWhere({ jti }, { revoked: true });
}

/** Ends every session of a user, optionally keeping the current one. */
export async function revokeUserSessions(userId: string, exceptJti?: string): Promise<void> {
  const open = await repos.sessions.listAll({ userId, revoked: false });
  for (const s of open) {
    if (s.jti !== exceptJti) await repos.sessions.updateById(s.id, { revoked: true });
  }
}

export async function recordLogin(
  req: Request,
  entry: { userId: string; email: string; success: boolean; reason?: string; twoFactorUsed?: boolean }
): Promise<void> {
  const now = new Date();
  await repos.loginHistory.insert({
    id: genId('login'),
    userId: entry.userId,
    email: entry.email,
    success: entry.success,
    reason: entry.reason,
    ip: getClientIp(req),
    userAgent: (req.headers.get('user-agent') || '').slice(0, 300),
    twoFactorUsed: Boolean(entry.twoFactorUsed),
    createdAt: now.toISOString(),
    createdAtDate: now,
  });
}

/** A valid signature is not enough: the session must also be registered, live and unrevoked. */
async function resolveRegisteredSession(token: string): Promise<SessionUser | null> {
  const claims = verifyToken(token);
  if (!claims?.jti) return null;
  const record: NxSession | null = await repos.sessions.findOne({ jti: claims.jti });
  if (!record || record.revoked || record.userId !== claims.id || record.role !== claims.role) return null;
  if (new Date(record.expiresAt).getTime() < Date.now()) return null;
  if (Date.now() - new Date(record.lastActiveAt).getTime() > LAST_ACTIVE_REFRESH_MS) {
    await repos.sessions.updateById(record.id, { lastActiveAt: new Date().toISOString() });
  }
  return { ...claims, roleSlug: record.roleSlug, impersonatedBy: record.impersonatedBy };
}

export async function getSession(req?: NextRequest | Request): Promise<SessionUser | null> {
  let token: string | undefined;

  if (req && 'cookies' in req && typeof (req as any).cookies?.get === 'function') {
    token = (req as any).cookies.get('nh_session')?.value;
  } else if (req && req.headers && typeof req.headers.get === 'function') {
    const cookieHeader = req.headers.get('cookie');
    if (cookieHeader) {
      const match = cookieHeader.match(/(?:^|;\s*)nh_session=([^;]+)/);
      if (match) token = decodeURIComponent(match[1]);
    }
  }

  if (!token) {
    try {
      const cookieStore = cookies();
      token = cookieStore.get('nh_session')?.value;
    } catch {
      return null;
    }
  }

  if (!token) return null;
  return resolveRegisteredSession(token);
}

/** Staff accounts with a limited role may only use the API areas that role grants. */
async function denyIfRoleLacksPermission(
  req: NextRequest | Request,
  session: SessionUser
): Promise<NextResponse | null> {
  if (session.role !== 'admin' || !session.roleSlug || session.roleSlug === 'super_admin') return null;
  const needed = requiredPermissionFor(req.method, new URL(req.url));
  if (!needed) return null;
  const granted = await resolveRolePermissions(session.roleSlug);
  if (hasPermission(granted, needed)) return null;
  return NextResponse.json(
    { error: `Forbidden: your staff role does not include "${needed}"` },
    { status: 403 }
  );
}

// Fail-Closed Authorization Guards
export async function requireSession(
  req: NextRequest | Request
): Promise<{ session: SessionUser; errorResponse?: never } | { session?: never; errorResponse: NextResponse }> {
  const session = await getSession(req);
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Active login session required' },
        { status: 401 }
      ),
    };
  }
  const denied = await denyIfRoleLacksPermission(req, session);
  if (denied) return { errorResponse: denied };
  return { session };
}

export async function requireAdmin(
  req: NextRequest | Request
): Promise<{ session: SessionUser; errorResponse?: never } | { session?: never; errorResponse: NextResponse }> {
  const session = await getSession(req);
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Administrator authentication required' },
        { status: 401 }
      ),
    };
  }
  if (session.role !== 'admin') {
    return {
      errorResponse: NextResponse.json(
        { error: 'Forbidden: Administrator privileges required for this action' },
        { status: 403 }
      ),
    };
  }
  const denied = await denyIfRoleLacksPermission(req, session);
  if (denied) return { errorResponse: denied };
  return { session };
}
