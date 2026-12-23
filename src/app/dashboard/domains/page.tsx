'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { DomainItem } from '@/lib/db';
import { api, Badge, PageHead, Table, Td } from '@/components/portal-ui';

export default function CustomerDomainsPage() {
  const [domains, setDomains] = useState<DomainItem[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/domains').then((d) => setDomains(d.domains), (e) => setError(e.message));
  }, []);

  const today = new Date().toISOString().split('T')[0];
  return (
    <div className="space-y-6 max-w-6xl">
      <PageHead title="Domains" description="Domains that we manage for you." />
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {!error && (
        <Table
          head={['Domain', 'Status', 'Registered', 'Expires', 'Nameservers']}
          empty={domains ? 'No domains are managed for you yet.' : 'Loading...'}
        >
          {(domains || []).map((d) => (
            <tr key={d.id}>
              <Td className="font-bold">{d.domain}</Td>
              <Td><Badge value={d.expiryDate < today ? 'expired' : d.status} /></Td>
              <Td>{d.registrationDate}</Td>
              <Td>{d.expiryDate}</Td>
              <Td className="font-code">{d.nameservers?.join(', ') || 'Not recorded'}</Td>
            </tr>
          ))}
        </Table>
      )}
      <p className="text-xs text-ink-muted">
        To change, renew or transfer a domain, <Link href="/dashboard/tickets" className="text-crimson underline">open a support ticket</Link>.
      </p>
    </div>
  );
}
