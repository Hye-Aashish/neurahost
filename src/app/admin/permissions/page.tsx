'use client';

import { useCallback, useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import {
  api, Badge, Check, dangerBtn, Field, inputClass, PageHead, smallBtn, smallPrimary, Table, Td, useActions, when,
} from '@/components/portal-ui';
import type { ClientActionPermissions, ClientVisibilityControls } from '@/lib/nexdeploy/types';

const API = '/api/nexdeploy/permissions';

const VISIBILITY: Record<keyof ClientVisibilityControls, string> = {
  showServerIp: 'Server IP', showServerHostname: 'Server host name', showOperatingSystem: 'Operating system', showSshHostname: 'SSH host name',
  showSshPort: 'SSH port', showAppUsername: 'App user names', showAppPassword: 'App passwords', showDbHostname: 'Database host',
  showDbUsername: 'Database user', showDbPassword: 'Database password', showGitRepository: 'Git repository', showEnvVariables: 'Values of plain variables',
  showResourceUsage: 'Memory and disk use', showHostingPrice: 'Hosting price', showSubscriptionExpiry: 'Expiry dates', showDeploymentLogs: 'Deployed version',
};
const ACTIONS: Record<keyof ClientActionPermissions, string> = {
  canStartApp: 'Start apps', canStopApp: 'Stop apps', canRestartApp: 'Restart apps', canRedeployApp: 'Redeploy apps', canViewAppLogs: 'Read app logs',
  canManageDomains: 'Change app domains', canManageDns: 'Edit DNS records', canManageDatabases: 'Browse databases', canExecuteDbQueries: 'Run read-only queries',
  canManageEnvVars: 'Edit variables', canAccessFileManager: 'Manage files', canDownloadBackups: 'Download backups', canRestoreBackups: 'Restore backups',
  canViewBilling: 'View billing', canCreateSupportTickets: 'Create tickets',
};
const SERVICE_TYPES = ['shared_app', 'managed_app', 'managed_workspace', 'business', 'dedicated_vps', 'custom'];
const TABS = { clients: 'Client permissions', roles: 'Staff roles', sessions: 'Sessions', logins: 'Logins', audit: 'Audit log' };

type Flags = Record<string, boolean>;
interface PermissionData {
  roles: any[];
  permissionAreas: string[];
  clientPermissions: any[];
  sessions: any[];
  loginHistory: any[];
  clients: any[];
  staff: any[];
  auditLogs: any[];
  defaultVisibility: Flags;
  defaultActions: Flags;
}

function ClientMatrix({ data, reload }: { data: PermissionData; reload: () => Promise<void> }) {
  const { run, busy, toastNode, notify } = useActions();
  const [clientId, setClientId] = useState(data.clients[0]?.id || '');
  const saved = data.clientPermissions.find((p) => p.clientId === clientId);
  const initial = useCallback(() => ({
    serviceType: saved?.serviceType || 'shared_app',
    visibility: { ...data.defaultVisibility, ...saved?.visibility } as Flags,
    actions: { ...data.defaultActions, ...saved?.actions } as Flags,
    allowedFileRoot: saved?.allowedFileRoot || '',
    allowedServerIds: (saved?.allowedServerIds || []) as string[],
  }), [saved, data.defaultVisibility, data.defaultActions]);
  const [form, setForm] = useState(initial);
  const [servers, setServers] = useState<any[]>([]);
  useEffect(() => setForm(initial()), [initial]);
  useEffect(() => {
    api('/api/nexdeploy/servers').then((d) => setServers(d.servers), () => {});
  }, []);

  if (data.clients.length === 0) return <p className="p-8 bg-white rounded-xl border border-hairline text-xs text-ink-muted">There are no client accounts yet.</p>;
  const group = (title: string, key: 'visibility' | 'actions', labels: Record<string, string>) => (
    <fieldset>
      <legend className="text-xs font-bold mb-3">{title}</legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {Object.entries(labels).map(([k, label]) => (
          <div key={k} className="p-2 rounded border border-hairline">
            <Check label={label} checked={Boolean(form[key][k])} onChange={(v) => setForm({ ...form, [key]: { ...form[key], [k]: v } })} />
          </div>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className="bg-white rounded-xl border border-hairline p-5 space-y-5">
      {toastNode}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Field label="Client">
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={inputClass}>
            {data.clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
          </select>
        </Field>
        <Field label="Service type">
          <select value={form.serviceType} onChange={(e) => setForm({ ...form, serviceType: e.target.value })} className={inputClass}>
            {SERVICE_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
          </select>
        </Field>
        <Field label="Folder for the file manager" hint="The client cannot leave this folder.">
          <input value={form.allowedFileRoot} onChange={(e) => setForm({ ...form, allowedFileRoot: e.target.value })} placeholder="/var/www/client-site" className={inputClass} />
        </Field>
        <Field label="Server of that folder" hint="Automatic: the server of the client's app.">
          <select value={form.allowedServerIds[0] || ''} onChange={(e) => setForm({ ...form, allowedServerIds: e.target.value ? [e.target.value] : [] })} className={inputClass}>
            <option value="">Automatic</option>
            {servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {group('What the client sees', 'visibility', VISIBILITY)}
        {group('What the client may do', 'actions', ACTIONS)}
      </div>
      <p className="text-xs text-ink-muted">The client only ever sees apps, databases and credentials that are assigned to them.</p>
      <div className="flex justify-end gap-2">
        <button type="button" className={smallBtn} onClick={async () => {
          if (!confirm('Open the portal as this client? Everything you do there is recorded.')) return;
          try {
            window.location.href = (await api('/api/impersonate', { clientId })).redirect;
          } catch (err: any) {
            notify(err.message, true);
          }
        }}>Open portal as client</button>
        <button type="button" disabled={busy === 'save'} className={smallPrimary} onClick={() => run('save', async () => {
          await api(API, { action: 'save_client_permission', clientId, ...form });
          await reload();
          return 'Saved.';
        })}>Save</button>
      </div>
    </div>
  );
}

export default function AdminPermissionsPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [tab, setTab] = useState<keyof typeof TABS>('clients');
  const [data, setData] = useState<PermissionData | null>(null);
  const [role, setRole] = useState({ name: '', description: '', permissions: [] as string[] });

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
  const act = (key: string, body: Record<string, unknown>, message: string) => run(key, async () => {
    await api(API, body);
    await load();
    return message;
  });
  const level = (area: string) => role.permissions.find((p) => p.startsWith(`${area}:`) && p !== 'apps:deploy')?.split(':')[1] || '';
  const setLevel = (area: string, value: string) => {
    const rest = role.permissions.filter((p) => !p.startsWith(`${area}:`) || p === 'apps:deploy');
    setRole({ ...role, permissions: value ? [...rest, `${area}:${value}`] : rest });
  };

  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={Shield} title="Roles & Permissions" description="What clients see and do in their portal, what staff may do here, and who is signed in." onRefresh={load} />
      <div role="tablist" className="flex flex-wrap gap-2">
        {Object.entries(TABS).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id as any)} className={`px-3 py-2 rounded-md text-xs font-semibold border ${tab === id ? 'bg-crimson text-white border-crimson' : 'bg-white text-ink-muted border-hairline'}`}>{label}</button>
        ))}
      </div>

      {data && tab === 'clients' && <ClientMatrix data={data} reload={load} />}

      {data && tab === 'roles' && (
        <div className="space-y-5">
          <Table head={['Role', 'Permissions', 'Staff', '']} empty="No roles.">
            {data.roles.filter((r) => r.slug !== 'client').map((r) => (
              <tr key={r.id}>
                <Td className="font-semibold">{r.name}{r.description && <div className="font-normal text-ink-muted">{r.description}</div>}</Td>
                <Td className="font-code">{r.permissions.join(', ')}</Td>
                <Td>{data.staff.filter((u) => (u.roleSlug || 'super_admin') === r.slug).map((u) => u.name).join(', ') || '—'}</Td>
                <Td className="text-right">{!r.isSystem && <button type="button" className={dangerBtn} onClick={() => confirm(`Delete the role "${r.name}"?`) && act(r.id, { action: 'delete_role', id: r.id }, 'Deleted.')}>Delete</button>}</Td>
              </tr>
            ))}
          </Table>
          <p className="text-xs text-ink-muted">Assign a role to a staff account under Engineers & Users.</p>
          <form className="bg-white rounded-xl border border-hairline p-5 space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            if (await act('role', { action: 'create_role', ...role }, 'Role created.')) setRole({ name: '', description: '', permissions: [] });
          }}>
            <h2 className="font-display font-bold text-sm">New role</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Name *"><input required value={role.name} onChange={(e) => setRole({ ...role, name: e.target.value })} className={inputClass} /></Field>
              <Field label="Description"><input value={role.description} onChange={(e) => setRole({ ...role, description: e.target.value })} className={inputClass} /></Field>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {data.permissionAreas.map((area) => (
                <Field key={area} label={area}>
                  <select value={level(area)} onChange={(e) => setLevel(area, e.target.value)} className={inputClass}>
                    <option value="">No access</option>
                    <option value="read">Read</option>
                    <option value="write">Read and change</option>
                  </select>
                </Field>
              ))}
            </div>
            <Check label="May start deployments" checked={role.permissions.includes('apps:deploy')} onChange={(v) => setRole({ ...role, permissions: v ? [...role.permissions, 'apps:deploy'] : role.permissions.filter((p) => p !== 'apps:deploy') })} />
            <button type="submit" disabled={busy === 'role' || role.permissions.length === 0} className={smallPrimary}>Create role</button>
          </form>
        </div>
      )}

      {data && tab === 'sessions' && (
        <Table head={['User', 'Address', 'Browser', 'Last active', '']} empty="Nobody is signed in.">
          {data.sessions.map((s) => (
            <tr key={s.id}>
              <Td><strong>{s.userName || 'Deleted user'}</strong><div className="text-ink-muted">{s.email}{s.impersonatedBy ? ' · opened by an admin' : ''}</div></Td>
              <Td className="font-code">{s.ip}</Td>
              <Td className="max-w-xs truncate text-ink-muted" title={s.userAgent}>{s.userAgent}</Td>
              <Td className="whitespace-nowrap">{when(s.lastActiveAt)}</Td>
              <Td className="text-right"><button type="button" disabled={busy === s.id} className={dangerBtn} onClick={() => act(s.id, { action: 'revoke_session', jti: s.jti, userName: s.userName }, 'Signed out.')}>Sign out</button></Td>
            </tr>
          ))}
        </Table>
      )}
      {data && tab === 'logins' && (
        <Table head={['Time', 'Email', 'Result', 'Address']} empty="No logins recorded.">
          {data.loginHistory.map((l) => (
            <tr key={l.id}>
              <Td className="whitespace-nowrap">{when(l.createdAt)}</Td>
              <Td>{l.email}</Td>
              <Td><Badge value={l.success ? 'success' : 'failed'} /> <span className="text-ink-muted">{l.reason}{l.twoFactorUsed ? ' · two-factor' : ''}</span></Td>
              <Td className="font-code">{l.ip}</Td>
            </tr>
          ))}
        </Table>
      )}
      {data && tab === 'audit' && (
        <Table head={['Time', 'Who', 'Action', 'Detail']} empty="Nothing recorded yet.">
          {data.auditLogs.map((a) => (
            <tr key={a.id}>
              <Td className="whitespace-nowrap">{when(a.createdAt)}</Td>
              <Td>{a.actorName}</Td>
              <Td className="font-code text-crimson">{a.action}</Td>
              <Td className="text-ink-muted break-words">{a.detail}</Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
