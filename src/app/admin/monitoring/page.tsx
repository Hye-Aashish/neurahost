'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, Plus, Trash2 } from 'lucide-react';
import {
  api, Badge, dangerBtn, Field, inputClass, PageHead, smallBtn, smallPrimary, Table, Td, useActions, when,
} from '@/components/portal-ui';
import type { NxHealthCheck, NxNotification, NxResourceMetric } from '@/lib/nexdeploy/types';

const OPS = '/api/nexdeploy/ops';
interface ServerUsage { id: string; name: string; status: string; samples: NxResourceMetric[] }

/** One measure over the last 24 hours, always on a scale from 0 to 100 %. */
function Usage({ label, samples, value, detail }: { label: string; samples: NxResourceMetric[]; value: (m: NxResourceMetric) => number; detail: string }) {
  const points = samples.map((m) => Math.min(100, Math.max(0, value(m) || 0)));
  const now = points[points.length - 1];
  const start = new Date(samples[0].ts).getTime();
  const span = Math.max(1, new Date(samples[samples.length - 1].ts).getTime() - start);
  const line = samples.map((m, i) => `${((new Date(m.ts).getTime() - start) / span) * 200},${40 - points[i] * 0.4}`).join(' ');
  return (
    <div className="space-y-1">
      <div className="flex justify-between"><span className="text-ink-muted">{label}</span><strong>{now.toFixed(0)}%</strong></div>
      <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="w-full h-10 bg-neutral-surface rounded" role="img" aria-label={`${label}: now ${now.toFixed(0)}%, highest ${Math.max(...points).toFixed(0)}% in the last 24 hours`}>
        <polyline points={line} fill="none" stroke="var(--crimson)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="text-[10px] text-ink-muted">{detail} · peak {Math.max(...points).toFixed(0)}%</div>
    </div>
  );
}

export default function AdminMonitoringPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [checks, setChecks] = useState<NxHealthCheck[]>([]);
  const [notifications, setNotifications] = useState<NxNotification[]>([]);
  const [servers, setServers] = useState<ServerUsage[]>([]);
  const [form, setForm] = useState({ name: '', url: '', expectedStatus: '200', intervalSec: '60' });

  const load = useCallback(async () => {
    try {
      const d = await api(`${OPS}?module=monitoring`);
      setChecks(d.checks);
      setNotifications(d.notifications);
      setServers(d.servers);
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [notify]);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);
  const act = (key: string, body: Record<string, unknown>, message?: (d: any) => string) => run(key, async () => {
    const d = await api(OPS, body);
    await load();
    return message?.(d);
  });

  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={Activity} title="Monitoring & Alerts" description="The background worker runs these checks and measures each server. Alerts go to the channels set in Platform Settings." onRefresh={load} />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 text-xs">
        {servers.map((s) => {
          const last = s.samples[s.samples.length - 1];
          return (
            <div key={s.id} className="bg-white rounded-xl border border-hairline p-4 space-y-3">
              <div className="flex justify-between items-center"><strong className="text-sm">{s.name}</strong><Badge value={s.status} /></div>
              {last ? (
                <>
                  <Usage label="CPU" samples={s.samples} value={(m) => m.cpuPercent} detail="last 24 hours" />
                  <Usage label="Memory" samples={s.samples} value={(m) => (m.ramUsedMb / m.ramTotalMb) * 100} detail={`${last.ramUsedMb} of ${last.ramTotalMb} MB`} />
                  <Usage label="Disk" samples={s.samples} value={(m) => (m.diskUsedGb / m.diskTotalGb) * 100} detail={`${last.diskUsedGb} of ${last.diskTotalGb} GB`} />
                </>
              ) : <p className="text-ink-muted">Not measured in the last 24 hours.</p>}
            </div>
          );
        })}
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act('add', { action: 'add_health_check', ...form }, () => 'Check added.')) setForm({ ...form, name: '', url: '' });
        }}
        className="bg-white rounded-xl border border-hairline p-4 grid grid-cols-2 lg:grid-cols-[1fr_2fr_auto_auto_auto] gap-3 items-end"
      >
        <Field label="Name"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} /></Field>
        <Field label="Public address"><input required type="url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://api.example.com/health" className={inputClass} /></Field>
        <Field label="Expected status"><input type="number" min={100} max={599} value={form.expectedStatus} onChange={(e) => setForm({ ...form, expectedStatus: e.target.value })} className={inputClass} /></Field>
        <Field label="Every (seconds)"><input type="number" min={30} value={form.intervalSec} onChange={(e) => setForm({ ...form, intervalSec: e.target.value })} className={inputClass} /></Field>
        <button type="submit" disabled={busy === 'add'} className={smallPrimary}><Plus className="w-3.5 h-3.5" /> Add check</button>
      </form>

      <Table head={['Name', 'Address', 'Status', 'Response time', 'Last check', '']} empty="No checks yet.">
        {checks.map((c) => (
          <tr key={c.id} className={c.enabled ? '' : 'opacity-60'}>
            <Td className="font-semibold">{c.name}</Td>
            <Td className="font-code break-all">{c.url}</Td>
            <Td><Badge value={c.enabled ? c.lastStatus : 'paused'} /> {c.lastHttpCode || ''}</Td>
            <Td>{c.lastLatencyMs !== undefined ? `${c.lastLatencyMs} ms` : '—'}</Td>
            <Td className="text-ink-muted whitespace-nowrap">{when(c.lastCheckedAt)}</Td>
            <Td className="text-right whitespace-nowrap space-x-1.5">
              <button type="button" disabled={busy === c.id} className={smallBtn} onClick={() => act(c.id, { action: 'run_health_check', id: c.id }, (d) => `${c.name} is ${d.check?.lastStatus} (${d.check?.lastHttpCode || 'no answer'}).`)}>Check now</button>
              <button type="button" disabled={busy === c.id} className={smallBtn} onClick={() => act(c.id, { action: 'update_health_check', id: c.id, enabled: !c.enabled })}>{c.enabled ? 'Pause' : 'Resume'}</button>
              <button type="button" aria-label={`Delete ${c.name}`} className={dangerBtn} onClick={() => confirm(`Delete the check "${c.name}"?`) && act(c.id, { action: 'delete_health_check', id: c.id })}><Trash2 className="w-3.5 h-3.5" /></button>
            </Td>
          </tr>
        ))}
      </Table>

      <section className="bg-white rounded-xl border border-hairline p-5 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-sm">Alerts</h2>
          {notifications.some((n) => !n.read) && <button type="button" className={smallBtn} onClick={() => act('read', { action: 'mark_notifications_read' })}>Mark all as read</button>}
        </div>
        {notifications.length === 0 && <p className="text-ink-muted">No alerts yet.</p>}
        {notifications.map((n) => (
          <div key={n.id} className={`p-3 rounded-lg border ${n.read ? 'border-hairline' : 'border-crimson/40 bg-crimson-tint/40'}`}>
            <div className="flex flex-wrap justify-between gap-2"><strong>{n.title}</strong><span className="text-ink-muted">{when(n.createdAt)}</span></div>
            <p className="text-ink-muted mt-0.5 break-words">{n.message}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
