'use client';

import { useState, useEffect } from 'react';
import { Activity, Search, RefreshCw, ShoppingCart, Server, LifeBuoy, Key } from 'lucide-react';
import { AuditLog } from '@/lib/db';

export default function AdminLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  const fetchLogs = async () => {
    try {
      const res = await fetch('/api/admin/logs');
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'The log could not be loaded');
      setLogs(data.logs);
      setError('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const getIcon = (type: AuditLog['type']) => {
    switch (type) {
      case 'order':
        return ShoppingCart;
      case 'server':
        return Server;
      case 'ticket':
        return LifeBuoy;
      case 'auth':
        return Key;
      default:
        return Activity;
    }
  };

  const filteredLogs = logs.filter((l) => {
    const matchesSearch =
      l.action.toLowerCase().includes(search.toLowerCase()) ||
      l.detail.toLowerCase().includes(search.toLowerCase()) ||
      l.actor.toLowerCase().includes(search.toLowerCase());
    const matchesType = filterType === 'all' || l.type === filterType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1">
            Compliance &amp; Security Auditing
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
            System Operations &amp; Audit Trail
          </h1>
          <p className="font-body text-xs sm:text-sm text-ink-muted mt-0.5">
            Orders, services, tickets, sign-ins and staff changes, newest first.
          </p>
        </div>

        <button
          onClick={fetchLogs}
          className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Feed</span>
        </button>
      </div>

      {/* FILTER BAR */}
      <div className="card-clean p-4 bg-white border border-hairline rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, actor, or detail text..."
            className="w-full h-10 pl-9 pr-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['all', 'order', 'server', 'ticket', 'auth', 'crm', 'plan', 'system'].map((t) => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={`px-3 py-1.5 rounded-md font-mono text-xs capitalize transition-colors ${
                filterType === t
                  ? 'bg-crimson text-white font-semibold'
                  : 'bg-neutral-surface text-ink-muted hover:text-ink border border-hairline'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* LOG FEED */}
      <div className="card-clean bg-white border border-hairline rounded-xl overflow-hidden shadow-xs divide-y divide-hairline">
        {filteredLogs.length === 0 && (
          <p className="p-8 text-center text-xs text-ink-muted">{loading ? 'Loading...' : error || 'No log entries match.'}</p>
        )}
        {filteredLogs.map((log) => {
          const Icon = getIcon(log.type);

          return (
            <div
              key={log.id}
              className="p-4 sm:p-5 flex items-start gap-4 hover:bg-neutral-surface/60 transition-colors"
            >
              <div className="p-2.5 rounded-lg bg-neutral-surface border border-hairline text-ink shrink-0">
                <Icon className="w-4 h-4 text-crimson" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs sm:text-sm text-ink">{log.action}</span>
                    <span className="font-mono text-[10px] uppercase font-bold text-ink-muted bg-neutral-surface px-1.5 py-0.5 rounded border border-hairline">
                      {log.type}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-ink-muted">
                    {new Date(log.timestamp).toLocaleString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                </div>

                <p className="font-body text-xs text-ink-muted leading-relaxed mb-1.5">
                  {log.detail}
                </p>

                <div className="font-mono text-[11px] text-ink-subtle">
                  Initiated by: <strong className="text-ink">{log.actor}</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

