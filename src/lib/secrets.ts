/**
 * Central access to signing / encryption secrets. Edge-safe (no Node imports) because
 * the middleware uses it too.
 *
 * PUBLISHED_DEV_SECRET is committed to the repository, so it is NOT secret. It exists only so
 * that local development keeps working and so that data encrypted with it can still be read.
 */
export const PUBLISHED_DEV_SECRET = 'neurahost-jwt-hmac-sha256-production-salt-2026-v991';

/** Returns the session signing secret, or null when production has none configured. */
export function readSessionSecret(): string | null {
  const configured = process.env.SESSION_SECRET;
  if (configured) return configured;
  return process.env.NODE_ENV === 'production' ? null : PUBLISHED_DEV_SECRET;
}

export function requireSessionSecret(): string {
  const secret = readSessionSecret();
  if (!secret) {
    throw new Error('SESSION_SECRET must be set in production. See .env.example.');
  }
  return secret;
}

export function isPublishedDevSecret(): boolean {
  return readSessionSecret() === PUBLISHED_DEV_SECRET;
}

/**
 * Older secrets that may still be needed to DECRYPT stored credentials after a rotation.
 * They are never used to sign or verify sessions.
 */
export function decryptOnlySecrets(): string[] {
  const previous = (process.env.SESSION_SECRET_PREVIOUS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set([...previous, PUBLISHED_DEV_SECRET]));
}
