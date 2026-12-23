import crypto from 'crypto';
import { decryptOnlySecrets, requireSessionSecret } from '../secrets';

const CURRENT_KEY_ID = process.env.CREDENTIAL_KEY_ID || 'k1';

function deriveKey(secretInput: string): Buffer {
  return crypto.createHash('sha256').update(secretInput).digest();
}

const sessionDerivedKey = (keyId: string, secret: string) => deriveKey(`nexdeploy:vault:${keyId}:${secret}`);

function getEncryptionKey(): Buffer {
  const dedicated = process.env.CREDENTIAL_ENCRYPTION_KEY;
  return dedicated ? deriveKey(dedicated) : sessionDerivedKey(CURRENT_KEY_ID, requireSessionSecret());
}

/** Every key that may have produced an envelope, so adding or rotating keys keeps old data readable. */
function getDecryptionKeys(keyId: string): Buffer[] {
  const dedicated = [
    process.env.CREDENTIAL_ENCRYPTION_KEY,
    ...(process.env.CREDENTIAL_ENCRYPTION_KEY_PREVIOUS || '').split(','),
  ]
    .map((k) => (k || '').trim())
    .filter(Boolean);
  return [
    ...dedicated.map(deriveKey),
    ...[requireSessionSecret(), ...decryptOnlySecrets()].map((s) => sessionDerivedKey(keyId, s)),
  ];
}

/**
 * Key-versioned AES-256-GCM authenticated encryption envelope.
 * Format: enc:v2:<keyId>:<iv_b64>:<tag_b64>:<ciphertext_b64>
 */
export function encryptVaultSecret(plaintext?: string | null): string {
  if (!plaintext) return '';
  if (plaintext.startsWith('enc:v2:')) return plaintext;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v2:${CURRENT_KEY_ID}:${iv.toString('base64url')}:${tag.toString('base64url')}:${ct.toString('base64url')}`;
}

export function decryptVaultSecret(envelope?: string | null): string {
  if (!envelope) return '';
  if (!envelope.startsWith('enc:v2:')) {
    return '';
  }
  const parts = envelope.split(':');
  if (parts.length !== 6) return '';
  const keyId = parts[2];
  const [iv, tag, ct] = parts.slice(3).map((p) => Buffer.from(p, 'base64url'));
  for (const key of getDecryptionKeys(keyId)) {
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
    } catch {
      // Authentication failed for this key; try the next one.
    }
  }
  return '';
}
export function maskSecret(value?: string | null): string {
  if (!value) return '';
  if (value.length <= 6) return '••••••';
  return `${value.slice(0, 2)}${'•'.repeat(Math.min(10, value.length - 4))}${value.slice(-2)}`;
}

const REDACT_KEYS = /password|secret|token|privateKey|passphrase|apiKey|serviceRole|connectionUri|mongoUri/i;

export function redactSecretsInObject<T>(input: T): T {
  if (!input || typeof input !== 'object') return input;
  if (Array.isArray(input)) {
    return input.map((item) => redactSecretsInObject(item)) as unknown as T;
  }
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(input as Record<string, any>)) {
    if (REDACT_KEYS.test(k) && typeof v === 'string' && v.length > 0) {
      out[k] = '[REDACTED]';
    } else if (v && typeof v === 'object') {
      out[k] = redactSecretsInObject(v);
    } else {
      out[k] = v;
    }
  }
  return out as T;
}

export function verifyGithubWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  if (!signatureHeader.startsWith('sha256=')) return false;
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;
  if (expected.length !== signatureHeader.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(signatureHeader, 'utf8'));
  } catch {
    return false;
  }
}

/**
 * Generates RFC 6238 TOTP URI + verification without external dependencies.
 */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(bytes = 20): string {
  const buf = crypto.randomBytes(bytes);
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i];
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function decodeBase32(str: string): Buffer {
  const clean = str.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpCode(secretBase32: string, stepOffset = 0): string {
  const key = decodeBase32(secretBase32);
  const counter = Math.floor(Date.now() / 30000) + stepOffset;
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secretBase32: string, token: string): boolean {
  const clean = (token || '').trim();
  if (!/^\d{6}$/.test(clean)) return false;
  for (let offset = -1; offset <= 1; offset++) {
    const candidate = generateTotpCode(secretBase32, offset);
    if (
      candidate.length === clean.length &&
      crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(clean))
    ) {
      return true;
    }
  }
  return false;
}
