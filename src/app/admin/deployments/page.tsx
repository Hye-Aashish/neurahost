'use client';

import { useCallback, useEffect, useState } from 'react';
import { Rocket } from 'lucide-react';
import { api, Badge, Modal, PageHead, smallBtn, smallPrimary, Table, Td, useActions, when } from '@/components/portal-ui';
import type { NxApplication, NxDeployment, NxDeploymentLog, NxRelease } from '@/lib/nexdeploy/types';

const API = '/api/nexdeploy/deployments';
const ACTIVE = ['queued', 'running'];
const COLORS: Record<string, string> = { error: 'text-rose-400', warn: 'text-amber-300', success: 'text-emerald-300' };

/** Follows one deployment and fetches only the new log lines. */
function LogViewer({ id, onClose }: { id: string; onClose: () => void }) {
  const [deployment, setDeployment] = useState<NxDeployment | null>(null);
  const [logs, setLogs] = useState<NxDeploymentLog[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let after = 0;
    const poll = async () => {
      let active = true;
      try {
        const d = await api(`${API}?id=${encodeURIComponent(id)}&after=${after}`);
        if (stopped) return;
        setError('');
        setDeployment(d.deployment);
        if (d.logs.length) {
          after = d.logs[d.logs.length - 1].seq;
          setLogs((prev) => [...prev, ...d.logs]);
        }
        active = ACTIVE.includes(d.deployment.status);
      } catch (err: any) {
        if (stopped) return;
        setError(err.message);
      }
      if (active) timer = setTimeout(poll, 2000);
    };
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id]);

  return (
    <Modal wide title={`Deployment ${id}`} onClose={onClose}>
      {deployment && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Badge value={deployment.status} />
          <span>{deployment.currentStage.replace(/_/g, ' ')}</span>
          <div className="flex-1 min-w-[120px] h-1.5 rounded bg-neutral-surface overflow-hidden">
            <div className="h-full bg-crimson" style={{ width: `${deployment.progress}%` }} />
          </div>
          <span>{deployment.progress}%</span>
        </div>
      )}
      {(error || deployment?.errorSummary) && <p className="text-xs text-rose-700">{error || deployment?.errorSummary}</p>}
      <div className="p-4 rounded-xl bg-ink font-code text-[11px] space-y-0.5 max-h-[55vh] overflow-y-auto">
        {logs.length === 0 && <span className="text-white/60">Waiting for the worker…</span>}
        {logs.map((l) => (
          <div key={l.id} className={`whitespace-pre-wrap break-words ${COLORS[l.level] || 'text-neutral-200'}`}>
            [{l.stage}] {l.message}
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default function AdminDeploymentsPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [deployments, setDeployments] = useState<NxDeployment[]>([]);
  const [apps, setApps] = useState<NxApplication[]>([]);
  const [releases, setReleases] = useState<NxRelease[]>([]);
  const [appFilter, setAppFilter] = useState('');
  const [logsFor, setLogsFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api(API + (appFilter ? `?applicationId=${encodeURIComponent(appFilter)}` : ''));
      setDeployments(d.deployments);
      setApps(d.applications);
      setReleases(d.releases);
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [appFilter, notify]);
  useEffect(() => {
    load();
  }, [load]);
  // A link from another page can open one deployment directly.
  useEffect(() => setLogsFor(new URLSearchParams(window.location.search).get('id')), []);
  const anyActive = deployments.some((d) => ACTIVE.includes(d.status));
  useEffect(() => {
    if (!anyActive) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [anyActive, load]);

  const act = (key: string, body: Record<string, unknown>, message: string, open = false) =>
    run(key, async () => {
      const d = await api(API, body);
      await load();
      if (open) setLogsFor(d.deployment.id);
      return message;
    });

  const appName = (id: string) => apps.find((a) => a.id === id)?.name || 'Deleted app';
  const rollbackTargets = releases.filter((r) => !r.isCurrent && (!appFilter || r.applicationId === appFilter));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {toastNode}
      <PageHead
        icon={Rocket}
        title="Deployments & Rollbacks"
        description="Each deployment builds a new release and goes live only after its health check passes. A failed deployment leaves the live release untouched."
        onRefresh={load}
      >
        <select aria-label="Filter by app" value={appFilter} onChange={(e) => setAppFilter(e.target.value)} className="h-9 px-2 rounded-md border border-hairline bg-white text-xs">
          <option value="">All apps</option>
          {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </PageHead>

      <Table head={['App', 'Source', 'Stage', 'Status', 'Started', '']} empty="No deployments yet. Start one from Projects & Apps.">
        {deployments.map((d) => (
          <tr key={d.id}>
            <Td>
              <strong className="text-ink block">{appName(d.applicationId)}</strong>
              <span className="font-code text-[10px] text-ink-muted">{d.id}</span>
            </Td>
            <Td className="max-w-xs">
              <span className="uppercase text-[10px] font-bold">{d.trigger.replace(/_/g, ' ')}</span> · {d.branch}{' '}
              <span className="font-code">{d.commitSha?.slice(0, 7)}</span>
              {d.commitMessage && <div className="text-ink-muted truncate">{d.commitMessage}</div>}
              <div className="text-ink-muted">by {d.triggeredBy}</div>
            </Td>
            <Td className="text-ink-muted">{d.currentStage.replace(/_/g, ' ')} ({d.progress}%)</Td>
            <Td>
              <Badge value={d.status} />
              {d.errorSummary && <div className="text-rose-700 mt-1 max-w-xs line-clamp-2" title={d.errorSummary}>{d.errorSummary}</div>}
            </Td>
            <Td className="whitespace-nowrap text-ink-muted">
              {when(d.startedAt || d.createdAt)}
              {d.durationMs ? <div>{Math.round(d.durationMs / 1000)} s</div> : null}
            </Td>
            <Td className="text-right space-x-1.5 whitespace-nowrap">
              <button type="button" onClick={() => setLogsFor(d.id)} className={smallBtn}>Logs</button>
              {d.status === 'awaiting_approval' && (
                <button type="button" disabled={busy === d.id} onClick={() => act(d.id, { action: 'approve', deploymentId: d.id }, 'Approved. The deployment is queued.', true)} className={smallPrimary}>Approve</button>
              )}
              {d.status === 'failed' && d.trigger !== 'rollback' && (
                <button type="button" disabled={busy === d.id} onClick={() => act(d.id, { action: 'retry', applicationId: d.applicationId, deploymentId: d.id }, 'Retry queued.', true)} className={smallBtn}>Retry</button>
              )}
              {[...ACTIVE, 'awaiting_approval'].includes(d.status) && !d.cancelRequested && (
                <button type="button" disabled={busy === d.id} onClick={() => act(d.id, { action: 'cancel', deploymentId: d.id }, 'Cancellation requested.')} className={smallBtn}>Cancel</button>
              )}
              {d.cancelRequested && ACTIVE.includes(d.status) && <span className="text-ink-muted">Cancelling…</span>}
            </Td>
          </tr>
        ))}
      </Table>

      <section className="space-y-3">
        <h2 className="font-display font-bold text-base text-ink">Earlier releases on the servers</h2>
        <Table head={['App', 'Commit', 'Created', '']} empty="No earlier release to roll back to yet.">
          {rollbackTargets.map((r) => (
            <tr key={r.id}>
              <Td className="font-semibold">{appName(r.applicationId)}</Td>
              <Td className="font-code">{r.commitSha?.slice(0, 7) || '—'}</Td>
              <Td className="text-ink-muted">{when(r.createdAt)}</Td>
              <Td className="text-right">
                <button
                  type="button"
                  disabled={busy === r.id}
                  onClick={() => {
                    const warning = r.hasSchemaMigration ? '\n\nThis release ran a database migration. Rolling back does not undo database changes.' : '';
                    if (!confirm(`Switch ${appName(r.applicationId)} back to this release?${warning}`)) return;
                    act(r.id, { action: 'rollback', applicationId: r.applicationId, targetReleaseId: r.id }, 'Rollback queued.', true);
                  }}
                  className={smallBtn}
                >
                  Roll back to this
                </button>
              </Td>
            </tr>
          ))}
        </Table>
      </section>

      {logsFor && <LogViewer key={logsFor} id={logsFor} onClose={() => { setLogsFor(null); load(); }} />}
    </div>
  );
}
