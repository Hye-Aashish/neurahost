import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    let domains = await db.getDomains();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    if (userId) {
      domains = domains.filter((d) => d.userId === userId);
    }

    return NextResponse.json({ success: true, count: domains.length, domains });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch domains' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const body = await request.json();
    const {
      domain,
      userId = 'usr_rahul',
      userName = 'Rahul Verma',
      autoRenew = true,
      whoisPrivacy = true,
      nameservers = ['ns1.neurahost.in', 'ns2.neurahost.in'],
      dnsRecords = [],
    } = body;

    if (!domain || typeof domain !== 'string') {
      return NextResponse.json({ error: 'Domain name is required' }, { status: 400 });
    }

    const cleanDomain = domain.toLowerCase().trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
    const now = new Date();
    const expiry = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

    const defaultRecords =
      dnsRecords.length > 0
        ? dnsRecords
        : [
            { id: `rec-${Date.now()}-1`, type: 'A', name: '@', value: '103.182.204.14', ttl: 3600 },
            { id: `rec-${Date.now()}-2`, type: 'CNAME', name: 'www', value: cleanDomain, ttl: 3600 },
            { id: `rec-${Date.now()}-3`, type: 'MX', name: '@', value: `mail.${cleanDomain}`, ttl: 14400, priority: 10 },
            { id: `rec-${Date.now()}-4`, type: 'TXT', name: '@', value: 'v=spf1 a mx include:_spf.neurahost.in ~all', ttl: 3600 },
          ];

    const newDomain = await db.createDomain({
      userId,
      userName,
      domain: cleanDomain,
      status: body.status || 'active',
      registrationDate: body.registrationDate || now.toISOString().split('T')[0],
      expiryDate: body.expiryDate || expiry.toISOString().split('T')[0],
      autoRenew: body.autoRenew !== undefined ? Boolean(body.autoRenew) : autoRenew,
      whoisPrivacy: body.whoisPrivacy !== undefined ? Boolean(body.whoisPrivacy) : whoisPrivacy,
      nameservers: body.nameservers || nameservers,
      dnsRecords: defaultRecords,
      sslStatus: body.sslStatus || 'active',
    });

    await db.addLog({
      type: 'server',
      action: 'Domain Provisioned by Admin',
      detail: `Domain ${cleanDomain} allocated to client ${userName} (Expires: ${newDomain.expiryDate}).`,
      actor: session.name,
    });

    return NextResponse.json({ success: true, domain: newDomain });
  } catch {
    return NextResponse.json({ error: 'Failed to register domain' }, { status: 500 });
  }
}
