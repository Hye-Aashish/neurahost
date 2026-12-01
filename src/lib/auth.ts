import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

export interface SessionUser {
  id: string;
  role: 'admin' | 'client';
  name: string;
  email: string;
  exp?: number;
}

const DEFAULT_DEV_SECRET = 'neurahost-jwt-hmac-sha256-production-salt-2026-v991';
export const SESSION_SECRET = process.env.SESSION_SECRET || DEFAULT_DEV_SECRET;
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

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
export function signToken(data: Omit<SessionUser, 'exp'>): string {
  const payloadObj: SessionUser = {
    id: data.id,
    role: data.role,
    name: data.name,
    email: data.email,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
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
      .createHmac('sha256', SESSION_SECRET)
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
function getAesKey(): Buffer {
  return crypto.createHash('sha256').update(SESSION_SECRET).digest();
}

export function encryptSecret(plaintext?: string): string {
  if (!plaintext) return '';
  if (plaintext.startsWith('enc:v1:')) return plaintext;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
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
  try {
    const parts = ciphertext.split(':');
    if (parts.length !== 5) return '';
    const iv = Buffer.from(parts[2], 'base64url');
    const tag = Buffer.from(parts[3], 'base64url');
    const encrypted = Buffer.from(parts[4], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getAesKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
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

// Extract & Verify Session Strictly via HMAC Signature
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
  return verifyToken(token);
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
  return { session };
}
