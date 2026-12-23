import { z } from 'zod';
import { repos, genId } from '../mongo/repositories';

// Overridable for tests.
const CF_API = process.env.CLOUDFLARE_API_BASE || 'https://api.cloudflare.com/client/v4';

interface CfResponse<T> {
  success: boolean;
  result: T;
  errors?: Array<{ message: string }>;
  result_info?: { total_pages?: number };
}

async function cf<T = any>(token: string, path: string, init: RequestInit = {}): Promise<CfResponse<T>> {
  const res = await fetch(`${CF_API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  });
  const data = (await res.json().catch(() => null)) as CfResponse<T> | null;
  if (!data?.success) {
    throw new Error(`Cloudflare: ${data?.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`}`);
  }
  return data;
}

async function cfList(token: string, path: string): Promise<any[]> {
  const all: any[] = [];
  for (let page = 1, pages = 1; page <= pages && page <= 100; page++) {
    const data = await cf<any[]>(token, `${path}?per_page=50&page=${page}`);
    all.push(...data.result);
    pages = data.result_info?.total_pages || 1;
  }
  return all;
}

export async function verifyCloudflareToken(token: string): Promise<void> {
  const { result } = await cf<{ status: string }>(token, '/user/tokens/verify');
  if (result.status !== 'active') throw new Error(`Cloudflare: the token is ${result.status}`);
}

const zonePath = (zoneId: string) => `/zones/${encodeURIComponent(zoneId)}`;

export const listCloudflareZones = (token: string): Promise<Array<{ id: string; name: string; status: string }>> =>
  cfList(token, '/zones');

export const listCloudflareDnsRecords = (token: string, zoneId: string) => cfList(token, `${zonePath(zoneId)}/dns_records`);

const recordSchema = z.object({
  id: z.string().max(64).optional(),
  type: z.enum(['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'NS']),
  name: z.string().trim().min(1).max(255),
  content: z.string().trim().min(1).max(4096),
  ttl: z.coerce.number().int().min(1).max(86400).default(1),
  proxied: z.boolean().default(false),
  priority: z.coerce.number().int().min(0).max(65535).optional(),
});
export type DnsRecordInput = z.infer<typeof recordSchema>;

export function parseDnsRecord(input: unknown): DnsRecordInput {
  const parsed = recordSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`DNS record ${issue.path.join('.')}: ${issue.message}`);
  }
  if (parsed.data.type === 'MX' && parsed.data.priority === undefined) parsed.data.priority = 10;
  return parsed.data;
}

export async function upsertCloudflareDnsRecord(token: string, zoneId: string, r: DnsRecordInput) {
  const base = `${zonePath(zoneId)}/dns_records`;
  const { result } = await cf(token, r.id ? `${base}/${encodeURIComponent(r.id)}` : base, {
    method: r.id ? 'PATCH' : 'POST',
    body: JSON.stringify({
      type: r.type,
      name: r.name,
      content: r.content,
      ttl: r.ttl,
      ...(['A', 'AAAA', 'CNAME'].includes(r.type) ? { proxied: r.proxied } : {}),
      ...(r.type === 'MX' ? { priority: r.priority } : {}),
    }),
  });
  return result;
}

export async function deleteCloudflareDnsRecord(token: string, zoneId: string, recordId: string): Promise<void> {
  if (!recordId) throw new Error('Choose a DNS record');
  await cf(token, `${zonePath(zoneId)}/dns_records/${encodeURIComponent(recordId)}`, { method: 'DELETE' });
}

/** "unknown" when the token may not read zone settings, which DNS work does not need. */
export async function getCloudflareSslSetting(token: string, zoneId: string): Promise<string> {
  return cf<{ value: string }>(token, `${zonePath(zoneId)}/settings/ssl`).then(
    (d) => d.result.value,
    () => 'unknown'
  );
}

export async function purgeCloudflareCache(token: string, zoneId: string): Promise<void> {
  await cf(token, `${zonePath(zoneId)}/purge_cache`, { method: 'POST', body: JSON.stringify({ purge_everything: true }) });
}

export async function recordDnsChange(
  zoneId: string,
  action: 'upsert' | 'delete',
  record: { type?: string; name?: string; content?: string },
  actorName: string
): Promise<void> {
  const now = new Date();
  await repos.dnsHistory.insert({
    id: genId('dnsh'),
    domainId: zoneId,
    action,
    recordType: record.type,
    recordName: record.name,
    content: record.content,
    actorName,
    createdAt: now.toISOString(),
    createdAtDate: now,
  });
}
