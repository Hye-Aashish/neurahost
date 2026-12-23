'use client';

import React, { useState, useEffect } from 'react';
import { KeyRound, Plus, Eye, EyeOff, RotateCw, Trash2, X, ShieldCheck } from 'lucide-react';

interface VaultItem {
  id: string;
  label: string;
  type: string;
  loginUrl?: string;
  hostname?: string;
  port?: number;
  username?: string;
  secretMasked: string;
  clientId?: string;
  visibleToClient: boolean;
  lastRotatedAt?: string;
  updatedAt: string;
}

export default function AdminVaultPage() {
  const [entries, setEntries] = useState<VaultItem[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [rotateTarget, setRotateTarget] = useState<VaultItem | null>(null);
  const [newSecret, setNewSecret] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    label: '',
    type: 'app_admin',
    loginUrl: '',
    hostname: '',
    port: '',
    username: '',
    secret: '',
    clientId: '',
    visibleToClient: false,
    notes: '',
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const load = async () => {
    setLoading(true);
    try {
      const [vRes, pRes] = await Promise.all([
        fetch('/api/nexdeploy/vault'),
        fetch('/api/nexdeploy/permissions'),
      ]);
      const vData = await vRes.json();
      const pData = await pRes.json();
      if (vData.success) setEntries(vData.entries || []);
      if (pData.success) setClients(pData.clients || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/nexdeploy/vault', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        port: form.port ? Number(form.port) : undefined,
        clientId: form.clientId || undefined,
      }),
    });
    const d = await r.json();
    if (r.ok && d.success) {
      setShowAdd(false);
      setForm({ label: '', type: 'app_admin', loginUrl: '', hostname: '', port: '', username: '', secret: '', clientId: '', visibleToClient: false, notes: '' });
      notify('Encrypted credential stored in vault.');
      load();
    } else {
      notify(d.error || 'Failed to save entry');
    }
  };

  const toggleReveal = async (item: VaultItem) => {
    if (revealed[item.id]) {
      setRevealed((r) => {
        const next = { ...r };
        delete next[item.id];
        return next;
      });
      return;
    }
    const r = await fetch('/api/nexdeploy/vault', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reveal', id: item.id }),
    });
    const d = await r.json();
    if (r.ok && d.success) {
      setRevealed((prev) => ({ ...prev, [item.id]: d.secret }));
      notify('Secret revealed and recorded in audit log.');
    }
  };

  const toggleClientVisibility = async (item: VaultItem) => {
    const r = await fetch('/api/nexdeploy/vault', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, visibleToClient: !item.visibleToClient }),
    });
    const d = await r.json();
    if (d.success) {
      notify(`Client visibility ${!item.visibleToClient ? 'enabled' : 'hidden'}.`);
      load();
    }
  };

  const submitRotate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rotateTarget || !newSecret) return;
    const r = await fetch('/api/nexdeploy/vault', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'rotate', id: rotateTarget.id, newSecret }),
    });
    const d = await r.json();
    if (d.success) {
      setRotateTarget(null);
      setNewSecret('');
      setRevealed({});
      notify('Secret rotated and audited.');
      load();
    }
  };

  const remove = async (item: VaultItem) => {
    if (!confirm(`Delete credential "${item.label}"?`)) return;
    const r = await fetch(`/api/nexdeploy/vault?id=${encodeURIComponent(item.id)}`, { method: 'DELETE' });
    if (r.ok) {
      notify('Credential removed.');
      load();
    }
  };

  return (
    <div className="space-y-6">
      {toast && <div className="fixed bottom-6 right-6 z-50 bg-ink text-white text-xs px-4 py-3 rounded-lg shadow-lg">{toast}</div>}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Credential Vault</h1>
          <p className="text-sm text-ink-muted mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Encrypted at rest. Every reveal and rotation is recorded in the audit trail.
          </p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5" /> Add Credential
        </button>
      </div>

      <div className="bg-white rounded-xl border border-hairline overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-neutral-surface border-b border-hairline text-ink-muted uppercase text-[10px] tracking-wider">
            <tr>
              <th className="px-4 py-3">Label</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Username / Host</th>
              <th className="px-4 py-3">Secret</th>
              <th className="px-4 py-3">Client Visible</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-ink-muted">Loading vault entries...</td></tr>
            ) : entries.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-muted">Vault is empty. Add application, database, SSH, SFTP, or API credentials.</td></tr>
            ) : (
              entries.map((e) => (
                <tr key={e.id} className="hover:bg-neutral-surface/60">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{e.label}</div>
                    {e.loginUrl && <div className="text-[11px] text-ink-muted truncate max-w-[200px]">{e.loginUrl}</div>}
                  </td>
                  <td className="px-4 py-3 font-code text-[11px] uppercase">{e.type.replace('_', ' ')}</td>
                  <td className="px-4 py-3 font-code text-[11px] text-ink-muted">
                    {e.username || '—'} {e.hostname ? `@ ${e.hostname}${e.port ? `:${e.port}` : ''}` : ''}
                  </td>
                  <td className="px-4 py-3 font-code text-[11px]">
                    {revealed[e.id] ? (
                      <span className="bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded select-all">
                        {revealed[e.id]}
                      </span>
                    ) : (
                      <span className="text-ink-muted">{e.secretMasked}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleClientVisibility(e)}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                        e.visibleToClient
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-neutral-surface text-ink-muted border-hairline'
                      }`}
                    >
                      {e.visibleToClient ? 'Visible' : 'Hidden'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                    <button onClick={() => toggleReveal(e)} className="p-1.5 rounded hover:bg-neutral-surface text-ink" title="Audited reveal">
                      {revealed[e.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button onClick={() => setRotateTarget(e)} className="p-1.5 rounded hover:bg-neutral-surface text-ink" title="Rotate secret">
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => remove(e)} className="p-1.5 rounded hover:bg-rose-50 text-rose-600" title="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4">
          <form onSubmit={handleAdd} className="bg-white rounded-xl border border-hairline w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold flex items-center gap-2"><KeyRound className="w-4 h-4 text-crimson" /> Add Vault Credential</h2>
              <button type="button" onClick={() => setShowAdd(false)} className="p-1 hover:bg-neutral-surface rounded"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">Label *</span>
                <input required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Client Admin Panel" className="w-full rounded border border-hairline px-3 py-2" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Type</span>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full rounded border border-hairline px-3 py-2 bg-white">
                  <option value="app_admin">App Admin</option>
                  <option value="database">Database</option>
                  <option value="ssh">SSH</option>
                  <option value="sftp">SFTP</option>
                  <option value="api_key">API Key</option>
                  <option value="external">External Service</option>
                  <option value="custom">Custom</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Assign Client (optional)</span>
                <select value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} className="w-full rounded border border-hairline px-3 py-2 bg-white">
                  <option value="">Admin only</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Hostname</span>
                <input value={form.hostname} onChange={(e) => setForm({ ...form, hostname: e.target.value })} className="w-full rounded border border-hairline px-3 py-2 font-code" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Port</span>
                <input type="number" value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} className="w-full rounded border border-hairline px-3 py-2 font-code" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Username</span>
                <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full rounded border border-hairline px-3 py-2 font-code" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold">Login URL</span>
                <input value={form.loginUrl} onChange={(e) => setForm({ ...form, loginUrl: e.target.value })} className="w-full rounded border border-hairline px-3 py-2" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">Secret / Password / Token *</span>
                <input required type="password" value={form.secret} onChange={(e) => setForm({ ...form, secret: e.target.value })} className="w-full rounded border border-hairline px-3 py-2 font-code" />
              </label>
              <label className="flex items-center gap-2 sm:col-span-2">
                <input type="checkbox" checked={form.visibleToClient} onChange={(e) => setForm({ ...form, visibleToClient: e.target.checked })} />
                Allow assigned client to view according to their visibility controls
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-hairline">
              <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary text-xs py-2 px-4">Cancel</button>
              <button type="submit" className="btn-primary text-xs py-2 px-4">Encrypt & Save</button>
            </div>
          </form>
        </div>
      )}

      {rotateTarget && (
        <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4">
          <form onSubmit={submitRotate} className="bg-white rounded-xl border border-hairline w-full max-w-md p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Rotate Secret: {rotateTarget.label}</h2>
            <input required type="password" value={newSecret} onChange={(e) => setNewSecret(e.target.value)} placeholder="New secret value" className="w-full rounded border border-hairline px-3 py-2 text-xs font-code" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRotateTarget(null)} className="btn-secondary text-xs py-2 px-4">Cancel</button>
              <button type="submit" className="btn-primary text-xs py-2 px-4">Rotate Secret</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
