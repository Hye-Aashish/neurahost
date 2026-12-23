import { NextResponse } from 'next/server';
import { z } from 'zod';
import { addMonths, db, toDateOnly } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { host, optionalDate, text } from '@/lib/api-schemas';
import { normalizeDomain } from '@/lib/domain-lookup';
import { adminRoute, ApiError, notFound, parse } from '@/lib/nexdeploy/admin-route';

/** Staff see every domain, customers see the ones assigned to them. */
export async function GET(request: Request) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;
    const userId = session.role === 'admin' ? new URL(request.url).searchParams.get('userId') || undefined : session.id;
    const domains = await db.getDomains(userId);
    return NextResponse.json({ success: true, count: domains.length, domains });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch domains' }, { status: 500 });
  }
}

const schema = z.object({
  domain: text(300),
  userId: text(80).default(''),
  status: z.enum(['active', 'pending', 'expired', 'suspended']).default('active'),
  registrationDate: optionalDate,
  expiryDate: optionalDate,
  autoRenew: z.boolean().default(false),
  whoisPrivacy: z.boolean().default(false),
  nameservers: z.array(host).max(8).default([]),
});

/** Records a domain that was bought at a registrar. Nothing is registered or changed there. */
export const POST = adminRoute('server', async ({ body, session }) => {
  const { userId, domain: rawDomain, ...input } = parse(schema, body);
  const domain = normalizeDomain(rawDomain);
  if (!domain) throw new ApiError('Enter a valid domain, for example example.in');
  const user = userId ? await db.getUserById(userId) : undefined;
  if (userId && !user) throw notFound('Customer');
  if ((await db.getDomains()).some((d) => d.domain === domain)) throw new ApiError(`${domain} is already recorded`, 409);

  const registrationDate = input.registrationDate || toDateOnly(new Date());
  const expiryDate = input.expiryDate || toDateOnly(addMonths(new Date(registrationDate), 12));
  const created = await db.createDomain({
    ...input,
    nameservers: input.nameservers.filter(Boolean),
    domain,
    userId: user?.id || '',
    userName: user?.name || 'Unallocated',
    registrationDate,
    expiryDate,
    dnsRecords: [],
    sslStatus: 'provisioning',
  });
  await db.addLog({
    type: 'server',
    action: 'Domain Recorded',
    detail: `${domain} recorded for ${created.userName} (expires ${expiryDate}).`,
    actor: session.name,
  });
  return { domain: created };
});
