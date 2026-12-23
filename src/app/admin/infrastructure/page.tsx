'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { HardDrive, Plus, Trash2 } from 'lucide-react';
import {
  api, Badge, bytes, Check, Console, dangerBtn, Field, inputClass, Modal, PageHead, smallBtn, smallPrimary, useActions, waitForJob, when,
} from '@/components/portal-ui';
import type { NxServer, NxServerInventory } from '@/lib/nexdeploy/types';

const API = '/api/nexdeploy/servers';
const EMPTY = {
  name: '', publicIp: '', sshPort: '22', sshUsername: 'root', authType: 'password', password: '', privateKey: '', passphrase: '',
  provider: '', location: '', environment: 'production', notes: '',
};

function ServerEditor({ server, onClose, onSaved }: { server?: NxServer; onClose: () => void; onSaved: (message: string) => void }) {
  const [form, setForm] = useState<typeof EMPTY>(() =>
    server ? { ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, String((server as any)[k] ?? '')])) } : EMPTY
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const input = (key: keyof typeof EMPTY, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputClass} {...props} />
  );
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api(API, server ? { id: server.id, ...form } : form, server ? 'PATCH' : 'POST');
      onSaved(server ? 'Saved.' : 'Server saved. Use Test SSH to check the login.');
    } catch (err: any) {
      setError(err.message);
      setSaving(false);
    }
  };
  const keep = server ? 'Leave empty to keep the saved one.' : 'Stored encrypted.';
  return (
    <Modal title={server ? `Edit ${server.name}` : 'Connect a VPS'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Name *">{input('name', { required: true, placeholder: 'Mumbai VPS 1' })}</Field>
          <Field label="IP address or host name *">{input('publicIp', { required: true, placeholder: '203.0.113.10' })}</Field>
          <Field label="SSH port">{input('sshPort', { type: 'number', min: 1, max: 65535, required: true })}</Field>
          <Field label="SSH user" hint="root, or a user with password-less sudo.">{input('sshUsername', { required: true })}</Field>
          <Field label="Provider">{input('provider', { placeholder: 'Hetzner' })}</Field>
          <Field label="Location">{input('location', { placeholder: 'Mumbai' })}</Field>
          <Field label="Environment">
            <select value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })} className={inputClass}>
              {['production', 'staging', 'development', 'shared'].map((v) => <option key={v}>{v}</option>)}
            </select>
          </Field>
          <Field label="Login with">
            <select value={form.authType} onChange={(e) => setForm({ ...form, authType: e.target.value })} className={inputClass}>
              <option value="password">Password</option>
              <option value="private_key">Private key</option>
            </select>
          </Field>
          {form.authType === 'password' ? (
            <Field wide label="SSH password" hint={keep}>{input('password', { type: 'password', autoComplete: 'new-password', required: !server })}</Field>
          ) : (
            <>
              <Field wide label="Private key" hint={keep}>
                <textarea rows={5} required={!server} value={form.privateKey} onChange={(e) => setForm({ ...form, privateKey: e.target.value })} placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" className="w-full p-3 rounded-md bg-neutral-surface border border-hairline font-code text-xs" />
              </Field>
              <Field wide label="Key passphrase (if it has one)">{input('passphrase', { type: 'password', autoComplete: 'new-password' })}</Field>
            </>
          )}
          <Field wide label="Notes">{input('notes')}</Field>
        </div>
        {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={smallBtn}>Cancel</button>
          <button type="submit" disabled={saving} className={smallPrimary}>Save</button>
        </div>
      </form>
    </Modal>
  );
}

