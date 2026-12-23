'use client';

import { useCallback, useEffect, useState } from 'react';
import { Lock, Plus, Trash2 } from 'lucide-react';
import {
  api, Badge, dangerBtn, Field, inputClass, PageHead, smallBtn, smallPrimary, Table, Td, useActions, waitForJob, when,
} from '@/components/portal-ui';
import type { NxServer, NxSslCertificate } from '@/lib/nexdeploy/types';

const OPS = '/api/nexdeploy/ops';

export default function AdminSslPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [certs, setCerts] = useState<NxSslCertificate[]>([]);
  const [servers, setServers] = useState<NxServer[]>([]);
  const [emailConfigured, setEmailConfigured] = useState(true);
  const [form, setForm] = useState({ domain: '', serverId: '' });

  const load = useCallback(async () => {
    try {
      const [c, s] = await Promise.all([api(`${OPS}?module=ssl`), api('/api/nexdeploy/servers')]);
      setCerts(c.certificates);
      setEmailConfigured(c.emailConfigured);
      setServers(s.servers);
      setForm((f) => (f.serverId ? f : { ...f, serverId: s.servers[0]?.id || '' }));
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [notify]);
  useEffect(() => {
    load();
  }, [load]);

  const issue = (domain: string, serverId?: string) => run(`issue:${domain}`, async () => {
    try {
      const { jobId } = await api(OPS, { action: 'issue_ssl', domain, serverId });
      await load();
      await waitForJob(jobId);
      return `The certificate for ${domain} is active.`;
    } finally {
      await load();
    }
  });

  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={Lock} title="SSL Certificates" description="Free Let's Encrypt certificates. The domain must already point to the server, and Certbot must be installed there. Deployments request a certificate for the app's domain on their own." onRefresh={load} />
      {!emailConfigured && (
        <p className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs">Set LETSENCRYPT_EMAIL in the environment. Until then no certificate can be requested.</p>
      )}
      <form onSubmit={(e) => { e.preventDefault(); issue(form.domain, form.serverId); }} className="bg-white rounded-xl border border-hairline p-4 grid grid-cols-1 sm:grid-cols-[2fr_1fr_auto_auto] gap-3 items-end">
        <Field label="Domain"><input required value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} placeholder="app.example.com" className={inputClass} /></Field>
        <Field label="Server">
          <select required value={form.serverId} onChange={(e) => setForm({ ...form, serverId: e.target.value })} className={inputClass}>
            {servers.length === 0 && <option value="">No server connected</option>}
            {servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <button type="submit" disabled={Boolean(busy) || !emailConfigured || !form.serverId} className={smallPrimary}><Plus className="w-3.5 h-3.5" /> {busy?.startsWith('issue') ? 'Requesting…' : 'Request'}</button>
        <button type="button" disabled={Boolean(busy) || !form.serverId} className={smallBtn} onClick={() => run('sync', async () => {
          const { count } = await api(OPS, { action: 'sync_ssl', serverId: form.serverId });
          await load();
          return `Found ${count} certificate(s) on this server.`;
        })}>Read from server</button>
      </form>
      <Table head={['Domain', 'Server', 'Issuer', 'Expires', 'Status', '']} empty="No certificates yet.">
        {certs.map((c) => (
          <tr key={c.id}>
            <Td className="font-code font-semibold">{c.domain}</Td>
            <Td>{servers.find((s) => s.id === c.serverId)?.name || '—'}</Td>
            <Td>{c.issuer}</Td>
            <Td className="whitespace-nowrap">{when(c.expiresAt)}</Td>
            <Td><Badge value={c.status} />{c.lastError && <div className="text-rose-700 mt-1 max-w-sm whitespace-pre-wrap">{c.lastError}</div>}</Td>
            <Td className="text-right whitespace-nowrap space-x-1.5">
              {c.status !== 'active' && <button type="button" disabled={Boolean(busy)} onClick={() => issue(c.domain, c.serverId)} className={smallBtn}>Request again</button>}
              <button type="button" aria-label={`Remove ${c.domain}`} className={dangerBtn} onClick={() => confirm('Remove this entry from the list? The certificate stays on the server.') && run(c.id, async () => {
                await api(OPS, { action: 'delete_ssl', id: c.id });
                await load();
              })}><Trash2 className="w-3.5 h-3.5" /></button>
            </Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
