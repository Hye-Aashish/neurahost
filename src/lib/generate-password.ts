const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#%^*-_';

/** For browser code. Uses the browser's secure random source; Math.random is predictable. */
export function generatePassword(length = 20): string {
  // CHARS has 64 characters, so taking 6 bits is not biased.
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => CHARS[b % CHARS.length]).join('');
}
