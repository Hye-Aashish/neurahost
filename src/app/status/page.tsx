'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';

type State = 'up' | 'local' | 'down' | 'unknown';
interface Status {
  website: State;
  database: State;
  worker: State;
  checkedAt: string;
}

const ROWS: Array<{ key: 'website' | 'database' | 'worker'; name: string; detail: string }> = [
  { key: 'website', name: 'Website and customer portal', detail: 'Pages, sign-in and orders' },
  { key: 'database', name: 'Database', detail: 'Accounts, services, invoices and tickets' },
  { key: 'worker', name: 'Background jobs', detail: 'Deployments, backups, certificates and renewals' },
];
const LABEL: Record<State, string> = { up: 'Working', local: 'Working (test storage)', down: 'Not working', unknown: 'Unknown' };
const DOWN: Status = { website: 'down', database: 'unknown', worker: 'unknown', checkedAt: '' };

export default function StatusPage() {
  const [status, setStatus] = useState<Status | null>(null);

  const load = useCallback(() => {
    fetch('/api/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setStatus, () => setStatus({ ...DOWN, checkedAt: new Date().toISOString() }));
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  }, [load]);

  const healthy = status && ROWS.every((r) => status[r.key] === 'up' || status[r.key] === 'local');

  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline">
        <div className="max-w-3xl mx-auto">
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-[-0.03em] mb-4" aria-live="polite">
            {!status ? 'Checking systems...' : healthy ? 'All systems are working' : 'Some systems have a problem'}
          </h1>
          <p className="text-ink-muted mb-10">
            These checks run when you open this page and every 30 seconds after that. If one of your own servers does not respond,{' '}
            <Link href="/dashboard/tickets" className="text-crimson hover:underline">open a support ticket</Link>.
          </p>

          <ul className="border border-hairline rounded-lg divide-y divide-hairline">
            {ROWS.map((row) => {
              const state = status?.[row.key];
              return (
                <li key={row.key} className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold">{row.name}</div>
                    <div className="text-sm text-ink-muted">{row.detail}</div>
                  </div>
                  <span
                    className={`text-sm font-semibold whitespace-nowrap ${
                      state === 'up' ? 'text-success' : state === 'down' ? 'text-rose-700' : 'text-ink-muted'
                    }`}
                  >
                    {state ? LABEL[state] : '...'}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex items-center justify-between text-sm text-ink-muted">
            <span>{status && `Last check: ${new Date(status.checkedAt).toLocaleTimeString('en-IN')}`}</span>
            <button type="button" onClick={load} className="inline-flex items-center gap-1.5 text-crimson hover:underline">
              <RefreshCw className="w-3.5 h-3.5" /> Check again
            </button>
          </div>
        </div>
      </section>
      <Footer />
      <CartDrawer />
    </div>
  );
}
