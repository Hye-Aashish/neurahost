import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/auth';
import { lookupDomain, normalizeDomain } from '@/lib/domain-lookup';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!checkRateLimit(`domaincheck_${getClientIp(request)}`, 30, 60 * 1000).allowed) {
    return NextResponse.json({ error: 'Too many searches. Please wait a minute.' }, { status: 429 });
  }
  const domain = normalizeDomain(new URL(request.url).searchParams.get('domain') || '');
  if (!domain) return NextResponse.json({ error: 'Enter a valid domain name, for example startup.in' }, { status: 400 });
  return NextResponse.json({ success: true, domain, status: await lookupDomain(domain) });
}
