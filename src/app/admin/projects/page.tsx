'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { FolderKanban, Plus, Rocket, Trash2 } from 'lucide-react';
import {
  api, Badge, Check, Console, dangerBtn, Field, inputClass, Modal, PageHead, smallBtn, smallPrimary, useActions,
} from '@/components/portal-ui';
import type {
  FrameworkType, NxApplication, NxEnvironment, NxProject, NxRepository, NxServer, NxServiceDependency,
} from '@/lib/nexdeploy/types';

type Mode = NxApplication['deploymentMode'];
interface Preset {
  label: string;
  mode: Mode;
  build: string;
  start: string;
  output: string;
  install?: string;
  pm?: NxApplication['packageManager'];
}
const NPM_INSTALL: Record<string, string> = {
  npm: 'npm ci || npm install',
  pnpm: 'pnpm install --frozen-lockfile',
  yarn: 'yarn install --frozen-lockfile',
  none: '',
};
const PRESETS: Record<FrameworkType, Preset> = {
  'react-vite': { label: 'React + Vite', mode: 'static', build: 'npm run build', start: '', output: 'dist' },
  'vue-vite': { label: 'Vue + Vite', mode: 'static', build: 'npm run build', start: '', output: 'dist' },
  angular: { label: 'Angular', mode: 'static', build: 'npm run build', start: '', output: 'dist' },
  'nextjs-static': { label: 'Next.js static export', mode: 'static', build: 'npm run build', start: '', output: 'out' },
  static: { label: 'Plain HTML / CSS / JS', mode: 'static', build: '', start: '', output: '.', install: '', pm: 'none' },
  nextjs: { label: 'Next.js (server)', mode: 'runtime', build: 'npm run build', start: 'npx next start', output: '' },
  nestjs: { label: 'NestJS', mode: 'runtime', build: 'npm run build', start: 'node dist/main.js', output: '' },
  express: { label: 'Express', mode: 'runtime', build: '', start: 'npm start', output: '' },
  nodejs: { label: 'Node.js', mode: 'runtime', build: '', start: 'npm start', output: '' },
  laravel: { label: 'Laravel', mode: 'runtime', build: '', start: '', output: 'public', install: 'composer install --no-dev --optimize-autoloader', pm: 'none' },
  php: { label: 'PHP', mode: 'runtime', build: '', start: '', output: '.', install: '', pm: 'none' },
  python: { label: 'Python', mode: 'runtime', build: '', start: 'gunicorn app:app --bind 127.0.0.1:$PORT', output: '', install: 'pip install -r requirements.txt', pm: 'none' },
  docker: { label: 'Dockerfile', mode: 'container', build: '', start: '', output: '', install: '', pm: 'none' },
  'docker-compose': { label: 'Docker Compose', mode: 'container', build: '', start: '', output: '', install: '', pm: 'none' },
  custom: { label: 'Custom command', mode: 'runtime', build: '', start: '', output: '' },
};

const EMPTY = {
  projectId: '', environmentId: '', serverId: '', clientId: '', repositoryId: '', name: '',
  framework: 'react-vite' as FrameworkType, deploymentMode: 'static' as Mode, rootDirectory: '.', branch: 'main',
  nodeVersion: '22', packageManager: 'npm' as NxApplication['packageManager'], installCommand: NPM_INSTALL.npm,
  buildCommand: 'npm run build', startCommand: '', migrateCommand: '', outputDirectory: 'dist', port: '',
  webServer: 'apache' as NxApplication['webServer'], domain: '', healthCheckPath: '', memoryLimitMb: '',
};
type AppForm = typeof EMPTY;

interface Lists {
  projects: NxProject[];
  environments: NxEnvironment[];
  applications: NxApplication[];
  dependencies: NxServiceDependency[];
  servers: NxServer[];
  repositories: NxRepository[];
  clients: Array<{ id: string; name: string; email: string }>;
}
const NO_LISTS: Lists = { projects: [], environments: [], applications: [], dependencies: [], servers: [], repositories: [], clients: [] };

