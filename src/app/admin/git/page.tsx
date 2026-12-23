'use client';

import { useCallback, useEffect, useState } from 'react';
import { GitBranch, Plus, Trash2 } from 'lucide-react';
import {
  api, Badge, dangerBtn, Field, inputClass, Modal, PageHead, smallBtn, smallPrimary, Table, Td, useActions, when,
} from '@/components/portal-ui';
import type { NxGitIntegration, NxRepository, NxWebhookDelivery } from '@/lib/nexdeploy/types';

const API = '/api/nexdeploy/git';

export default function AdminGitPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [integrations, setIntegrations] = useState<NxGitIntegration[]>([]);
  const [repositories, setRepositories] = useState<NxRepository[]>([]);
  const [deliveries, setDeliveries] = useState<NxWebhookDelivery[]>([]);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [filter, setFilter] = useState('');
  const [adding, setAdding] = useState<{ label: string; token: string } | null>(null);
  const [manual, setManual] = useState<{ repo: string; url: string; secret: string } | null>(null);
  const [commits, setCommits] = useState<{ repo: string; branches: any[]; commits: any[] } | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api(API);
      setIntegrations(d.integrations);
      setRepositories(d.repositories);
      setDeliveries(d.deliveries);
      setWebhookUrl(d.webhookUrl);
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [notify]);
  useEffect(() => {
    load();
  }, [load]);

  const act = (key: string, body: Record<string, unknown>, message: (d: any) => string | void) =>
    run(key, async () => {
      const d = await api(API, body);
      await load();
      return message(d);
    });
  const shown = repositories.filter((r) => r.fullName.toLowerCase().includes(filter.toLowerCase()));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {toastNode}
      <PageHead icon={GitBranch} title="Git & Auto-Deploy" description={<>Pushes arrive at <code>{webhookUrl || '/api/webhooks/github'}</code> and are checked against each repository&apos;s own secret.</>} onRefresh={load}>
        <button type="button" onClick={() => setAdding({ label: '', token: '' })} className={smallPrimary}><Plus className="w-3.5 h-3.5" /> Connect GitHub</button>
      </PageHead>

      <section className="p-5 bg-white border border-hairline rounded-xl space-y-3 text-xs">
        <h2 className="font-display font-bold text-base">GitHub accounts</h2>
        {integrations.length === 0 && <p className="text-ink-muted">No account connected. You need a personal access token.</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {integrations.map((i) => (
            <div key={i.id} className="p-3.5 rounded-lg bg-neutral-surface border border-hairline flex items-center justify-between gap-2">
              <div className="min-w-0"><strong className="block truncate">{i.label}</strong><span className="text-ink-muted">@{i.accountLogin}</span></div>
              <div className="flex gap-1.5">
                <button type="button" disabled={busy === i.id} className={smallBtn} onClick={() => act(i.id, { action: 'sync_repos', integrationId: i.id }, (d) => `Synced ${d.syncedCount} repositories.`)}>{busy === i.id ? 'Syncing…' : 'Sync repos'}</button>
                <button type="button" aria-label={`Disconnect ${i.label}`} className={dangerBtn} onClick={() => confirm(`Disconnect @${i.accountLogin}? Its repositories disappear from this panel.`) && act(i.id, { action: 'delete_integration', integrationId: i.id }, () => 'Disconnected.')}><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border border-hairline rounded-xl overflow-hidden">
        <div className="p-4 border-b border-hairline flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display font-bold text-base">Repositories ({repositories.length})</h2>
          <input aria-label="Search repositories" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search" className={`${inputClass} !w-56`} />
        </div>
        <div className="divide-y divide-hairline text-xs">
          {shown.length === 0 && <p className="p-6 text-ink-muted">{repositories.length ? 'No repository matches.' : 'Connect an account and sync it.'}</p>}
          {shown.map((r) => (
            <div key={r.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{r.fullName}</strong><span className="text-ink-muted">{r.defaultBranch}{r.isPrivate ? ' · private' : ''}</span>
                  <Badge value={r.webhookStatus === 'none' ? 'no webhook' : `webhook ${r.webhookStatus}`} />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.detectedServices?.map((s) => <span key={s.rootDirectory} className="px-2 py-0.5 rounded border border-hairline bg-neutral-surface">{s.rootDirectory} ({s.framework})</span>)}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" disabled={busy === r.id} className={smallBtn} onClick={() => act(r.id, { action: 'detect_monorepo', repositoryId: r.id }, (d) => `Found ${d.detectedServices.length} app folder(s).`)}>Detect apps</button>
                <button type="button" disabled={busy === r.id} className={smallBtn} onClick={() => run(r.id, async () => {
                  const d = await api(API, { action: 'branches_commits', repositoryId: r.id });
                  setCommits({ repo: r.fullName, branches: d.branches, commits: d.commits });
                })}>Commits</button>
                <button type="button" disabled={busy === r.id} className={smallBtn} onClick={() => act(r.id, { action: 'create_webhook', repositoryId: r.id }, () => 'The webhook is active on GitHub.')}>{r.webhookStatus === 'active' ? 'Repair webhook' : 'Create webhook'}</button>
                <button type="button" disabled={busy === r.id} className={smallBtn} onClick={() => act(r.id, { action: 'reveal_webhook_secret', repositoryId: r.id }, (d) => setManual({ repo: r.fullName, ...d }))}>Manual setup</button>
                <button type="button" aria-pressed={r.autoDeployEnabled} disabled={busy === r.id} className={`px-2.5 py-1.5 rounded-md border text-[11px] font-semibold ${r.autoDeployEnabled ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'text-ink-muted border-hairline'}`} onClick={() => act(r.id, { action: 'toggle_autodeploy', repositoryId: r.id, autoDeployEnabled: !r.autoDeployEnabled }, () => undefined)}>Auto-deploy {r.autoDeployEnabled ? 'on' : 'off'}</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display font-bold text-base">Received pushes</h2>
        <Table head={['Repository', 'Branch / commit', 'Apps', 'Result', 'Received']} empty="GitHub has not sent anything yet.">
          {deliveries.map((d) => (
            <tr key={d.id}>
              <Td className="font-semibold">{d.repoFullName}</Td>
              <Td className="font-code">{d.branch || d.event} {d.commitSha?.slice(0, 7)}</Td>
              <Td>{d.triggeredDeploymentIds?.length || 0} deployed of {d.affectedAppIds?.length || 0} affected</Td>
              <Td><Badge value={d.status} />{d.reason && <div className="text-ink-muted mt-1 max-w-sm">{d.reason}</div>}</Td>
              <Td className="text-ink-muted whitespace-nowrap">{when(d.receivedAt)}</Td>
            </tr>
          ))}
        </Table>
      </section>

      {adding && (
        <Modal title="Connect GitHub" onClose={() => setAdding(null)}>
          <form className="space-y-3" onSubmit={async (e) => {
            e.preventDefault();
            if (await act('add', { action: 'add_integration', ...adding }, (d) => `Connected @${d.integration.accountLogin}. Now sync its repositories.`)) setAdding(null);
          }}>
            <Field label="Label *"><input required value={adding.label} onChange={(e) => setAdding({ ...adding, label: e.target.value })} className={inputClass} /></Field>
            <Field label="Personal access token *" hint="Classic token: repo and admin:repo_hook. Fine-grained token: Contents (read) and Webhooks (read and write).">
              <input required type="password" autoComplete="off" value={adding.token} onChange={(e) => setAdding({ ...adding, token: e.target.value })} className={inputClass} />
            </Field>
            <div className="flex justify-end"><button type="submit" disabled={busy === 'add'} className={smallPrimary}>{busy === 'add' ? 'Checking…' : 'Check and save'}</button></div>
          </form>
        </Modal>
      )}
      {manual && (
        <Modal title={`Webhook of ${manual.repo}`} onClose={() => setManual(null)}>
          <p className="text-xs text-ink-muted">On GitHub open Settings, Webhooks, Add webhook. Choose the content type application/json and the push event.</p>
          <Field label="Payload URL"><input readOnly value={manual.url} onFocus={(e) => e.target.select()} className={`${inputClass} font-code`} /></Field>
          <Field label="Secret"><input readOnly value={manual.secret} onFocus={(e) => e.target.select()} className={`${inputClass} font-code`} /></Field>
        </Modal>
      )}
      {commits && (
        <Modal wide title={commits.repo} onClose={() => setCommits(null)}>
          <p className="text-xs"><strong>Branches:</strong> {commits.branches.map((b) => b.name).join(', ')}</p>
          <Table head={['Commit', 'Message', 'Author']} empty="No commits.">
            {commits.commits.map((c) => <tr key={c.sha}><Td className="font-code">{c.sha?.slice(0, 7)}</Td><Td>{c.message}</Td><Td>{c.author}</Td></tr>)}
          </Table>
        </Modal>
      )}
    </div>
  );
}
