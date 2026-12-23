'use client';

import { useCallback, useEffect, useState } from 'react';
import { HardDriveDownload } from 'lucide-react';
import {
  api, Badge, bytes, dangerBtn, Field, inputClass, PageHead, smallBtn, smallPrimary, Table, Td, useActions, waitForJob, when,
} from '@/components/portal-ui';
import type { NxApplication, NxBackup, NxDbConnection, NxServer } from '@/lib/nexdeploy/types';

const OPS = '/api/nexdeploy/ops';

export default function AdminBackupsPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [backups, setBackups] = useState<NxBackup[]>([]);
  const [servers, setServers] = useState<NxServer[]>([]);
  const [apps, setApps] = useState<NxApplication[]>([]);
  const [dbs, setDbs] = useState<NxDbConnection[]>([]);
  const [form, setForm] = useState({ type: 'database', targetId: '', serverId: '' });

  const load = useCallback(async () => {
    try {
      const [b, s] = await Promise.all([api(`${OPS}?module=backups`), api('/api/nexdeploy/servers')]);
      setBackups(b.backups);
      setServers(s.servers);
      const [a, d] = await Promise.all(['apps', 'databases'].map((p) => api(`/api/nexdeploy/${p}`).catch(() => ({}))));
      setApps((a.applications || []).filter((x: NxApplication) => x.serverId));
      setDbs((d.connections || []).filter((x: NxDbConnection) => x.engine !== 'redis'));
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [notify]);
  useEffect(() => {
    load();
  }, [load]);

  const job = (key: string, body: Record<string, unknown>, done: string) => run(key, async () => {
    try {
      const { jobId } = await api(OPS, body);
      await load();
      await waitForJob(jobId);
    } finally {
      await load();
    }
    return done;
  });
  const targets: Array<{ id: string; name: string }> = form.type === 'application' ? apps : form.type === 'database' ? dbs : [];
  const db = form.type === 'database' ? dbs.find((d) => d.id === form.targetId) : undefined;
  const needsServer = form.type === 'web_config' || (db && !db.serverId);
  const serverName = (id?: string) => servers.find((s) => s.id === id)?.name || '—';

  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={HardDriveDownload} title="Backups" description="Archives are kept in /var/backups/nexdeploy on the server. Download important ones, because a lost server takes its own backups with it." onRefresh={load} />
      <form
        onSubmit={(e) => { e.preventDefault(); job('create', { action: 'create_backup', ...form }, 'Backup finished.'); }}
        className="bg-white rounded-xl border border-hairline p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <Field label="What">
          <select value={form.type} onChange={(e) => setForm({ type: e.target.value, targetId: '', serverId: '' })} className={inputClass}>
            <option value="database">Database</option>
            <option value="application">Application files</option>
            <option value="web_config">Web server config</option>
          </select>
        </Field>
        {form.type !== 'web_config' && (
          <Field label={form.type === 'database' ? 'Database' : 'Application'}>
            <select required value={form.targetId} onChange={(e) => setForm({ ...form, targetId: e.target.value, serverId: '' })} className={inputClass}>
              <option value="">Choose…</option>
              {targets.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
        )}
        {needsServer && (
          <Field label="Server">
            <select required value={form.serverId} onChange={(e) => setForm({ ...form, serverId: e.target.value })} className={inputClass}>
              <option value="">Choose…</option>
              {servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
        )}
        <button type="submit" disabled={Boolean(busy)} className={smallPrimary}>{busy === 'create' ? 'Creating…' : 'Create backup'}</button>
      </form>
      <Table head={['Target', 'Type', 'Server', 'Size', 'Status', 'Created', '']} empty="No backups yet.">
        {backups.map((b) => (
          <tr key={b.id}>
            <Td className="font-semibold">{b.targetName}</Td>
            <Td>{b.type.replace(/_/g, ' ')}</Td>
            <Td>{serverName(b.serverId)}</Td>
            <Td className="whitespace-nowrap">{bytes(b.sizeBytes)}</Td>
            <Td><Badge value={b.status} />{b.notes && <div className={`mt-1 max-w-xs ${b.status === 'failed' ? 'text-rose-700' : 'text-ink-muted'}`}>{b.notes}</div>}</Td>
            <Td className="text-ink-muted whitespace-nowrap">{when(b.createdAt)}</Td>
            <Td className="text-right whitespace-nowrap space-x-1.5">
              {b.remotePath && <a href={`${OPS}?module=download_backup&id=${encodeURIComponent(b.id)}`} className={smallBtn}>Download</a>}
              {b.remotePath && b.type === 'database' && (
                <button type="button" disabled={Boolean(busy)} className={smallBtn} onClick={() => confirm(`Replace the content of ${b.targetName} with the backup of ${when(b.createdAt)}?\n\nThe current content is backed up first.`) && job(b.id, { action: 'restore_backup', id: b.id }, 'Database restored.')}>{busy === b.id ? 'Restoring…' : 'Restore'}</button>
              )}
              {b.status !== 'pending' && (
                <button type="button" disabled={Boolean(busy)} className={dangerBtn} onClick={() => confirm('Delete this backup and its file on the server?') && run(b.id, async () => {
                  try {
                    await api(OPS, { action: 'delete_backup', id: b.id });
                  } catch (err: any) {
                    if (!confirm(`${err.message}\n\nDelete only the entry in this list?`)) throw err;
                    await api(OPS, { action: 'delete_backup', id: b.id, recordOnly: true });
                  }
                  await load();
                  return 'Deleted.';
                })}>Delete</button>
              )}
            </Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
