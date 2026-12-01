import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const SESSION_SECRET =
  process.env.SESSION_SECRET || 'neurahost-jwt-hmac-sha256-production-salt-2026-v991';

const BLOCKED_CUSTOMER_ROUTES = ['/dashboard/domains', '/dashboard/security', '/dashboard/backups'];

function base64UrlToUint8Array(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function verifyEdgeSessionToken(cookieValue?: string): Promise<{
  id: string;
  role: 'admin' | 'client';
  name: string;
  email: string;
  exp?: number;
} | null> {
  if (!cookieValue || !cookieValue.includes('.')) return null;
  const parts = cookieValue.split('.');
  if (parts.length !== 2) return null;
  const [payloadPart, sigPart] = parts;
  if (!payloadPart || !sigPart) return null;

  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(SESSION_SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const sigBytes = base64UrlToUint8Array(sigPart);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      encoder.encode(payloadPart)
    );
    if (!valid) return null;

    const payloadBytes = base64UrlToUint8Array(payloadPart);
    const decoded = JSON.parse(new TextDecoder().decode(payloadBytes));
    if (
      decoded &&
      typeof decoded.id === 'string' &&
      (decoded.role === 'admin' || decoded.role === 'client') &&
      typeof decoded.email === 'string'
    ) {
      if (typeof decoded.exp === 'number' && Date.now() > decoded.exp) {
        return null;
      }
      return decoded;
    }
  } catch {
    return null;
  }
  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // CSRF Same-Origin Check for Mutating API Calls
  if (pathname.startsWith('/api/') && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method)) {
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          return NextResponse.json(
            { error: 'Forbidden: Cross-origin state mutation blocked' },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json({ error: 'Forbidden: Invalid request origin' }, { status: 403 });
      }
    }
  }

  const rawCookie = request.cookies.get('nh_session')?.value;
  const session = await verifyEdgeSessionToken(rawCookie);

  // 1. Protect Admin Pages (/admin/* except /admin/login)
  if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
    if (!session || session.role !== 'admin') {
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 2. Block Removed Customer Server-Admin Routes & Protect /dashboard/*
  if (pathname.startsWith('/dashboard')) {
    if (!session) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (BLOCKED_CUSTOMER_ROUTES.some((blocked) => pathname === blocked || pathname.startsWith(`${blocked}/`))) {
      return NextResponse.redirect(new URL('/dashboard/services', request.url));
    }
  }

  // 3. Security Response Headers
  const response = NextResponse.next();
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  if (pathname.startsWith('/api/')) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  }

  return response;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/dashboard/:path*',
    '/api/:path*',
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