function ServerDetails({ server, onClose }: { server: NxServer; onClose: () => void }) {
  const { run, busy, notify, toastNode } = useActions();
  const [inventory, setInventory] = useState<NxServerInventory | null>(null);
  const [catalog, setCatalog] = useState<Array<{ id: string; label: string; versions: string[]; description: string }>>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [versions, setVersions] = useState<Record<string, string>>({});
  const [imports, setImports] = useState<number[]>([]);
  const [output, setOutput] = useState('');
  const url = `${API}/${server.id}`;

  const load = useCallback(async () => {
    try {
      const d = await api(url);
      setInventory(d.latestInventory);
      setCatalog(d.softwareCatalog);
      setImports((d.latestInventory?.suggestions || []).map((_: unknown, i: number) => i));
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [url, notify]);
  useEffect(() => {
    load();
  }, [load]);

  const preview = () => run('preview', async () => {
    const { plan } = await api(url, { action: 'preview_setup', packages: picked, versions });
    setOutput([...plan.warnings.map((w: string) => `! ${w}`), ...plan.packages.map((p: any) => `# ${p.label} ${p.version || ''}\n${p.installPreview}\n# Undo: ${p.rollbackNote}`)].join('\n\n'));
  });
  const install = () => {
    if (!confirm(`Install on ${server.name}: ${picked.join(', ')}?`)) return;
    run('install', async () => {
      setOutput('Waiting for the worker…');
      const { jobId } = await api(url, { action: 'install_setup', packages: picked, versions });
      await waitForJob(jobId, setOutput);
      await api(url, { action: 'discover' });
      await load();
      return 'Installation finished.';
    });
  };
  const suggestions = inventory?.suggestions || [];

  return (
    <Modal wide title={server.name} onClose={onClose}>
      {toastNode}
      <section className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-ink-muted">{inventory ? `Scanned ${when(inventory.scannedAt)}` : 'Not scanned yet.'} Scanning only reads.</p>
          <button type="button" disabled={busy === 'scan'} className={smallBtn} onClick={() => run('scan', async () => {
            await api(url, { action: 'discover' });
            await load();
            return 'Scan finished.';
          })}>{busy === 'scan' ? 'Scanning…' : 'Scan now'}</button>
        </div>
        {inventory && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {inventory.software.map((s) => (
                <span key={s.name} className={`px-2 py-0.5 rounded border ${s.installed ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'text-ink-muted border-hairline'}`}>
                  {s.name}{s.installed ? ` ${s.version || ''}` : ': not installed'}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-hairline max-h-52 overflow-y-auto">
                <strong className="block mb-1">Open ports ({inventory.listeningPorts.length})</strong>
                {inventory.listeningPorts.map((p, i) => <div key={i} className="font-code">{p.bind}:{p.port} {p.process}</div>)}
              </div>
              <div className="p-3 rounded-lg border border-hairline max-h-52 overflow-y-auto">
                <strong className="block mb-1">PM2 processes ({inventory.pm2Processes.length})</strong>
                {inventory.pm2Processes.map((p, i) => <div key={i} className="font-code">{p.name} · {p.status}{p.memoryMb ? ` · ${p.memoryMb} MB` : ''}</div>)}
              </div>
            </div>
          </>
        )}
      </section>

      {suggestions.length > 0 && (
        <section className="space-y-2 pt-3 border-t border-hairline text-xs">
          <h3 className="font-bold text-sm">Sites found on this server</h3>
          <p className="text-ink-muted">Importing only records them here. Nothing changes on the server.</p>
          {suggestions.map((s, i) => (
            <Check
              key={i}
              label={`${s.domain || s.suggestedName}${s.port ? ` · port ${s.port}` : ''} · ${s.framework || 'site'} · ${s.webServer || ''}`}
              checked={imports.includes(i)}
              onChange={(v) => setImports(v ? [...imports, i] : imports.filter((x) => x !== i))}
            />
          ))}
          <button type="button" disabled={imports.length === 0 || busy === 'import'} className={smallPrimary} onClick={() => run('import', async () => {
            const d = await api(url, { action: 'import_confirmed', items: imports.map((i) => suggestions[i]) });
            return `Imported ${d.importedCount} site(s)${d.skippedCount ? `, ${d.skippedCount} already known` : ''}.`;
          })}>Import {imports.length} site(s)</button>
        </section>
      )}

      <section className="space-y-3 pt-3 border-t border-hairline text-xs">
        <h3 className="font-bold text-sm">Install software</h3>
        <p className="text-ink-muted">For Ubuntu and Debian. Software that is already installed is left as it is.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {catalog.map((p) => (
            <div key={p.id} title={p.description} className="p-2 rounded-lg border border-hairline flex items-center justify-between gap-2">
              <Check label={p.label} checked={picked.includes(p.id)} onChange={(v) => setPicked(v ? [...picked, p.id] : picked.filter((x) => x !== p.id))} />
              {p.versions.length > 1 && (
                <select aria-label={`${p.label} version`} value={versions[p.id] || p.versions[0]} onChange={(e) => setVersions({ ...versions, [p.id]: e.target.value })} className="border border-hairline rounded px-1 py-0.5">
                  {p.versions.map((v) => <option key={v}>{v}</option>)}
                </select>
              )}
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={picked.length === 0 || Boolean(busy)} onClick={preview} className={smallBtn}>Preview commands</button>
          <button type="button" disabled={picked.length === 0 || Boolean(busy)} onClick={install} className={smallPrimary}>{busy === 'install' ? 'Installing…' : 'Install'}</button>
        </div>
        {output && <Console text={output} className="max-h-80" />}
      </section>
    </Modal>
  );
}

export default function AdminInfrastructurePage() {
  const { run, busy, notify, toastNode } = useActions();
  const [servers, setServers] = useState<NxServer[] | null>(null);
  const [editor, setEditor] = useState<{ server?: NxServer } | null>(null);
  const [details, setDetails] = useState<NxServer | null>(null);

  const load = useCallback(async () => {
    try {
      setServers((await api(API)).servers);
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [notify]);
  useEffect(() => {
    load();
  }, [load]);

  const test = (s: NxServer) => run(s.id, async () => {
    const url = `${API}/${s.id}`;
    try {
      const d = await api(url, { action: 'test_ssh' });
      return `${s.name}: login works (${d.latencyMs} ms, ${d.osName}).`;
    } catch (err: any) {
      if (!err.data?.hostKeyMismatch) throw err;
      const ok = confirm(`${err.message}\n\nDid you reinstall this server? Only then trust the new key:\n${err.data.hostKeyFingerprint}`);
      if (!ok) throw new Error('The new host key was not trusted.');
      await api(url, { action: 'repin_host_key', fingerprint: err.data.hostKeyFingerprint });
      return 'The new host key is trusted. Test the login again.';
    } finally {
      await load();
    }
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {toastNode}
      <PageHead icon={HardDrive} title="VPS Fleet & SSH" description="Connect Ubuntu or Debian servers over SSH, scan them, import existing sites and install software." onRefresh={load}>
        <button type="button" onClick={() => setEditor({})} className={smallPrimary}><Plus className="w-3.5 h-3.5" /> Connect VPS</button>
      </PageHead>

      {servers?.length === 0 && (
        <div className="p-10 bg-white border border-hairline rounded-2xl text-center text-sm space-y-3">
          <p className="font-bold">No server connected</p>
          <button type="button" onClick={() => setEditor({})} className={smallPrimary}>Connect the first VPS</button>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {servers?.map((s) => (
          <div key={s.id} className="p-5 bg-white border border-hairline rounded-xl space-y-4 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display font-bold text-base text-ink">{s.name}</h2>
                <div className="text-ink-muted font-code break-all">{s.sshUsername}@{s.publicIp}:{s.sshPort}</div>
              </div>
              <Badge value={s.status} />
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 p-3 rounded-lg bg-neutral-surface">
              {([
                ['System', s.osName || 'Not scanned'],
                ['Location', [s.provider, s.location].filter(Boolean).join(' · ') || '—'],
                ['Memory', s.ramTotalMb ? `${bytes((s.ramUsedMb || 0) * 1048576)} of ${bytes(s.ramTotalMb * 1048576)}` : '—'],
                ['Disk', s.diskTotalGb ? `${s.diskUsedGb} of ${s.diskTotalGb} GB` : '—'],
                ['Host key', s.hostKeyPinned ? 'Pinned' : 'Learned at the first login'],
                ['Last check', when(s.lastCheckedAt)],
              ] as const).map(([k, v]) => (
                <React.Fragment key={k}><dt className="text-ink-muted">{k}</dt><dd className="text-right break-words">{v}</dd></React.Fragment>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy === s.id} onClick={() => test(s)} className={smallBtn}>{busy === s.id ? 'Testing…' : 'Test SSH'}</button>
              <button type="button" onClick={() => setDetails(s)} className={smallPrimary}>Scan & setup</button>
              <button type="button" onClick={() => setEditor({ server: s })} className={smallBtn}>Edit</button>
              <button type="button" aria-label={`Remove ${s.name}`} className={dangerBtn} onClick={() => confirm(`Remove "${s.name}" from this panel? The VPS itself is not changed.`) && run(s.id, async () => {
                await api(`${API}?id=${encodeURIComponent(s.id)}`, undefined, 'DELETE');
                await load();
                return `Removed ${s.name}.`;
              })}><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        ))}
      </div>
      {editor && <ServerEditor server={editor.server} onClose={() => setEditor(null)} onSaved={(m) => { setEditor(null); notify(m); load(); }} />}
      {details && <ServerDetails server={details} onClose={() => { setDetails(null); load(); }} />}
    </div>
  );
}
