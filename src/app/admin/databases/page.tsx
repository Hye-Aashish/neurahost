'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Database, Play, Plus, Trash2 } from 'lucide-react';
import {
  api, Badge, Check, dangerBtn, DataGrid, Field, inputClass, Modal, PageHead, smallBtn, smallPrimary, Table, Td, useActions, when,
} from '@/components/portal-ui';
import type { DbEngine, NxApplication, NxDbBinding, NxDbConnection, NxDbQueryHistory, NxServer } from '@/lib/nexdeploy/types';

const API = '/api/nexdeploy/databases';
const ENGINES: Record<DbEngine, { label: string; port: string }> = {
  postgresql: { label: 'PostgreSQL', port: '5432' },
  mysql: { label: 'MySQL', port: '3306' },
  mariadb: { label: 'MariaDB', port: '3306' },
  mongodb: { label: 'MongoDB', port: '27017' },
  redis: { label: 'Redis', port: '6379' },
  supabase: { label: 'Supabase', port: '5432' },
};
const BINDING_LABELS: Record<NxDbBinding['bindingType'], string> = {
  uri: 'Connection string', host: 'Host', port: 'Port', user: 'User', password: 'Password', database: 'Database name',
  supabase_url: 'Supabase URL', supabase_anon: 'Supabase anon key',
};
type Conn = NxDbConnection & { suggestedBindings: Array<{ envKey: string; bindingType: NxDbBinding['bindingType'] }> };
interface Client { id: string; name: string; email: string }

const EMPTY = {
  name: '', engine: 'postgresql' as DbEngine, hostingType: 'cloud', serverId: '', clientId: '', host: '', port: '5432', databaseName: '',
  username: '', password: '', connectionUri: '', managementApiUrl: '', publicAnonKey: '', tlsEnabled: true, allowWriteQueries: false,
};

