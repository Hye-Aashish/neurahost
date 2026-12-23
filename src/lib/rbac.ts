import { repos, DEFAULT_ORG_ID } from './mongo/repositories';

/**
 * Staff permissions are "<area>:<level>". `write` implies `read`; `<area>:*` and `*` grant all.
 * Admin accounts without a staff role keep full access.
 */
export const BUILTIN_ROLES = [
  { slug: 'super_admin', name: 'Super Admin', permissions: ['*'] },
  {
    slug: 'administrator',
    name: 'Administrator',
    permissions: [
      'servers:*',
      'projects:*',
      'apps:*',
      'deployments:*',
      'git:*',
      'cloudflare:*',
      'databases:*',
      'vault:*',
      'monitoring:*',
      'clients:*',
      'billing:*',
      'services:*',
      'tickets:*',
      'plans:*',
      'settings:*',
      'audit:read',
    ],
  },
  {
    slug: 'developer',
    name: 'Developer',
    permissions: ['projects:read', 'apps:read', 'apps:deploy', 'git:read', 'deployments:read', 'databases:read', 'monitoring:read'],
  },
  {
    slug: 'support_staff',
    name: 'Support Staff',
    permissions: ['clients:read', 'services:read', 'tickets:*', 'apps:read', 'monitoring:read'],
  },
  { slug: 'client', name: 'Client', permissions: ['portal:self'] },
];

export const PERMISSION_AREAS = [
  'servers',
  'projects',
  'apps',
  'deployments',
  'git',
  'cloudflare',
  'databases',
  'vault',
  'monitoring',
  'clients',
  'billing',
  'services',
  'tickets',
  'plans',
  'settings',
  'audit',
  'rbac',
];

const PERMISSION_RE = new RegExp(`^(\\*|(${PERMISSION_AREAS.join('|')}):(\\*|read|write)|apps:deploy)$`);

export function isValidPermission(p: unknown): p is string {
  return typeof p === 'string' && PERMISSION_RE.test(p);
}

// Longest prefix wins.
const AREA_BY_PATH: Array<[string, string]> = [
  ['/api/nexdeploy/servers', 'servers'],
  ['/api/nexdeploy/projects', 'projects'],
  ['/api/nexdeploy/apps', 'apps'],
  ['/api/nexdeploy/deployments', 'deployments'],
  ['/api/nexdeploy/git', 'git'],
  ['/api/nexdeploy/cloudflare', 'cloudflare'],
  ['/api/nexdeploy/databases', 'databases'],
  ['/api/nexdeploy/vault', 'vault'],
  ['/api/nexdeploy/permissions', 'rbac'],
  ['/api/nexdeploy/branding', 'settings'],
  ['/api/nexdeploy/ops', 'servers'],
  ['/api/impersonate', 'clients'],
  ['/api/users', 'clients'],
  ['/api/crm', 'clients'],
  ['/api/orders', 'billing'],
  ['/api/payments', 'billing'],
  ['/api/coupons', 'billing'],
  ['/api/reseller', 'billing'],
  ['/api/plans', 'plans'],
  ['/api/categories', 'plans'],
  ['/api/tickets', 'tickets'],
  ['/api/services', 'services'],
  ['/api/domains', 'services'],
  ['/api/backups', 'services'],
  ['/api/migrations', 'services'],
  ['/api/admin/logs', 'audit'],
];

/** The permission an API call needs, or null when any signed-in staff member may make it. */
export function requiredPermissionFor(method: string, url: URL): string | null {
  const path = url.pathname;
  const match = AREA_BY_PATH.filter(([p]) => path === p || path.startsWith(`${p}/`)).sort(
    (a, b) => b[0].length - a[0].length
  )[0];
  if (!match) return null;
  const isRead = method === 'GET' || method === 'HEAD';
  if (path === '/api/nexdeploy/ops' && isRead) {
    const moduleName = url.searchParams.get('module') || 'summary';
    if (moduleName === 'summary') return null;
    if (moduleName === 'monitoring') return 'monitoring:read';
    // Files and backups hold secrets, so downloading them needs more than read access.
    if (moduleName.startsWith('download_')) return 'servers:write';
  }
  if (path === '/api/nexdeploy/branding' && isRead) return null;
  // Reading one service's root password is a privileged operation even though it is a GET.
  if (path.endsWith('/credentials')) return 'services:write';
  if (path === '/api/nexdeploy/deployments' && !isRead) return 'apps:deploy';
  return `${match[1]}:${isRead ? 'read' : 'write'}`;
}

export function hasPermission(granted: string[], needed: string): boolean {
  if (granted.includes('*') || granted.includes(needed)) return true;
  const [area, level] = needed.split(':');
  if (granted.includes(`${area}:*`)) return true;
  if (needed === 'apps:deploy') return granted.includes('deployments:*') || granted.includes('deployments:write');
  return level === 'read' && granted.includes(`${area}:write`);
}

export async function resolveRolePermissions(slug: string): Promise<string[]> {
  const custom = await repos.roles.findOne({ orgId: DEFAULT_ORG_ID, slug });
  if (custom) return custom.permissions;
  // An unknown or deleted role grants nothing.
  return BUILTIN_ROLES.find((r) => r.slug === slug)?.permissions || [];
}
