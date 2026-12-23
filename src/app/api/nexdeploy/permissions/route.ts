import path from 'path';
import { db } from '@/lib/db';
import { revokeSessionByJti } from '@/lib/auth';
import {
  repos,
  DEFAULT_ORG_ID,
  genId,
  DEFAULT_VISIBILITY,
  DEFAULT_CLIENT_ACTIONS,
} from '@/lib/mongo/repositories';
import { adminRoute, ApiError, notFound } from '@/lib/nexdeploy/admin-route';
import type { NxClientPermission } from '@/lib/nexdeploy/types';
import { BUILTIN_ROLES, isValidPermission, PERMISSION_AREAS } from '@/lib/rbac';

const org = { orgId: DEFAULT_ORG_ID };
const SERVICE_TYPES = ['dedicated_vps', 'managed_app', 'managed_workspace', 'shared_app', 'business', 'custom'];

/** Keeps only known flags, so a mistyped key cannot look as if it had been saved. */
function pickFlags<T extends Record<string, boolean>>(defaults: T, input: any): T {
  return Object.fromEntries(
    Object.entries(defaults).map(([k, v]) => [k, typeof input?.[k] === 'boolean' ? input[k] : v])
  ) as T;
}

export const GET = adminRoute('rbac', async () => {
  const [customRoles, clientPermissions, sessions, loginHistory, users, auditLogs] = await Promise.all([
    repos.roles.listAll(org),
    repos.clientPermissions.listAll(org),
    repos.sessions.list({ revoked: false, expiresAt: { $gt: new Date().toISOString() } }, { limit: 100, sort: { lastActiveAt: -1 } }),
    repos.loginHistory.list({}, { limit: 100, sort: { createdAt: -1 } }),
    db.getUsers(),
    repos.auditLogs.list(org, { limit: 100, sort: { createdAt: -1 } }),
  ]);
  const byId = new Map(users.map((u) => [u.id, u]));
  const person = (u: any) => ({ id: u.id, name: u.name, email: u.email, role: u.role, roleSlug: u.roleSlug });
  const taken = new Set(customRoles.map((r) => r.slug));
  return {
    roles: [
      ...BUILTIN_ROLES.filter((r) => !taken.has(r.slug)).map((r) => ({ ...r, id: `role_${r.slug}`, isSystem: true })),
      ...customRoles,
    ],
    permissionAreas: PERMISSION_AREAS,
    clientPermissions,
    defaultVisibility: DEFAULT_VISIBILITY,
    defaultActions: DEFAULT_CLIENT_ACTIONS,
    sessions: sessions.map((s) => ({ ...s, userName: byId.get(s.userId)?.name, email: byId.get(s.userId)?.email })),
    loginHistory,
    clients: users.filter((u) => u.role === 'client').map(person),
    staff: users.filter((u) => u.role === 'admin').map(person),
    auditLogs,
  };
});

export const POST = adminRoute('rbac', async ({ body, session, audit }) => {
  switch (body.action || 'save_client_permission') {
    case 'save_client_permission': {
      const client = (await db.getUsers()).find((u) => u.id === body.clientId && u.role === 'client');
      if (!client) throw notFound('Client');
      const existing = await repos.clientPermissions.findOne({ clientId: client.id });
      const ids = (key: 'allowedProjectIds' | 'allowedAppIds' | 'allowedServerIds' | 'allowedDbIds') =>
        Array.isArray(body[key]) ? body[key].map(String).slice(0, 500) : existing?.[key] || [];
      const root = String(body.allowedFileRoot || '').trim();
      if (root && (!/^\/(var\/www|home|srv|opt)\/[^\0]+$/.test(root) || path.posix.normalize(root) !== root || root.endsWith('/'))) {
        throw new ApiError('The file root must be a folder below /var/www, /home, /srv or /opt, without a trailing slash');
      }
      const permission = await repos.clientPermissions.upsert(
        { clientId: client.id },
        {
          id: genId('cperm'),
          ...org,
          clientId: client.id,
          serviceType: (SERVICE_TYPES.includes(body.serviceType) ? body.serviceType : 'shared_app') as NxClientPermission['serviceType'],
          visibility: pickFlags(DEFAULT_VISIBILITY, body.visibility),
          actions: pickFlags(DEFAULT_CLIENT_ACTIONS, body.actions),
          allowedProjectIds: ids('allowedProjectIds'),
          allowedAppIds: ids('allowedAppIds'),
          allowedServerIds: ids('allowedServerIds'),
          allowedDbIds: ids('allowedDbIds'),
          allowedFileRoot: root || undefined,
          updatedAt: new Date().toISOString(),
          updatedBy: session.name,
        }
      );
      await audit('rbac.client_permission_updated', `Changed the portal permissions of ${client.name}`, client.id);
      return { permission };
    }
    case 'create_role': {
      const name = String(body.name || '').trim().slice(0, 60);
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      if (!slug) throw new ApiError('Enter a role name');
      if (BUILTIN_ROLES.some((r) => r.slug === slug)) throw new ApiError('This name belongs to a built-in role', 409);
      const permissions: unknown[] = Array.isArray(body.permissions) ? body.permissions : [];
      const invalid = permissions.filter((p) => !isValidPermission(p));
      if (permissions.length === 0) throw new ApiError('Enter at least one permission');
      if (invalid.length > 0) {
        throw new ApiError(`Unknown permission: ${invalid.join(', ')}. Use area:read, area:write or area:*, for example servers:read.`);
      }
      const now = new Date().toISOString();
      try {
        const role = await repos.roles.insert({
          id: genId('role'),
          ...org,
          name,
          slug,
          description: String(body.description || '').slice(0, 300),
          isSystem: false,
          permissions: permissions as string[],
          createdAt: now,
          updatedAt: now,
        });
        await audit('rbac.role_created', `Created role ${name}: ${permissions.join(', ')}`, role.id);
        return { role };
      } catch (err: any) {
        throw err?.code === 11000 ? new ApiError('A role with this name already exists', 409) : err;
      }
    }
    case 'delete_role': {
      const role = await repos.roles.getById(body.id);
      if (!role) throw notFound('Role');
      const holders = (await db.getUsers()).filter((u) => (u as any).roleSlug === role.slug);
      if (holders.length > 0) throw new ApiError(`${holders.map((u) => u.name).join(', ')} still have this role`, 409);
      await repos.roles.deleteById(role.id);
      await audit('rbac.role_deleted', `Deleted role ${role.name}`, role.id);
      return {};
    }
    case 'revoke_session':
      await revokeSessionByJti(String(body.jti || ''));
      await audit('rbac.session_revoked', `Revoked a session of ${body.userName || 'a user'}`);
      return {};
    default:
      throw new ApiError('Unknown action');
  }
});
