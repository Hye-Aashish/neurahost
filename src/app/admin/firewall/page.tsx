'use client';

import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import {
  api, Badge, Console, dangerBtn, Field, inputClass, PageHead, smallBtn, smallPrimary, Table, Td, useActions,
} from '@/components/portal-ui';
import type { NxFirewallRule, NxServer } from '@/lib/nexdeploy/types';

const OPS = '/api/nexdeploy/ops';

export default function AdminFirewallPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [rules, setRules] = useState<NxFirewallRule[]>([]);
  const [servers, setServers] = useState<NxServer[]>([]);
  const [serverId, setServerId] = useState('');
  const [status, setStatus] = useState('');
  const [form, setForm] = useState({ port: '443', protocol: 'tcp', ruleAction: 'allow', sourceIp: 'Any', comment: '' });

  const load = useCallback(async () => {
    try {
      const [f, s] = await Promise.all([api(`${OPS}?module=firewall`), api('/api/nexdeploy/servers')]);
      setRules(f.rules);
      setServers(s.servers);
      setServerId((id) => id || s.servers[0]?.id || '');
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [notify]);
  useEffect(() => {
    load();
  }, [load]);

  const act = (key: string, body: Record<string, unknown>, message: string) => run(key, async () => {
    try {
      const d = await api(OPS, body);
      if (typeof d.status === 'string') setStatus(d.status);
    } finally {
      await load();
    }
    return message;
  });
  const select = (key: 'protocol' | 'ruleAction', options: string[]) => (
    <select value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputClass}>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
  const shown = rules.filter((r) => r.serverId === serverId);

  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={ShieldAlert} title="Firewall (UFW)" description="A new rule is a draft until you apply it. Rules that would block SSH are refused, and SSH is always allowed before the firewall is turned on." onRefresh={load} />

      <div className="bg-white rounded-xl border border-hairline p-4 space-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-64"><Field label="Server">
            <select value={serverId} onChange={(e) => { setServerId(e.target.value); setStatus(''); }} className={inputClass}>
              {servers.length === 0 && <option value="">No server connected</option>}
              {servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field></div>
          <button type="button" disabled={!serverId || Boolean(busy)} onClick={() => act('status', { action: 'firewall_status', serverId }, 'Read from the server.')} className={smallBtn}>Show live status</button>
          <button type="button" disabled={!serverId || Boolean(busy)} onClick={() => confirm('Turn the firewall on? SSH, HTTP and HTTPS stay open. Every other port without an allow rule is closed.') && act('on', { action: 'set_firewall', serverId, enabled: true }, 'The firewall is on.')} className={smallBtn}>Turn on</button>
          <button type="button" disabled={!serverId || Boolean(busy)} onClick={() => confirm('Turn the firewall off? Every port becomes reachable.') && act('off', { action: 'set_firewall', serverId, enabled: false }, 'The firewall is off.')} className={dangerBtn}>Turn off</button>
        </div>
        {status && <Console text={status} className="max-h-60" />}
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act('add', { action: 'add_firewall_rule', serverId, ...form }, 'Draft saved. Apply it to change the server.')) setForm({ ...form, comment: '' });
        }}
        className="bg-white rounded-xl border border-hairline p-4 grid grid-cols-2 lg:grid-cols-6 gap-3 items-end"
      >
        <Field label="Port or range"><input required value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} placeholder="8000:8100" className={inputClass} /></Field>
        <Field label="Protocol">{select('protocol', ['tcp', 'udp', 'any'])}</Field>
        <Field label="Action">{select('ruleAction', ['allow', 'deny', 'limit'])}</Field>
        <Field label="Source"><input value={form.sourceIp} onChange={(e) => setForm({ ...form, sourceIp: e.target.value })} placeholder="Any or 203.0.113.0/24" className={inputClass} /></Field>
        <Field label="Comment"><input value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} className={inputClass} /></Field>
        <button type="submit" disabled={!serverId || Boolean(busy)} className={smallPrimary}>Save draft</button>
      </form>

      <Table head={['Port', 'Action', 'Source', 'Comment', 'State', '']} empty="No rules for this server.">
        {shown.map((r) => (
          <tr key={r.id}>
            <Td className="font-code font-semibold">{r.port}/{r.protocol}</Td>
            <Td><Badge value={r.action} /></Td>
            <Td className="font-code">{r.sourceIp}</Td>
            <Td className="text-ink-muted">{r.comment || '—'}</Td>
            <Td><Badge value={r.applied ? 'applied' : 'draft'} />{r.lastError && <div className="text-rose-700 mt-1 max-w-xs">{r.lastError}</div>}</Td>
            <Td className="text-right whitespace-nowrap space-x-1.5">
              {!r.applied && <button type="button" disabled={Boolean(busy)} onClick={() => act(r.id, { action: 'apply_firewall_rule', id: r.id }, 'The rule is active on the server.')} className={smallPrimary}>Apply</button>}
              <button type="button" disabled={Boolean(busy)} onClick={() => confirm(r.applied ? 'Remove this rule from the server?' : 'Delete this draft?') && act(r.id, { action: 'delete_firewall_rule', id: r.id }, 'Removed.')} className={dangerBtn}>Remove</button>
            </Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
