'use client';

import { useCallback, useEffect, useState } from 'react';
import { Cloud, Plus, Trash2 } from 'lucide-react';
import DnsEditor, { DnsRecord } from '@/components/DnsEditor';
import {
  api, Badge, dangerBtn, Field, inputClass, Modal, PageHead, smallBtn, smallPrimary, useActions, when,
} from '@/components/portal-ui';
import type { NxCloudflareIntegration, NxCloudflareZone, NxDnsHistory } from '@/lib/nexdeploy/types';

const API = '/api/nexdeploy/cloudflare';

export default function AdminCloudflarePage() {
  const { run, busy, notify, toastNode } = useActions();
  const [integrations, setIntegrations] = useState<NxCloudflareIntegration[]>([]);
  const [zones, setZones] = useState<NxCloudflareZone[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [zoneId, setZoneId] = useState('');
  const [dns, setDns] = useState<{ records: DnsRecord[]; history: NxDnsHistory[]; sslMode: string } | null>(null);
  const [adding, setAdding] = useState<{ label: string; token: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const [d, u] = await Promise.all([api(API), api('/api/users').catch(() => ({}))]);
      setIntegrations(d.integrations);
      setZones(d.zones);
      setClients((u.users || []).filter((x: any) => x.role === 'client'));
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [notify]);
  useEffect(() => {
    load();
  }, [load]);

  const zone = zones.find((z) => z.id === zoneId);
  const onZone = (z: NxCloudflareZone, body: Record<string, unknown>) => api(API, { integrationId: z.integrationId, zoneId: z.zoneId, ...body });
  const openZone = (z: NxCloudflareZone) => run('zone', async () => {
    setZoneId(z.id);
    setDns(null);
    setDns(await onZone(z, { action: 'list_dns' }));
  });
  const change = (z: NxCloudflareZone, body: Record<string, unknown>, message: string) => run('zone', async () => {
    await onZone(z, body);
    setDns(await onZone(z, { action: 'list_dns' }));
    return message;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {toastNode}
      <PageHead icon={Cloud} title="Cloudflare DNS" description="Changes are sent to Cloudflare straight away and recorded in the history of the zone." onRefresh={load}>
        <button type="button" onClick={() => setAdding({ label: '', token: '' })} className={smallPrimary}><Plus className="w-3.5 h-3.5" /> Add account</button>
      </PageHead>

      {integrations.length === 0 && <p className="p-8 bg-white border border-hairline rounded-xl text-center text-xs text-ink-muted">No Cloudflare account connected.</p>}
      {integrations.map((i) => (
        <section key={i.id} className="p-4 bg-white border border-hairline rounded-xl space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2"><strong className="text-sm">{i.label}</strong><Badge value={i.status} /><span className="text-ink-muted">{i.zonesCount} zone(s), read {when(i.lastVerifiedAt)}</span></div>
            <div className="flex gap-1.5">
              <button type="button" disabled={busy === i.id} className={smallBtn} onClick={() => run(i.id, async () => {
                const d = await api(API, { action: 'sync_zones', integrationId: i.id });
                await load();
                return `Found ${d.zonesCount} zone(s).`;
              })}>Read zones again</button>
              <button type="button" aria-label={`Disconnect ${i.label}`} className={dangerBtn} onClick={() => confirm(`Disconnect ${i.label}? DNS records at Cloudflare are not changed.`) && run(i.id, async () => {
                await api(API, { action: 'delete_integration', integrationId: i.id });
                setZoneId('');
                await load();
                return 'Disconnected.';
              })}><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {zones.filter((z) => z.integrationId === i.id).map((z) => (
              <button key={z.id} type="button" aria-pressed={zoneId === z.id} onClick={() => openZone(z)} className={`px-3 py-1.5 rounded-lg border font-semibold ${zoneId === z.id ? 'bg-crimson text-white border-crimson' : 'bg-neutral-surface border-hairline'}`}>{z.name}</button>
            ))}
          </div>
        </section>
      ))}

      {zone && (
        <section className="p-5 bg-white border border-hairline rounded-xl space-y-4 text-xs">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="font-display font-bold text-base">{zone.name}</h2><span className="text-ink-muted">Zone {zone.status}{dns ? ` · SSL mode ${dns.sslMode}` : ''}</span></div>
            <div className="flex items-end gap-2">
              <Field label="Client who may edit this zone">
                <select value={zone.clientId || ''} className={inputClass} onChange={(e) => run('assign', async () => {
                  await onZone(zone, { action: 'assign_client', clientId: e.target.value });
                  await load();
                  return 'Saved. The client also needs the "Manage DNS" permission.';
                })}>
                  <option value="">Admin only</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <button type="button" disabled={Boolean(busy)} className={smallBtn} onClick={() => confirm(`Clear the whole Cloudflare cache of ${zone.name}?`) && change(zone, { action: 'purge_cache' }, 'Cache cleared.')}>Clear cache</button>
            </div>
          </div>
          {dns ? (
            <>
              <DnsEditor
                key={zone.id}
                records={dns.records}
                busy={Boolean(busy)}
                onSave={(record) => change(zone, { action: 'upsert_dns', record }, 'Saved at Cloudflare.')}
                onDelete={(r) => change(zone, { action: 'delete_dns', recordId: r.id }, 'Deleted at Cloudflare.')}
              />
              {dns.history.length > 0 && (
                <div className="space-y-1">
                  <h3 className="font-bold">Changes made here</h3>
                  {dns.history.map((h) => <p key={h.id} className="text-ink-muted break-all">{when(h.createdAt)} · {h.actorName} · {h.action === 'delete' ? 'deleted' : 'saved'} {h.recordType} {h.recordName} {h.content}</p>)}
                </div>
              )}
            </>
          ) : <p className="text-ink-muted">{busy === 'zone' ? 'Loading…' : 'The records could not be loaded.'}</p>}
        </section>
      )}

      {adding && (
        <Modal title="Add a Cloudflare account" onClose={() => setAdding(null)}>
          <form className="space-y-3" onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run('add', async () => {
              const d = await api(API, { action: 'add_integration', ...adding });
              await load();
              return `Connected. Found ${d.zonesCount} zone(s).`;
            });
            if (ok) setAdding(null);
          }}>
            <Field label="Label *"><input required value={adding.label} onChange={(e) => setAdding({ ...adding, label: e.target.value })} className={inputClass} /></Field>
            <Field label="API token *" hint="Create it at Cloudflare with Zone: Read and DNS: Edit. Add Cache Purge to clear the cache from here.">
              <input required type="password" autoComplete="off" value={adding.token} onChange={(e) => setAdding({ ...adding, token: e.target.value })} className={inputClass} />
            </Field>
            <div className="flex justify-end"><button type="submit" disabled={busy === 'add'} className={smallPrimary}>{busy === 'add' ? 'Checking…' : 'Check and save'}</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