function AppEditor({ app, projectId, lists, onClose, onSaved }: {
  app?: NxApplication;
  projectId: string;
  lists: Lists;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState<AppForm>(() => {
    if (!app) return { ...EMPTY, projectId };
    const from = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, (app as any)[k] ?? '']));
    return { ...(from as AppForm), port: app.port ? String(app.port) : '', memoryLimitMb: app.memoryLimitMb ? String(app.memoryLimitMb) : '' };
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (changes: Partial<AppForm>) => setForm((f) => ({ ...f, ...changes }));
  const input = (key: keyof AppForm, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input value={form[key]} onChange={(e) => set({ [key]: e.target.value } as any)} className={inputClass} {...props} />
  );
  const repo = lists.repositories.find((r) => r.id === form.repositoryId);
  const runtime = form.deploymentMode === 'runtime' && !['php', 'laravel'].includes(form.framework);
  const live = Boolean(app?.currentReleaseId);

  const pickFramework = (framework: FrameworkType) => {
    const p = PRESETS[framework];
    const pm = p.pm || 'npm';
    set({
      framework, deploymentMode: p.mode, buildCommand: p.build, startCommand: p.start, outputDirectory: p.output,
      packageManager: pm, installCommand: p.install ?? NPM_INSTALL[pm],
    });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const { port, memoryLimitMb, projectId: pid, ...rest } = form;
    const payload = { ...rest, port: port || undefined, memoryLimitMb: memoryLimitMb || undefined };
    try {
      const d = app
        ? await api('/api/nexdeploy/apps', { id: app.id, ...payload }, 'PATCH')
        : await api('/api/nexdeploy/apps', { ...payload, projectId: pid });
      onSaved(app ? 'Saved. Changes take effect with the next deployment.' : `Created ${d.app.name}${d.app.port ? ` on port ${d.app.port}` : ''}.`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal wide title={app ? `Settings of ${app.name}` : 'Add application'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Field label="Name *">{input('name', { required: true, placeholder: 'Website / API' })}</Field>
          {!app && (
            <Field label="Project *">
              <select required value={form.projectId} onChange={(e) => set({ projectId: e.target.value, environmentId: '' })} className={inputClass}>
                {lists.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          )}
          <Field label="Environment">
            <select value={form.environmentId} onChange={(e) => set({ environmentId: e.target.value })} className={inputClass}>
              {!app && <option value="">Production</option>}
              {lists.environments.filter((x) => x.projectId === (app?.projectId || form.projectId)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          <Field label="Git repository" hint={lists.repositories.length ? undefined : 'Connect GitHub under Git & Auto-Deploy first.'}>
            <select
              value={form.repositoryId}
              onChange={(e) => set({ repositoryId: e.target.value, branch: lists.repositories.find((r) => r.id === e.target.value)?.defaultBranch || form.branch })}
              className={inputClass}
            >
              <option value="">Not linked</option>
              {lists.repositories.map((r) => <option key={r.id} value={r.id}>{r.fullName}</option>)}
            </select>
          </Field>
          <Field label="Branch">{input('branch', { required: true })}</Field>
          <Field label="Folder in the repository" hint="Use . for the top folder.">{input('rootDirectory')}</Field>
        </div>
        {repo?.detectedServices && repo.detectedServices.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-ink-muted">Detected in this repository:</span>
            {repo.detectedServices.map((s) => (
              <button
                key={s.rootDirectory}
                type="button"
                className={smallBtn}
                onClick={() => set({
                  name: form.name || s.name, rootDirectory: s.rootDirectory, framework: s.framework, deploymentMode: s.deploymentMode,
                  packageManager: s.packageManager, installCommand: PRESETS[s.framework].install ?? NPM_INSTALL[s.packageManager],
                  buildCommand: s.buildCommand, startCommand: s.startCommand, outputDirectory: s.outputDirectory,
                })}
              >
                {s.rootDirectory} ({s.framework})
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-3 border-t border-hairline">
          <Field label="Framework">
            <select value={form.framework} onChange={(e) => pickFramework(e.target.value as FrameworkType)} className={inputClass}>
              {Object.entries(PRESETS).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
            </select>
          </Field>
          <Field label="Runs as">
            <select value={form.deploymentMode} onChange={(e) => set({ deploymentMode: e.target.value as Mode })} className={inputClass}>
              <option value="static">Static files</option>
              <option value="runtime">Server process</option>
              <option value="container">Container</option>
              {form.deploymentMode === 'custom' && <option value="custom">Custom</option>}
            </select>
          </Field>
          <Field label="Package manager">
            <select
              value={form.packageManager}
              onChange={(e) => set({ packageManager: e.target.value as any, installCommand: NPM_INSTALL[e.target.value] })}
              className={inputClass}
            >
              {['npm', 'pnpm', 'yarn', 'none'].map((p) => <option key={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Node version">{input('nodeVersion', { required: true })}</Field>
          <Field label="Install command">{input('installCommand')}</Field>
          <Field label="Build command">{input('buildCommand')}</Field>
          {form.deploymentMode !== 'container' && <Field label="Public / output folder">{input('outputDirectory')}</Field>}
          {runtime && <Field label="Start command *" hint="The app must listen on the PORT variable.">{input('startCommand', { required: !app?.imported })}</Field>}
          <Field label="Migration command" hint="Runs before the new release goes live.">{input('migrateCommand', { placeholder: 'npx prisma migrate deploy' })}</Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-3 border-t border-hairline">
          <Field label="Server" hint={live ? 'A live app cannot move to another server.' : undefined}>
            <select disabled={live} value={form.serverId} onChange={(e) => set({ serverId: e.target.value })} className={inputClass}>
              <option value="">Assign later</option>
              {lists.servers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.publicIp})</option>)}
            </select>
          </Field>
          <Field label="Domain">{input('domain', { placeholder: 'app.example.com' })}</Field>
          <Field label="Web server">
            <select value={form.webServer} onChange={(e) => set({ webServer: e.target.value as any })} className={inputClass}>
              <option value="apache">Apache</option>
              <option value="nginx">Nginx</option>
              <option value="none">None (port only)</option>
            </select>
          </Field>
          {form.deploymentMode !== 'static' && (
            <>
              <Field label="Port" hint="Leave empty to pick a free one.">{input('port', { type: 'number', min: 1024, max: 65535 })}</Field>
              <Field label="Memory limit (MB)">{input('memoryLimitMb', { type: 'number', min: 64 })}</Field>
            </>
          )}
          <Field label="Health check path">{input('healthCheckPath', { placeholder: '/health' })}</Field>
          <Field label="Client">
            <select value={form.clientId} onChange={(e) => set({ clientId: e.target.value })} className={inputClass}>
              <option value="">Admin only</option>
              {lists.clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
            </select>
          </Field>
        </div>
        {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={smallBtn}>Cancel</button>
          <button type="submit" disabled={saving} className={smallPrimary}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function EnvEditor({ app, onClose }: { app: NxApplication; onClose: () => void }) {
  const { run, busy, toastNode, notify } = useActions();
  const [vars, setVars] = useState<any[]>([]);
  const [bindings, setBindings] = useState<any[]>([]);
  const [form, setForm] = useState({ key: '', value: '', isSecret: true, isBuildTime: false });
  const [text, setText] = useState('');
  const load = useCallback(async () => {
    try {
      const d = await api(`/api/nexdeploy/apps?id=${encodeURIComponent(app.id)}`);
      setVars(d.envVariables);
      setBindings(d.bindings);
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [app.id, notify]);
  useEffect(() => {
    load();
  }, [load]);
  const post = (body: Record<string, unknown>) => api('/api/nexdeploy/apps', { applicationId: app.id, ...body });

  return (
    <Modal wide title={`Environment variables of ${app.name}`} onClose={onClose}>
      {toastNode}
      <p className="text-xs text-ink-muted">Values are stored encrypted. Changes reach the app with the next deployment.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run('set', async () => {
            await post({ action: 'set_env', ...form });
            setForm({ ...form, key: '', value: '' });
            await load();
            return 'Saved.';
          });
        }}
        className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
      >
        <input required aria-label="Name" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} placeholder="VITE_API_URL" className={`${inputClass} font-code`} />
        <input aria-label="Value" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="Value" type={form.isSecret ? 'password' : 'text'} autoComplete="off" className={`${inputClass} font-code`} />
        <Check label="Secret (hide the value)" checked={form.isSecret} onChange={(v) => setForm({ ...form, isSecret: v })} />
        <Check label="Needed only while building" checked={form.isBuildTime} onChange={(v) => setForm({ ...form, isBuildTime: v })} />
        <button type="submit" disabled={busy === 'set'} className={`${smallPrimary} sm:col-span-2`}>Save variable</button>
      </form>
      <details className="text-xs">
        <summary className="cursor-pointer font-semibold">Import a .env file</summary>
        <textarea aria-label=".env content" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={'API_KEY=…\nDEBUG=false'} className="w-full mt-2 p-3 rounded-md bg-neutral-surface border border-hairline font-code" />
        <button
          type="button"
          disabled={!text.trim() || busy === 'import'}
          className={`${smallBtn} mt-2`}
          onClick={() => run('import', async () => {
            const d = await post({ action: 'import_env', text });
            setText('');
            await load();
            return `Imported ${d.count} variables.`;
          })}
        >
          Import
        </button>
      </details>
      <div className="divide-y divide-hairline border-t border-hairline text-xs">
        {vars.length === 0 && <p className="py-4 text-ink-muted text-center">No variables yet.</p>}
        {vars.map((v) => (
          <div key={v.id} className="py-2 flex items-center gap-3">
            <span className="font-code font-semibold text-ink">{v.key}</span>
            <span className="font-code text-ink-muted truncate flex-1 text-right">{v.valueMasked}</span>
            <button
              type="button"
              aria-label={`Delete ${v.key}`}
              className={dangerBtn}
              onClick={() => confirm(`Delete ${v.key}?`) && run(v.id, async () => {
                await post({ action: 'delete_env', variableId: v.id });
                await load();
                return `Deleted ${v.key}.`;
              })}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {bindings.map((b) => (
          <div key={b.id} className="py-2 flex justify-between gap-3">
            <span className="font-code font-semibold">{b.envKey}</span>
            <span className="text-ink-muted">from a linked database</span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function ProjectEditor({ project, lists, onClose, reload }: { project?: NxProject; lists: Lists; onClose: () => void; reload: () => Promise<void> }) {
  const { run, busy, toastNode } = useActions();
  const [form, setForm] = useState({ name: project?.name || '', description: project?.description || '', clientId: project?.clientId || '' });
  const [envName, setEnvName] = useState('');
  const [dep, setDep] = useState({ sourceAppId: '', targetAppId: '', watchPath: '' });
  const apps = lists.applications.filter((a) => a.projectId === project?.id);
  const appName = (id: string) => apps.find((a) => a.id === id)?.name || id;
  const API = '/api/nexdeploy/projects';

  return (
    <Modal title={project ? `Settings of ${project.name}` : 'New project'} onClose={onClose}>
      {toastNode}
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          run('save', async () => {
            if (project) await api(API, { id: project.id, ...form }, 'PATCH');
            else await api(API, form);
            await reload();
            onClose();
          });
        }}
      >
        <Field label="Name *"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} /></Field>
        <Field label="Description"><input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} /></Field>
        <Field label="Client">
          <select value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} className={inputClass}>
            <option value="">Admin only</option>
            {lists.clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
          </select>
        </Field>
        <div className="flex justify-end"><button type="submit" disabled={busy === 'save'} className={smallPrimary}>Save</button></div>
      </form>
      {project && (
        <>
          <div className="space-y-2 pt-3 border-t border-hairline">
            <h3 className="text-sm font-bold">Environments</h3>
            {lists.environments.filter((e) => e.projectId === project.id).map((env) => (
              <div key={env.id} className="flex flex-wrap items-center gap-4 text-xs p-2 rounded-lg border border-hairline">
                <strong className="flex-1">{env.name}</strong>
                {([['autoDeployEnabled', 'Auto-deploy'], ['requireApproval', 'Pushes need approval']] as const).map(([key, label]) => (
                  <Check
                    key={key}
                    label={label}
                    checked={env[key]}
                    onChange={(v) => run(env.id, async () => {
                      await api(API, { environmentId: env.id, [key]: v }, 'PATCH');
                      await reload();
                    })}
                  />
                ))}
              </div>
            ))}
            <div className="flex gap-2">
              <input aria-label="New environment" value={envName} onChange={(e) => setEnvName(e.target.value)} placeholder="New environment" className={inputClass} />
              <button
                type="button"
                disabled={!envName.trim()}
                className={smallBtn}
                onClick={() => run('env', async () => {
                  await api(API, { action: 'add_environment', projectId: project.id, name: envName });
                  setEnvName('');
                  await reload();
                })}
              >
                Add
              </button>
            </div>
          </div>
          {apps.length > 1 && (
            <div className="space-y-2 pt-3 border-t border-hairline">
              <h3 className="text-sm font-bold">Shared code</h3>
              <p className="text-xs text-ink-muted">A push that changes the first app also deploys the second one.</p>
              {lists.dependencies.filter((d) => d.projectId === project.id).map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg border border-hairline">
                  <span>{appName(d.sourceAppId)} → {appName(d.targetAppId)} {d.watchPath && <code>({d.watchPath})</code>}</span>
                  <button type="button" className={dangerBtn} onClick={() => run(d.id, async () => {
                    await api(API, { action: 'delete_dependency', id: d.id });
                    await reload();
                  })}>Remove</button>
                </div>
              ))}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['sourceAppId', 'targetAppId'] as const).map((key) => (
                  <select key={key} aria-label={key === 'sourceAppId' ? 'Changed app' : 'Also deploy'} value={dep[key]} onChange={(e) => setDep({ ...dep, [key]: e.target.value })} className={inputClass}>
                    <option value="">{key === 'sourceAppId' ? 'Changed app' : 'Also deploy'}</option>
                    {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                ))}
                <input aria-label="Folder" value={dep.watchPath} onChange={(e) => setDep({ ...dep, watchPath: e.target.value })} placeholder="Folder (optional)" className={inputClass} />
                <button type="button" disabled={!dep.sourceAppId || !dep.targetAppId} className={smallBtn} onClick={() => run('dep', async () => {
                  await api(API, { action: 'add_dependency', ...dep });
                  await reload();
                })}>Add</button>
              </div>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

export default function AdminProjectsPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [lists, setLists] = useState<Lists>(NO_LISTS);
  const [loading, setLoading] = useState(true);
  const [appEditor, setAppEditor] = useState<{ app?: NxApplication; projectId: string } | null>(null);
  const [projectEditor, setProjectEditor] = useState<{ project?: NxProject } | null>(null);
  const [envFor, setEnvFor] = useState<NxApplication | null>(null);
  const [output, setOutput] = useState<{ title: string; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const main = await api('/api/nexdeploy/projects');
      // A staff role may see projects without seeing servers, repositories or clients.
      const [s, g, u] = await Promise.all(
        ['/api/nexdeploy/servers', '/api/nexdeploy/git', '/api/users'].map((url) => api(url).catch(() => ({})))
      );
      setLists({
        projects: main.projects,
        environments: main.environments,
        applications: main.applications,
        dependencies: main.dependencies,
        servers: s.servers || [],
        repositories: g.repositories || [],
        clients: (u.users || []).filter((x: any) => x.role === 'client'),
      });
    } catch (err: any) {
      notify(err.message, true);
    } finally {
      setLoading(false);
    }
  }, [notify]);
  useEffect(() => {
    load();
  }, [load]);

  const appAction = (app: NxApplication, action: string, done: string) =>
    run(`${app.id}:${action}`, async () => {
      await api('/api/nexdeploy/apps', { applicationId: app.id, action });
      await load();
      return `${app.name} ${done}.`;
    });
  const deploy = (app: NxApplication) =>
    run(`${app.id}:deploy`, async () => {
      const d = await api('/api/nexdeploy/deployments', { applicationId: app.id, action: 'deploy' });
      window.location.href = `/admin/deployments?id=${encodeURIComponent(d.deployment.id)}`;
    });
  const deleteApp = async (app: NxApplication) => {
    if (!confirm(`Delete "${app.name}"? It stops on the server and its site is removed. Its files stay on the server.`)) return;
    const url = `/api/nexdeploy/apps?id=${encodeURIComponent(app.id)}`;
    await run(app.id, async () => {
      try {
        await api(url, undefined, 'DELETE');
      } catch (err: any) {
        if (!err.message.startsWith('The app could not be removed from its server')) throw err;
        if (!confirm(`${err.message}\n\nDelete only the record here? The app keeps running on the server.`)) throw err;
        await api(`${url}&force=1`, undefined, 'DELETE');
      }
      await load();
      return `Deleted ${app.name}.`;
    });
  };
  const showLogs = (app: NxApplication) =>
    run(`${app.id}:logs`, async () => {
      const d = await api('/api/nexdeploy/apps', { applicationId: app.id, action: 'logs', lines: 300 });
      setOutput({ title: `Logs of ${app.name}`, text: d.logs || 'The app has written no logs yet.' });
    });
  const showVhost = (app: NxApplication) =>
    run(`${app.id}:vhost`, async () => {
      const d = await api(`/api/nexdeploy/apps?id=${encodeURIComponent(app.id)}`);
      setOutput({ title: `Web server config of ${app.name}`, text: d.vhostPreview || 'Set a domain and a web server first.' });
    });
  const toggle = (key: string, url: string, body: Record<string, unknown>) =>
    run(key, async () => {
      await api(url, body, 'PATCH');
      await load();
    });

  const autoButton = (on: boolean, onClick: () => void) => (
    <button type="button" onClick={onClick} aria-pressed={on} className={`px-2.5 py-1.5 rounded-md border text-[11px] font-semibold ${on ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white text-ink-muted border-hairline'}`}>
      Auto-deploy {on ? 'on' : 'off'}
    </button>
  );
  const hasProcess = (a: NxApplication) => a.deploymentMode !== 'static' && !['php', 'laravel'].includes(a.framework);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {toastNode}
      <PageHead
        icon={FolderKanban}
        title="Projects & Applications"
        description="A push deploys an app only when auto-deploy is on in all five places: platform settings, repository, project, environment and app."
        onRefresh={load}
      >
        <button type="button" onClick={() => setProjectEditor({})} className={smallBtn}><Plus className="w-3.5 h-3.5" /> New project</button>
        <button type="button" disabled={lists.projects.length === 0} onClick={() => setAppEditor({ projectId: lists.projects[0].id })} className={smallPrimary}><Plus className="w-3.5 h-3.5" /> Add application</button>
      </PageHead>

      {!loading && lists.projects.length === 0 && (
        <div className="p-10 bg-white border border-hairline rounded-2xl text-center space-y-3 text-sm">
          <p className="font-bold">No projects yet</p>
          <button type="button" onClick={() => setProjectEditor({})} className={smallPrimary}>Create the first project</button>
        </div>
      )}

      {lists.projects.map((p) => {
        const apps = lists.applications.filter((a) => a.projectId === p.id);
        return (
          <section key={p.id} className="bg-white border border-hairline rounded-xl overflow-hidden">
            <div className="p-4 bg-neutral-surface border-b border-hairline flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-base text-ink">{p.name}</h2>
                <span className="text-xs text-ink-muted">{p.description || p.slug} · {apps.length} app(s)</span>
              </div>
              <div className="flex items-center gap-2">
                {autoButton(p.autoDeployEnabled, () => toggle(p.id, '/api/nexdeploy/projects', { id: p.id, autoDeployEnabled: !p.autoDeployEnabled }))}
                <button type="button" onClick={() => setAppEditor({ projectId: p.id })} className={smallBtn}>Add app</button>
                <button type="button" onClick={() => setProjectEditor({ project: p })} className={smallBtn}>Settings</button>
                <button
                  type="button"
                  aria-label={`Delete ${p.name}`}
                  className={dangerBtn}
                  onClick={() => confirm(`Delete project "${p.name}"?`) && run(p.id, async () => {
                    await api(`/api/nexdeploy/projects?id=${encodeURIComponent(p.id)}`, undefined, 'DELETE');
                    await load();
                    return `Deleted ${p.name}.`;
                  })}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {apps.length === 0 && <p className="p-5 text-xs text-ink-muted">No apps in this project yet.</p>}
            <div className="divide-y divide-hairline">
              {apps.map((a) => {
                const server = lists.servers.find((s) => s.id === a.serverId);
                const working = Boolean(busy?.startsWith(a.id));
                return (
                  <div key={a.id} className="p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="font-display text-sm text-ink">{a.name}</strong>
                        <Badge value={a.status} />
                        <span className="text-ink-muted">{PRESETS[a.framework]?.label || a.framework}{a.port ? ` · port ${a.port}` : ''}{a.imported ? ' · imported' : ''}</span>
                      </div>
                      <div className="text-ink-muted break-words">
                        {a.domain ? <a className="text-crimson hover:underline" href={`https://${a.domain}`} target="_blank" rel="noreferrer">{a.domain}</a> : 'No domain'}
                        {' · '}{server?.name || (a.serverId ? 'Server' : 'No server')}{' · '}{a.branch}
                        {a.lastDeployedCommitSha && <> · live at <code>{a.lastDeployedCommitSha.slice(0, 7)}</code></>}
                        {a.pendingCommitSha && a.pendingCommitSha !== a.lastDeployedCommitSha && (
                          <span className="text-amber-700"> · new commit {a.pendingCommitSha.slice(0, 7)} waiting</span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {autoButton(a.autoDeployEnabled, () => toggle(a.id, '/api/nexdeploy/apps', { id: a.id, autoDeployEnabled: !a.autoDeployEnabled }))}
                      <button type="button" onClick={() => setAppEditor({ app: a, projectId: a.projectId })} className={smallBtn}>Settings</button>
                      <button type="button" onClick={() => setEnvFor(a)} className={smallBtn}>Env</button>
                      <button type="button" disabled={working} onClick={() => showVhost(a)} className={smallBtn}>VHost</button>
                      <button type="button" disabled={working || !a.serverId} onClick={() => showLogs(a)} className={smallBtn}>Logs</button>
                      {hasProcess(a) && a.serverId && a.status !== 'suspended' && (
                        <>
                          {a.status !== 'running' && <button type="button" disabled={working} onClick={() => appAction(a, 'start', 'started')} className={smallBtn}>Start</button>}
                          {a.status === 'running' && <button type="button" disabled={working} onClick={() => appAction(a, 'restart', 'restarted')} className={smallBtn}>Restart</button>}
                          {a.status === 'running' && <button type="button" disabled={working} onClick={() => confirm(`Stop ${a.name}?`) && appAction(a, 'stop', 'stopped')} className={smallBtn}>Stop</button>}
                        </>
                      )}
                      {a.currentReleaseId && (a.status === 'suspended'
                        ? <button type="button" disabled={working} onClick={() => appAction(a, 'resume', 'is online again')} className={smallBtn}>Resume</button>
                        : <button type="button" disabled={working} onClick={() => confirm(`Take ${a.name} offline?`) && appAction(a, 'suspend', 'is offline')} className={smallBtn}>Suspend</button>)}
                      <button
                        type="button"
                        disabled={working || !a.serverId || !a.repositoryId || a.status === 'deploying'}
                        title={!a.serverId || !a.repositoryId ? 'Set a server and a repository first' : undefined}
                        onClick={() => deploy(a)}
                        className={smallPrimary}
                      >
                        <Rocket className="w-3.5 h-3.5" /> Deploy
                      </button>
                      <button type="button" aria-label={`Delete ${a.name}`} disabled={working} onClick={() => deleteApp(a)} className={dangerBtn}><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      {lists.projects.length > 0 && lists.servers.length === 0 && !loading && (
        <p className="text-xs text-ink-muted">No server is connected. <Link className="text-crimson underline" href="/admin/infrastructure">Connect a VPS</Link> before the first deployment.</p>
      )}

      {appEditor && (
        <AppEditor {...appEditor} lists={lists} onClose={() => setAppEditor(null)} onSaved={(m) => { setAppEditor(null); notify(m); load(); }} />
      )}
      {projectEditor && (
        <ProjectEditor
          project={projectEditor.project && lists.projects.find((p) => p.id === projectEditor.project!.id)}
          lists={lists}
          onClose={() => setProjectEditor(null)}
          reload={load}
        />
      )}
      {envFor && <EnvEditor app={envFor} onClose={() => setEnvFor(null)} />}
      {output && <Modal wide title={output.title} onClose={() => setOutput(null)}><Console text={output.text} className="max-h-[60vh]" /></Modal>}
    </div>
  );
}
