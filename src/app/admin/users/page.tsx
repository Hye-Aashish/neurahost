'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Shield } from 'lucide-react';
import type { User } from '@/lib/db';
import { generatePassword } from '@/lib/generate-password';
import { api, Badge, Check, Field, inputClass, Modal, PageHead, smallBtn, smallPrimary, Table, Td, useActions, when } from '@/components/portal-ui';

type Row = User & { roleSlug?: string; twoFactorEnabled: boolean };
type Role = { slug: string; name: string };

const EMPTY = { name: '', email: '', company: '', gstin: '', phone: '', role: 'client', roleSlug: '', password: '' };

export default function AdminUsersPage() {
  const { notify, run, busy, toastNode } = useActions();
  const [users, setUsers] = useState<Row[] | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const [editing, setEditing] = useState<{ user: Row; roleSlug: string; newPassword: string; resetTwoFactor: boolean } | null>(null);

  const load = useCallback(async () => {
    try {
      setUsers((await api('/api/users')).users);
    } catch (err: any) {
      notify(err.message, true);
    }
  }, [notify]);

  useEffect(() => {
    load();
    // Only staff who may manage roles can read them. Everybody else sees full access or client.
    api('/api/nexdeploy/permissions').then(
      (d) => setRoles(d.roles.filter((r: Role) => r.slug !== 'client' && r.slug !== 'super_admin')),
      () => {}
    );
  }, [load]);

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => f && { ...f, [key]: e.target.value });

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run('create', async () => {
      await api('/api/users', { ...form, roleSlug: (form?.role === 'admin' && form.roleSlug) || undefined });
      await load();
      return 'Account created. Give the password to its owner over a safe channel.';
    });
    if (ok) setForm(null);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const { user, roleSlug, newPassword, resetTwoFactor } = editing;
    const ok = await run('save', async () => {
      await api(
        '/api/users',
        {
          id: user.id,
          ...(user.role === 'admin' && roleSlug !== (user.roleSlug || '') ? { roleSlug } : {}),
          ...(newPassword ? { newPassword } : {}),
          ...(resetTwoFactor ? { resetTwoFactor } : {}),
        },
        'PATCH'
      );
      await load();
      return 'Account updated. Its other sessions were signed out.';
    });
    if (ok) setEditing(null);
  };

  const roleOptions = (
    <>
      <option value="">Full access</option>
      {roles.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
    </>
  );
  const q = search.trim().toLowerCase();
  const shown = (users || []).filter((u) => [u.name, u.email, u.company, u.gstin].some((v) => v?.toLowerCase().includes(q)));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHead title="Customers & staff" icon={Shield} description="Accounts, staff roles, passwords and two-step sign-in." onRefresh={load}>
        <button type="button" onClick={() => setForm({ ...EMPTY, password: generatePassword(16) })} className={smallPrimary}>
          <Plus className="w-3.5 h-3.5" /> Add user
        </button>
      </PageHead>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search users"
        placeholder="Search by name, email, company or GSTIN"
        className={`${inputClass} max-w-md`}
      />

      <Table
        head={['User', 'Access', 'Two-step sign-in', 'Company', 'GSTIN', 'Phone', 'Since', '']}
        empty={users ? 'No users match.' : 'Loading...'}
      >
        {shown.map((u) => (
          <tr key={u.id}>
            <Td>
              <div className="font-semibold text-ink">{u.name}</div>
              <div className="text-ink-muted">{u.email}</div>
            </Td>
            <Td>
              <Badge value={u.role === 'admin' ? u.roleSlug || 'full access' : 'client'} />
            </Td>
            <Td>{u.twoFactorEnabled ? <Badge value="on" /> : 'Off'}</Td>
            <Td>{u.company || '—'}</Td>
            <Td>{u.gstin || '—'}</Td>
            <Td>{u.phone || '—'}</Td>
            <Td className="whitespace-nowrap">{when(u.createdAt)}</Td>
            <Td>
              <button
                type="button"
                className={smallBtn}
                onClick={() => setEditing({ user: u, roleSlug: u.roleSlug || '', newPassword: '', resetTwoFactor: false })}
              >
                Manage
              </button>
            </Td>
          </tr>
        ))}
      </Table>

      {form && (
        <Modal title="Add user" onClose={() => setForm(null)}>
          <form onSubmit={create} className="grid sm:grid-cols-2 gap-4">
            <Field label="Full name *"><input required maxLength={120} value={form.name} onChange={set('name')} className={inputClass} /></Field>
            <Field label="Email *"><input required type="email" value={form.email} onChange={set('email')} className={inputClass} /></Field>
            <Field label="Company"><input value={form.company} onChange={set('company')} className={inputClass} /></Field>
            <Field label="GSTIN"><input value={form.gstin} maxLength={15} onChange={set('gstin')} className={inputClass} /></Field>
            <Field label="Phone"><input type="tel" value={form.phone} onChange={set('phone')} className={inputClass} /></Field>
            <Field label="Initial password *" hint="At least 8 characters. It is not shown again.">
              <input required minLength={8} value={form.password} onChange={set('password')} autoComplete="off" className={inputClass} />
            </Field>
            <Field label="Account type">
              <select value={form.role} onChange={set('role')} className={inputClass}>
                <option value="client">Customer</option>
                <option value="admin">Staff</option>
              </select>
            </Field>
            {form.role === 'admin' && (
              <Field label="Staff role">
                <select value={form.roleSlug} onChange={set('roleSlug')} className={inputClass}>{roleOptions}</select>
              </Field>
            )}
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button type="button" onClick={() => setForm(null)} className={smallBtn}>Cancel</button>
              <button type="submit" disabled={busy === 'create'} className={smallPrimary}>Create account</button>
            </div>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={editing.user.email} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="space-y-4">
            {editing.user.role === 'admin' && (
              <Field label="Staff role">
                <select value={editing.roleSlug} onChange={(e) => setEditing({ ...editing, roleSlug: e.target.value })} className={inputClass}>
                  {roleOptions}
                </select>
              </Field>
            )}
            <Field label="New password" hint="Leave empty to keep the current password.">
              <input
                minLength={8}
                value={editing.newPassword}
                autoComplete="off"
                onChange={(e) => setEditing({ ...editing, newPassword: e.target.value })}
                className={inputClass}
              />
            </Field>
            {editing.user.twoFactorEnabled && (
              <Check
                label="Turn off two-step sign-in (when the owner lost their phone)"
                checked={editing.resetTwoFactor}
                onChange={(v) => setEditing({ ...editing, resetTwoFactor: v })}
              />
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={smallBtn}>Cancel</button>
              <button type="submit" disabled={busy === 'save'} className={smallPrimary}>Save</button>
            </div>
          </form>
        </Modal>
      )}
      {toastNode}
    </div>
  );
}
