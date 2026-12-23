'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Rocket, Trash2 } from 'lucide-react';
import DnsEditor, { DnsRecord } from '@/components/DnsEditor';
import FileManager, { FileBackend } from '@/components/FileManager';
import {
  api, Badge, bytes, Check, Console, dangerBtn, Field, inputClass, Modal, PageHead, smallBtn, smallPrimary, Table, Td, useActions, when,
} from '@/components/portal-ui';

const API = '/api/nexdeploy/client';

const fileBackend: FileBackend = {
  list: async (path) => (await api(API, { action: 'file_list', path })).entries,
  read: async (path) => (await api(API, { action: 'file_read', path })).content,
  write: (path, content) => api(API, { action: 'file_write', path, content }),
  remove: (path) => api(API, { action: 'file_delete', path }),
  upload: async (folder, file) => {
    if (file.size > 10 * 1024 * 1024) throw new Error('The file is larger than 10 MB');
    const url: string = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('The file could not be read'));
      reader.readAsDataURL(file);
    });
    await api(API, {
      action: 'file_write',
      path: `${folder === '/' ? '' : folder}/${file.name}`,
      content: url.slice(url.indexOf(',') + 1),
      encoding: 'base64',
    });
  },
};

function EnvModal({ app, onClose }: { app: any; onClose: () => void }) {
  const { run, busy, toastNode } = useActions();
  const [vars, setVars] = useState<any[]>([]);
  const [form, setForm] = useState({ key: '', value: '', isSecret: true });
  const load = useCallback(async () => setVars((await api(API, { action: 'list_env', applicationId: app.id })).variables), [app.id]);
  useEffect(() => {
    run('load', load);
  }, [load, run]);
  const change = (key: string, body: Record<string, unknown>, message: string) => run(key, async () => {
    await api(API, { applicationId: app.id, ...body });
    await load();
    return message;
  });
  return (
    <Modal title={`Variables of ${app.name}`} onClose={onClose}>
      {toastNode}
      <p className="text-xs text-ink-muted">Changes reach the app with its next deployment.</p>
      <form className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" onSubmit={async (e) => {
        e.preventDefault();
        if (await change('set', { action: 'set_env', ...form }, 'Saved.')) setForm({ ...form, key: '', value: '' });
      }}>
        <input required aria-label="Name" placeholder="API_KEY" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} className={inputClass} />
        <input aria-label="Value" placeholder="Value" type={form.isSecret ? 'password' : 'text'} autoComplete="off" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className={inputClass} />
        <Check label="Secret" checked={form.isSecret} onChange={(v) => setForm({ ...form, isSecret: v })} />
        <button type="submit" disabled={busy === 'set'} className={smallPrimary}>Save variable</button>
      </form>
      <div className="divide-y divide-hairline text-xs">
        {vars.map((v) => (
          <div key={v.id} className="py-2 flex items-center gap-3">
            <strong className="font-code">{v.key}</strong>
            <span className="flex-1 text-right font-code text-ink-muted truncate">{v.value ?? 'hidden'}</span>
            <button type="button" aria-label={`Delete ${v.key}`} className={dangerBtn} onClick={() => confirm(`Delete ${v.key}?`) && change(v.id, { action: 'delete_env', variableId: v.id }, 'Deleted.')}><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function DnsPanel({ zones }: { zones: Array<{ zoneId: string; name: string }> }) {
  const { run, busy, toastNode } = useActions();
  const [zoneId, setZoneId] = useState(zones[0].zoneId);
  const [records, setRecords] = useState<DnsRecord[]>([]);
  const call = useCallback((body: Record<string, unknown>, message?: string) => run('dns', async () => {
    setRecords((await api(API, { zoneId, ...body })).records);
    return message;
  }), [run, zoneId]);
  useEffect(() => {
    setRecords([]);
    call({ action: 'list_dns' });
  }, [call]);
  return (
    <section className="bg-white rounded-xl border border-hairline p-5 space-y-4">
      {toastNode}
      <h2 className="font-display font-bold text-base">DNS records</h2>
      <div className="max-w-xs"><Field label="Domain">
        <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className={inputClass}>{zones.map((z) => <option key={z.zoneId} value={z.zoneId}>{z.name}</option>)}</select>
      </Field></div>
      <DnsEditor key={zoneId} records={records} busy={Boolean(busy)} onSave={(record) => call({ action: 'upsert_dns', record }, 'Saved.')} onDelete={(r) => call({ action: 'delete_dns', recordId: r.id }, 'Deleted.')} />
    </section>
  );
}

export default function ClientAppsPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [data, setData] = useState<any>(null);
  const [envFor, setEnvFor] = useState<any>(null);
  const [logs, setLogs] = useState<{ name: string; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api(API));
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [notify]);
  useEffect(() => {
    load();
  }, [load]);
  const deploying = data?.applications.some((a: any) => a.status === 'deploying');
  useEffect(() => {
    if (!deploying) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [deploying, load]);

  const zones = useMemo(() => data?.zones || [], [data]);
  if (!data) return <>{toastNode}<p className="text-xs text-ink-muted p-6">Loading applications…</p></>;
  const can = data.permission.actions;
  const act = (app: any, action: string, message: string, extra = {}) => run(app.id, async () => {
    await api(API, { action, applicationId: app.id, ...extra });
    await load();
    return message;
  });

  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={Rocket} title="My Applications" description={`Service: ${data.permission.serviceType.replace(/_/g, ' ')}`} onRefresh={load} />
      {data.applications.length === 0 && <p className="bg-white rounded-xl border border-hairline p-8 text-xs text-ink-muted">No application is assigned to your account.</p>}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {data.applications.map((a: any) => {
          const locked = busy === a.id || a.status === 'deploying' || a.status === 'suspended';
          const info = [
            ['Branch', a.branch], ['Repository', a.repository], ['Version', a.lastDeployedCommitSha?.slice(0, 7)], ['Server', a.server?.hostname], ['IP', a.server?.ip],
            ['System', a.server?.os], ['SSH', a.server?.sshHost && `${a.server.sshHost}${a.server.sshPort ? `:${a.server.sshPort}` : ''}`],
            ['Memory', a.server?.usage && `${a.server.usage.ramUsedMb} of ${a.server.usage.ramTotalMb} MB`],
            ['Disk', a.server?.usage && `${a.server.usage.diskUsedGb} of ${a.server.usage.diskTotalGb} GB`],
          ].filter(([, v]) => v);
          return (
            <div key={a.id} className="bg-white rounded-xl border border-hairline p-5 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-base text-ink">{a.name}</h2>
                  {a.domain && <a href={`https://${a.domain}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-crimson hover:underline">{a.domain} <ExternalLink className="w-3 h-3" /></a>}
                </div>
                <Badge value={a.status} />
              </div>
              {info.length > 0 && <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 pt-2 border-t border-hairline">{info.map(([k, v]) => <React.Fragment key={k}><dt className="text-ink-muted">{k}</dt><dd className="font-code break-all">{v}</dd></React.Fragment>)}</dl>}
              <div className="flex flex-wrap gap-1.5">
                {a.hasProcess && can.canStartApp && a.status !== 'running' && <button type="button" disabled={locked} className={smallBtn} onClick={() => act(a, 'start', 'Started.')}>Start</button>}
                {a.hasProcess && can.canRestartApp && a.status === 'running' && <button type="button" disabled={locked} className={smallBtn} onClick={() => act(a, 'restart', 'Restarted.')}>Restart</button>}
                {a.hasProcess && can.canStopApp && a.status === 'running' && <button type="button" disabled={locked} className={smallBtn} onClick={() => confirm(`Stop ${a.name}? Visitors cannot reach it until you start it again.`) && act(a, 'stop', 'Stopped.')}>Stop</button>}
                {can.canRedeployApp && a.canRedeploy && <button type="button" disabled={locked} className={smallPrimary} onClick={() => act(a, 'redeploy', 'Deployment started.')}>Redeploy</button>}
                {can.canViewAppLogs && <button type="button" disabled={busy === a.id || a.status === 'suspended'} className={smallBtn} onClick={() => run(a.id, async () => setLogs({ name: a.name, text: (await api(API, { action: 'logs', applicationId: a.id })).logs || 'No logs yet.' }))}>Logs</button>}
                {can.canManageEnvVars && <button type="button" disabled={a.status === 'suspended'} className={smallBtn} onClick={() => setEnvFor(a)}>Variables</button>}
                {can.canManageDomains && <button type="button" disabled={locked} className={smallBtn} onClick={() => {
                  const domain = prompt('Domain of this app. Point its DNS to the server first.', a.domain || '');
                  if (domain !== null && domain.trim() !== (a.domain || '')) act(a, 'set_domain', 'Saved. The domain works after the next deployment.', { domain: domain.trim() });
                }}>Change domain</button>}
              </div>
            </div>
          );
        })}
      </div>

      {(can.canDownloadBackups || can.canRestoreBackups) && data.backups.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display font-bold text-base">Backups</h2>
          <Table head={['Backup of', 'Type', 'Size', 'Created', '']} empty="">
            {data.backups.map((b: any) => (
              <tr key={b.id}>
                <Td className="font-semibold">{b.targetName}</Td><Td>{b.type}</Td><Td>{bytes(b.sizeBytes)}</Td><Td>{when(b.createdAt)}</Td>
                <Td className="text-right whitespace-nowrap space-x-1.5">
                  {can.canDownloadBackups && <a className={smallBtn} href={`${API}?downloadBackup=${encodeURIComponent(b.id)}`}>Download</a>}
                  {b.canRestore && <button type="button" disabled={busy === b.id} className={smallBtn} onClick={() => confirm(`Replace the content of ${b.targetName} with this backup? The current content is backed up first.`) && run(b.id, async () => {
                    await api(API, { action: 'restore_backup', id: b.id });
                    return 'The restore has started. It can take some minutes.';
                  })}>Restore</button>}
                </Td>
              </tr>
            ))}
          </Table>
        </section>
      )}
      {zones.length > 0 && <DnsPanel zones={zones} />}
      {data.filesEnabled && <section className="bg-white rounded-xl border border-hairline p-5 space-y-3"><h2 className="font-display font-bold text-base">Files</h2><FileManager backend={fileBackend} /></section>}

      {envFor && <EnvModal app={envFor} onClose={() => setEnvFor(null)} />}
      {logs && <Modal wide title={`Logs of ${logs.name}`} onClose={() => setLogs(null)}><Console text={logs.text} className="max-h-[60vh]" /></Modal>}
    </div>
  );
}
