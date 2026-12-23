'use client';

import { useCallback, useEffect, useState } from 'react';
import { Network } from 'lucide-react';
import { api, Badge, dangerBtn, Field, inputClass, PageHead, smallPrimary, Table, Td, useActions } from '@/components/portal-ui';
import type { NxPortReservation, NxServer } from '@/lib/nexdeploy/types';

const OPS = '/api/nexdeploy/ops';

export default function AdminPortsPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [ports, setPorts] = useState<NxPortReservation[]>([]);
  const [servers, setServers] = useState<NxServer[]>([]);
  const [form, setForm] = useState({ serverId: '', label: '', port: '' });

  const load = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([api(`${OPS}?module=ports`), api('/api/nexdeploy/servers')]);
      setPorts(p.ports);
      setServers(s.servers);
      setForm((f) => (f.serverId ? f : { ...f, serverId: s.servers[0]?.id || '' }));
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [notify]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={Network} title="Port Manager" description="Apps get a free port on their own. Reserve a port here when other software on the server uses it." onRefresh={load} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run('add', async () => {
            const d = await api(OPS, { action: 'reserve_port', ...form });
            setForm({ ...form, label: '', port: '' });
            await load();
            return `Reserved port ${d.port}.`;
          });
        }}
        className="bg-white rounded-xl border border-hairline p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <Field label="Server">
          <select required value={form.serverId} onChange={(e) => setForm({ ...form, serverId: e.target.value })} className={inputClass}>
            {servers.length === 0 && <option value="">No server connected</option>}
            {servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Used for"><input required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className={inputClass} /></Field>
        <Field label="Port (empty = next free one)"><input type="number" min={1} max={65535} value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} className={inputClass} /></Field>
        <button type="submit" disabled={!form.serverId || busy === 'add'} className={smallPrimary}>Reserve</button>
      </form>
      <Table head={['Port', 'Server', 'Used by', 'Address', 'Source', '']} empty="No ports reserved yet.">
        {ports.map((p) => (
          <tr key={p.id}>
            <Td className="font-code font-bold text-crimson">{p.port}/{p.protocol}</Td>
            <Td>{servers.find((s) => s.id === p.serverId)?.name || p.serverId}</Td>
            <Td className="font-medium">{p.label}</Td>
            <Td className="font-code">{p.bindHost}</Td>
            <Td><Badge value={p.source} /></Td>
            <Td className="text-right">
              {!p.applicationId && <button type="button" className={dangerBtn} onClick={() => confirm(`Release port ${p.port}?`) && run(p.id, async () => {
                await api(OPS, { action: 'release_port', id: p.id });
                await load();
                return `Released port ${p.port}.`;
              })}>Release</button>}
            </Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