function AddConnection({ servers, clients, onClose, onSaved }: { servers: NxServer[]; clients: Client[]; onClose: () => void; onSaved: (id: string) => void }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (changes: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...changes }));
  const input = (key: keyof typeof EMPTY, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input value={form[key] as string} onChange={(e) => set({ [key]: e.target.value } as any)} className={inputClass} {...props} />
  );
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const d = await api(API, { action: 'create', ...form, port: form.port || undefined });
      onSaved(d.connection.id);
    } catch (err: any) {
      setError(err.message);
      setSaving(false);
    }
  };
  const local = form.hostingType === 'local_vps';
  return (
    <Modal title="Connect a database" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Name *">{input('name', { required: true })}</Field>
          <Field label="Engine">
            <select value={form.engine} onChange={(e) => set({ engine: e.target.value as DbEngine, port: ENGINES[e.target.value as DbEngine].port })} className={inputClass}>
              {Object.entries(ENGINES).map(([id, e]) => <option key={id} value={id}>{e.label}</option>)}
            </select>
          </Field>
          <Field label="Where it runs">
            <select
              value={form.hostingType}
              onChange={(e) => set(e.target.value === 'local_vps' ? { hostingType: 'local_vps', host: '127.0.0.1', tlsEnabled: false } : { hostingType: e.target.value, serverId: '' })}
              className={inputClass}
            >
              <option value="cloud">Cloud service</option>
              <option value="local_vps">On a connected VPS (through SSH)</option>
              <option value="remote_vps">On another VPS</option>
              <option value="self_hosted">Self-hosted</option>
            </select>
          </Field>
          {local && (
            <Field label="Server *">
              <select required value={form.serverId} onChange={(e) => set({ serverId: e.target.value })} className={inputClass}>
                <option value="">Choose…</option>
                {servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
          )}
          <Field wide label="Connection string" hint="Replaces host, port, user and password. Stored encrypted.">{input('connectionUri', { type: 'password', autoComplete: 'off' })}</Field>
          {!form.connectionUri && (
            <>
              <Field label="Host *">{input('host', { required: true })}</Field>
              <Field label="Port">{input('port', { type: 'number', min: 1, max: 65535 })}</Field>
              <Field label="User">{input('username', { autoComplete: 'off' })}</Field>
              <Field label="Password">{input('password', { type: 'password', autoComplete: 'new-password' })}</Field>
            </>
          )}
          <Field label="Database name">{input('databaseName')}</Field>
          <Field label="Client">
            <select value={form.clientId} onChange={(e) => set({ clientId: e.target.value })} className={inputClass}>
              <option value="">Admin only</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
            </select>
          </Field>
          {form.engine === 'supabase' && (
            <>
              <Field label="Supabase project URL">{input('managementApiUrl', { placeholder: 'https://xyz.supabase.co' })}</Field>
              <Field label="Supabase anon key">{input('publicAnonKey', { type: 'password', autoComplete: 'off' })}</Field>
            </>
          )}
          <Check label="Use TLS" checked={form.tlsEnabled} onChange={(v) => set({ tlsEnabled: v })} />
          <Check label="Allow confirmed write queries" checked={form.allowWriteQueries} onChange={(v) => set({ allowWriteQueries: v })} />
        </div>
        {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={smallBtn}>Cancel</button>
          <button type="submit" disabled={saving} className={smallPrimary}>Save and test</button>
        </div>
      </form>
    </Modal>
  );
}

function Explorer({ conn, apps, bindings, onClose, reload }: { conn: Conn; apps: NxApplication[]; bindings: NxDbBinding[]; onClose: () => void; reload: () => Promise<void> }) {
  const { run, busy, toastNode } = useActions();
  const [data, setData] = useState<{ items: string[]; rows?: any[]; columns?: string[]; stats?: { nextCursor?: string } } | null>(null);
  const [target, setTarget] = useState('');
  const [sql, setSql] = useState('');
  const [confirmWrite, setConfirmWrite] = useState(false);
  const [result, setResult] = useState<{ rows: any[]; columns: string[]; rowCount: number; durationMs: number } | null>(null);
  const [history, setHistory] = useState<NxDbQueryHistory[] | null>(null);
  const [bind, setBind] = useState({ applicationId: '', ...conn.suggestedBindings[0] });
  const isSql = !['mongodb', 'redis'].includes(conn.engine);

  const explore = useCallback((t = '', cursor?: string) => run('explore', async () => {
    setData(await api(API, { action: 'explore', connectionId: conn.id, target: t || undefined, cursor }));
    setTarget(t);
  }), [conn.id, run]);
  useEffect(() => {
    explore();
  }, [explore]);
  const next = data?.stats?.nextCursor;

  return (
    <Modal wide title={`${conn.name} (${ENGINES[conn.engine].label})`} onClose={onClose}>
      {toastNode}
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4 text-xs">
        <div className="space-y-2">
          {conn.engine === 'redis' && (
            <form onSubmit={(e) => { e.preventDefault(); explore(target); }}>
              <input aria-label="Key pattern" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="user:*" className={inputClass} />
            </form>
          )}
          <div className="border border-hairline rounded-lg max-h-80 overflow-y-auto p-1">
            {busy === 'explore' && !data && <p className="p-2 text-ink-muted">Connecting…</p>}
            {data?.items.length === 0 && <p className="p-2 text-ink-muted">Nothing found.</p>}
            {data?.items.map((item) => (
              <button key={item} type="button" disabled={conn.engine === 'redis'} onClick={() => explore(item)} className={`block w-full text-left px-2 py-1.5 rounded font-code truncate ${target === item ? 'bg-crimson-tint text-crimson font-semibold' : 'hover:bg-neutral-surface'}`}>{item}</button>
            ))}
          </div>
          {next && next !== '0' && <button type="button" className={smallBtn} onClick={() => explore(target, next)}>More keys</button>}
        </div>
        <div className="space-y-4 min-w-0">
          {data?.rows && <DataGrid rows={data.rows} columns={data.columns} />}
          {isSql && (
            <div className="space-y-2">
              <textarea aria-label="SQL query" rows={4} spellCheck={false} value={sql} onChange={(e) => setSql(e.target.value)} placeholder="SELECT …" className="w-full p-3 rounded-md border border-hairline font-code" />
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" disabled={!sql.trim() || busy === 'query'} className={smallPrimary} onClick={() => run('query', async () => {
                  setResult(null);
                  setResult(await api(API, { action: 'query', connectionId: conn.id, query: sql, confirmWrite }));
                })}><Play className="w-3.5 h-3.5" /> {busy === 'query' ? 'Running…' : 'Run'}</button>
                <button type="button" className={smallBtn} onClick={() => run('history', async () => setHistory((await api(API, { action: 'history', connectionId: conn.id })).history))}>History</button>
                {conn.allowWriteQueries ? <Check label="This query may change data" checked={confirmWrite} onChange={setConfirmWrite} /> : <span className="text-ink-muted">Read-only connection</span>}
              </div>
              {result && <><p className="text-ink-muted">{result.rowCount} row(s) in {result.durationMs} ms</p><DataGrid rows={result.rows} columns={result.columns} /></>}
              {history && (
                <div className="border border-hairline rounded-lg divide-y divide-hairline max-h-52 overflow-y-auto">
                  {history.length === 0 && <p className="p-2 text-ink-muted">No queries yet.</p>}
                  {history.map((h) => (
                    <button key={h.id} type="button" onClick={() => setSql(h.query)} className="block w-full text-left p-2 hover:bg-neutral-surface">
                      <span className="font-code block truncate">{h.query}</span>
                      <span className={h.success ? 'text-ink-muted' : 'text-rose-700'}>{h.actorName} · {when(h.createdAt)} · {h.success ? `${h.rowCount} rows` : h.error}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="space-y-2 pt-3 border-t border-hairline">
            <h3 className="font-bold text-sm">Give this database to an app</h3>
            {bindings.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-2">
                <span>{apps.find((a) => a.id === b.applicationId)?.name || 'Deleted app'} · <code>{b.envKey}</code> · {BINDING_LABELS[b.bindingType]}</span>
                <button type="button" className={dangerBtn} onClick={() => run(b.id, async () => {
                  await api(API, { action: 'unbind_app', bindingId: b.id });
                  await reload();
                })}>Remove</button>
              </div>
            ))}
            <form className="grid grid-cols-2 lg:grid-cols-4 gap-2" onSubmit={(e) => {
              e.preventDefault();
              run('bind', async () => {
                await api(API, { action: 'bind_app', connectionId: conn.id, ...bind });
                await reload();
                return 'Saved. The app receives it with its next deployment.';
              });
            }}>
              <select required aria-label="App" value={bind.applicationId} onChange={(e) => setBind({ ...bind, applicationId: e.target.value })} className={inputClass}>
                <option value="">Choose an app…</option>
                {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <select aria-label="Value" value={bind.bindingType} onChange={(e) => {
                const bindingType = e.target.value as NxDbBinding['bindingType'];
                setBind({ ...bind, bindingType, envKey: conn.suggestedBindings.find((s) => s.bindingType === bindingType)?.envKey || bind.envKey });
              }} className={inputClass}>
                {Object.entries(BINDING_LABELS).filter(([k]) => conn.engine === 'supabase' || !k.startsWith('supabase')).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
              <input required aria-label="Variable name" value={bind.envKey} onChange={(e) => setBind({ ...bind, envKey: e.target.value })} className={`${inputClass} font-code`} />
              <button type="submit" disabled={busy === 'bind'} className={smallBtn}>Add</button>
            </form>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default function AdminDatabasesPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [connections, setConnections] = useState<Conn[]>([]);
  const [bindings, setBindings] = useState<NxDbBinding[]>([]);
  const [apps, setApps] = useState<NxApplication[]>([]);
  const [servers, setServers] = useState<NxServer[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [engine, setEngine] = useState('all');
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api(API);
      setConnections(d.connections);
      setBindings(d.bindings);
      const [a, s, u] = await Promise.all(['/api/nexdeploy/apps', '/api/nexdeploy/servers', '/api/users'].map((url) => api(url).catch(() => ({}))));
      setApps(a.applications || []);
      setServers(s.servers || []);
      setClients((u.users || []).filter((x: any) => x.role === 'client'));
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [notify]);
  useEffect(() => {
    load();
  }, [load]);

  const test = (id: string) => run(id, async () => {
    try {
      const d = await api(API, { action: 'test', connectionId: id });
      return `Connected in ${d.latencyMs} ms (${d.version}).`;
    } finally {
      await load();
    }
  });
  const conn = connections.find((c) => c.id === selected);
  const shown = connections.filter((c) => engine === 'all' || c.engine === engine);

  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={Database} title="Databases" description="Look into your databases and pass their connection data to apps. Queries are read-only unless you allow writes for a connection." onRefresh={load}>
        <button type="button" onClick={() => setAdding(true)} className={smallPrimary}><Plus className="w-3.5 h-3.5" /> Connect database</button>
      </PageHead>
      <div className="flex flex-wrap gap-2">
        {[['all', 'All'], ...Object.entries(ENGINES).map(([id, e]) => [id, e.label])].map(([id, label]) => (
          <button key={id} type="button" aria-pressed={engine === id} onClick={() => setEngine(id)} className={`px-3 py-1.5 rounded-md text-xs font-semibold border ${engine === id ? 'bg-crimson text-white border-crimson' : 'bg-white text-ink-muted border-hairline'}`}>{label}</button>
        ))}
      </div>
      <Table head={['Name', 'Engine', 'Address', 'Status', 'Apps', '']} empty="No database connected.">
        {shown.map((c) => {
          const count = new Set(bindings.filter((b) => b.connectionId === c.id).map((b) => b.applicationId)).size;
          return (
            <tr key={c.id}>
              <Td><strong>{c.name}</strong><div className="text-ink-muted">{servers.find((s) => s.id === c.serverId)?.name || c.hostingType.replace(/_/g, ' ')}</div></Td>
              <Td>{ENGINES[c.engine].label}</Td>
              <Td className="font-code break-all">{c.host}:{c.port}{c.databaseName && `/${c.databaseName}`}</Td>
              <Td><Badge value={c.status} />{c.status === 'error' && c.lastError && <div className="text-rose-700 mt-1 max-w-xs break-words">{c.lastError}</div>}</Td>
              <Td>{count}</Td>
              <Td className="text-right whitespace-nowrap space-x-1.5">
                <button type="button" disabled={busy === c.id} onClick={() => test(c.id)} className={smallBtn}>{busy === c.id ? 'Testing…' : 'Test'}</button>
                <button type="button" onClick={() => setSelected(c.id)} className={smallPrimary}>Open</button>
                <button type="button" aria-label={`Remove ${c.name}`} className={dangerBtn} onClick={() => confirm(`Remove "${c.name}" from this panel? The database itself is not changed.`) && run(c.id, async () => {
                  await api(`${API}?id=${encodeURIComponent(c.id)}`, undefined, 'DELETE');
                  await load();
                  return 'Removed. The database was not changed.';
                })}><Trash2 className="w-3.5 h-3.5" /></button>
              </Td>
            </tr>
          );
        })}
      </Table>
      {adding && <AddConnection servers={servers} clients={clients} onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); load(); test(id); }} />}
      {conn && <Explorer key={conn.id} conn={conn} apps={apps} bindings={bindings.filter((b) => b.connectionId === conn.id)} onClose={() => setSelected(null)} reload={load} />}
    </div>
  );
}
