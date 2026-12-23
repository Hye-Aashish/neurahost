import { z } from 'zod';
import { db } from '@/lib/db';
import { requiredText } from '@/lib/api-schemas';
import { adminRoute, notFound, parse } from '@/lib/nexdeploy/admin-route';

type Params = { id: string };

const schema = z.object({
  type: z.enum(['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV']),
  name: requiredText(255),
  value: requiredText(4096),
  ttl: z.coerce.number().int().min(60).max(86400).default(3600),
  priority: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.number().int().min(0).max(65535).optional()),
});

/** A note of the records at the DNS provider. Live records are edited through Cloudflare. */
export const POST = adminRoute<Params>('server', async ({ body }, { id }) => {
  const { priority, ...record } = parse(schema, body);
  const domain = await db.addDnsRecord(id, record.type === 'MX' ? { ...record, priority: priority ?? 10 } : record);
  if (!domain) throw notFound('Domain');
  return { domain };
});

export const DELETE = adminRoute<Params>('server', async ({ query }, { id }) => {
  const recordId = query.get('recordId') || '';
  const before = (await db.getDomains()).find((d) => d.id === id);
  if (!before?.dnsRecords?.some((r) => r.id === recordId)) throw notFound('DNS record');
  return { domain: await db.deleteDnsRecord(id, recordId) };
});
