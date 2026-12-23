import dns from 'dns/promises';

export type DomainAvailability = 'available' | 'registered' | 'unknown';

const BOOTSTRAP_URL = 'https://data.iana.org/rdap/dns.json';
const BOOTSTRAP_TTL_MS = 24 * 60 * 60 * 1000;
let bootstrap: { at: number; servers: Map<string, string> } | null = null;

const DOMAIN_RE = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,24}|xn--[a-z0-9-]{2,59})$/;

export function normalizeDomain(input: string): string | null {
  const host = input.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#:]/)[0].replace(/\.$/, '');
  return DOMAIN_RE.test(host) ? host : null;
}

async function rdapServerFor(tld: string): Promise<string | undefined> {
  if (!bootstrap || Date.now() - bootstrap.at > BOOTSTRAP_TTL_MS) {
    const res = await fetch(BOOTSTRAP_URL, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`RDAP bootstrap returned ${res.status}`);
    const data = (await res.json()) as { services: [string[], string[]][] };
    const servers = new Map<string, string>();
    for (const [tlds, urls] of data.services) {
      const url = urls.find((u) => u.startsWith('https://')) || urls[0];
      for (const t of tlds) servers.set(t, url.replace(/\/?$/, '/'));
    }
    bootstrap = { at: Date.now(), servers };
  }
  return bootstrap.servers.get(tld);
}

/** Asks the TLD's own registry over RDAP (public, no key). Falls back to DNS where a TLD has no RDAP. */
export async function lookupDomain(domain: string): Promise<DomainAvailability> {
  try {
    const server = await rdapServerFor(domain.split('.').pop() as string);
    if (server) {
      const res = await fetch(`${server}domain/${encodeURIComponent(domain)}`, {
        headers: { Accept: 'application/rdap+json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (res.status === 404) return 'available';
      if (res.ok) return 'registered';
    }
  } catch (err) {
    console.error('[domains] RDAP lookup failed:', err instanceof Error ? err.message : err);
  }
  // Name servers prove a domain is taken; their absence does not prove that it is free.
  const ns = await dns.resolveNs(domain).catch(() => []);
  return ns.length > 0 ? 'registered' : 'unknown';
}
