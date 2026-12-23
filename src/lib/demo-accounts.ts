/**
 * Seed accounts that may have no stored password in development data. These passwords are
 * public, so they never work in production.
 */
const DEMO_PASSWORDS: Record<string, string> = {
  'admin@neurahost.in': 'admin123',
  'rahul@vermatech.in': 'client123',
  'sneha@payindic.com': 'client123',
  'vikram@urbanbazaar.in': 'client123',
};

export function demoPasswordFor(email: string): string {
  return process.env.NODE_ENV === 'production' ? '' : DEMO_PASSWORDS[email.toLowerCase()] || '';
}

export function isPublicDemoPassword(password: string): boolean {
  return Object.values(DEMO_PASSWORDS).includes(password);
}