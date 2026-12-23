import { z } from 'zod';
import { repos, DEFAULT_ORG_ID, genId } from '../mongo/repositories';
import { ApiError, notFound, parse } from './admin-route';
import { encryptVaultSecret } from './crypto';
import * as sh from './deploy-scripts';
import { reservePort } from './port-manager';
import { assertSafeDomain } from './ssh-engine';
import type { NxApplication } from './types';

const optionalId = z.string().max(80).optional().transform((v) => v || undefined);
const text = (max: number) => z.string().trim().max(max);

const settings = {
  name: text(120).min(1),
  clientId: optionalId,
  repositoryId: optionalId,
  framework: z.enum([
    'react-vite', 'vue-vite', 'nextjs', 'nextjs-static', 'nestjs', 'express', 'nodejs', 'angular',
    'static', 'laravel', 'php', 'python', 'docker', 'docker-compose', 'custom',
  ]),
  deploymentMode: z.enum(['static', 'runtime', 'container', 'custom']),
  rootDirectory: text(200),
  branch: text(200).min(1),
  nodeVersion: z.string().trim().regex(/^\d{1,2}(\.\d+){0,2}$/, 'must look like 22 or 22.11.0'),
  packageManager: z.enum(['npm', 'pnpm', 'yarn', 'none']),
  installCommand: text(1000),
  buildCommand: text(1000),
  startCommand: text(1000),
  migrateCommand: text(1000),
  outputDirectory: text(200),
  port: z.coerce.number().int().min(1024, 'must be 1024 or higher').max(65535).optional(),
  webServer: z.enum(['apache', 'nginx', 'none']),
  domain: text(253),
  websitePath: text(200),
  healthCheckPath: text(200),
  pm2Name: text(100),
  memoryLimitMb: z.coerce.number().int().min(64).max(262144).optional(),
  autoDeployEnabled: z.boolean(),
};

const createSchema = z.object({
  ...settings,
  projectId: z.string().min(1),
  environmentId: optionalId,
  serverId: optionalId,
  framework: settings.framework.default('react-vite'),
  deploymentMode: settings.deploymentMode.default('static'),
  rootDirectory: settings.rootDirectory.default('.'),
  branch: settings.branch.default('main'),
  nodeVersion: settings.nodeVersion.default('22'),
  packageManager: settings.packageManager.default('npm'),
  installCommand: settings.installCommand.default('npm ci || npm install'),
  buildCommand: settings.buildCommand.default('npm run build'),
  startCommand: settings.startCommand.default(''),
  migrateCommand: settings.migrateCommand.default(''),
  outputDirectory: settings.outputDirectory.default(''),
  webServer: settings.webServer.default('apache'),
  domain: settings.domain.default(''),
  websitePath: settings.websitePath.default(''),
  healthCheckPath: settings.healthCheckPath.default(''),
  pm2Name: settings.pm2Name.default(''),
  autoDeployEnabled: settings.autoDeployEnabled.default(false),
});
const updateSchema = z.object({ ...settings, serverId: optionalId, environmentId: optionalId }).partial();

async function assertReferences(p: Partial<NxApplication>): Promise<void> {
  if (p.serverId && !(await repos.servers.getById(p.serverId))) throw notFound('Server');
  if (p.repositoryId && !(await repos.repositories.getById(p.repositoryId))) throw notFound('Repository');
  if (p.environmentId) {
    const env = await repos.environments.getById(p.environmentId);
    if (!env || env.projectId !== p.projectId) throw new ApiError('The environment belongs to another project');
  }
}

async function assertDomainFree(domain: string, appId?: string): Promise<void> {
  const taken = await repos.applications.findOne({ domain, ...(appId ? { id: { $ne: appId } } : {}) });
  if (taken) throw new ApiError(`${domain} is already used by ${taken.name}`, 409);
}

/** Runs the same checks a deployment would, so mistakes show up when saving. */
function assertDeployable(app: NxApplication): void {
  sh.appKind(app);
  sh.appBaseDir(app);
  sh.appSubdir(app);
  if (app.deploymentMode === 'static') sh.publicSubdir(app, 'static');
}

export async function uniqueAppSlug(name: string): Promise<string> {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'app';
  let slug = base;
  for (let n = 2; await repos.applications.findOne({ slug }); n++) slug = `${base}-${n}`;
  return slug;
}

export async function createApplication(input: unknown): Promise<NxApplication> {
  const d = parse(createSchema, input);
  const project = await repos.projects.getById(d.projectId);
  if (!project) throw notFound('Project');
  const environmentId =
    d.environmentId || (await repos.environments.findOne({ projectId: d.projectId, slug: 'production' }))?.id;
  if (!environmentId) throw new ApiError('Choose an environment');
  const domain = d.domain ? assertSafeDomain(d.domain) : undefined;
  if (domain) await assertDomainFree(domain);

  const now = new Date().toISOString();
  const app: NxApplication = {
    ...d,
    id: genId('app'),
    orgId: DEFAULT_ORG_ID,
    environmentId,
    clientId: d.clientId || project.clientId,
    slug: await uniqueAppSlug(`${project.slug.replace(/-[a-z0-9]{3}$/, '')}-${d.name}`),
    migrateCommand: d.migrateCommand || undefined,
    healthCheckPath: d.healthCheckPath || undefined,
    pm2Name: undefined,
    pm2Instances: 1,
    pm2ExecMode: 'fork',
    bindHost: '127.0.0.1',
    domain,
    websitePath: d.websitePath || (domain ? `/var/www/${domain}` : undefined),
    status: d.serverId ? 'stopped' : 'unassigned',
    createdAt: now,
    updatedAt: now,
  };
  await assertReferences(app);
  assertDeployable(app);
  if (!sh.usesPort(sh.appKind(app))) app.port = undefined;
  else if (app.serverId) {
    app.port = await reservePort({ serverId: app.serverId, applicationId: app.id, label: app.name, port: app.port });
  }
  try {
    return await repos.applications.insert(app);
  } catch (err) {
    await repos.portReservations.deleteMany({ applicationId: app.id });
    throw err;
  }
}

export async function updateApplication(id: string, input: unknown): Promise<NxApplication> {
  const app = await repos.applications.getById(id);
  if (!app) throw notFound('Application');
  if (app.status === 'deploying') throw new ApiError('Wait until the running deployment finishes', 409);
  const changes = parse(updateSchema, input) as Partial<NxApplication>;
  // Zod adds a key for every field it knows. Only fields the caller sent may change.
  for (const key of Object.keys(changes)) if (!(key in (input as object))) delete (changes as any)[key];
  for (const key of ['migrateCommand', 'healthCheckPath', 'websitePath', 'pm2Name', 'domain'] as const) {
    if (changes[key] === '') changes[key] = undefined;
  }
  if (changes.domain) {
    changes.domain = assertSafeDomain(changes.domain);
    await assertDomainFree(changes.domain, app.id);
    if (!app.websitePath && !('websitePath' in changes)) changes.websitePath = `/var/www/${changes.domain}`;
  }
  const next: NxApplication = { ...app, ...changes };
  if (app.currentReleaseId) {
    if (next.serverId !== app.serverId) throw new ApiError('This app is live on its server. Create a new app to move it.', 409);
    if (sh.appBaseDir(next) !== sh.appBaseDir(app)) throw new ApiError('The website path cannot change after the first deployment', 409);
  }
  await assertReferences({ ...changes, projectId: app.projectId });
  if (!app.imported || changes.startCommand) assertDeployable(next);

  const needsPort = Boolean(next.serverId) && (next.deploymentMode !== 'static' || Boolean(next.port));
  if (next.serverId !== app.serverId || next.port !== app.port) {
    if (needsPort && !(app.imported && !next.startCommand)) {
      const samePort = next.serverId === app.serverId ? next.port : changes.port;
      changes.port = await reservePort({ serverId: next.serverId!, applicationId: app.id, label: next.name, port: samePort });
    }
    const port = 'port' in changes ? changes.port : next.port;
    for (const r of await repos.portReservations.listAll({ applicationId: app.id })) {
      if (r.port !== port || r.serverId !== next.serverId) await repos.portReservations.deleteById(r.id);
    }
  }
  if (next.serverId !== app.serverId) changes.status = next.serverId ? 'stopped' : 'unassigned';
  return (await repos.applications.updateById(id, { ...changes, updatedAt: new Date().toISOString() })) as NxApplication;
}

export async function setEnvVariable(
  app: NxApplication,
  input: { key?: unknown; value?: unknown; isSecret?: unknown; isBuildTime?: unknown },
  updatedBy: string
) {
  const key = String(input.key || '').trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(key)) {
    throw new ApiError('A variable name may contain letters, digits and underscores, and must not start with a digit');
  }
  const value = String(input.value ?? '');
  if (value.length > 32_000) throw new ApiError('The value is too long');
  const saved = await repos.envVariables.upsert(
    { applicationId: app.id, environmentId: app.environmentId, key },
    {
      id: genId('evar'),
      orgId: DEFAULT_ORG_ID,
      applicationId: app.id,
      environmentId: app.environmentId,
      key,
      valueEnc: encryptVaultSecret(value),
      isSecret: input.isSecret !== false,
      isBuildTime: Boolean(input.isBuildTime),
      version: 1,
      updatedAt: new Date().toISOString(),
      updatedBy,
    }
  );
  return { ...saved, valueEnc: undefined };
}

/** Reads KEY=value lines as found in .env files. */
export function parseDotenv(input: string): Record<string, string> {
  const out: Record<string, string> = {};
  const line = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*("(?:\\[\s\S]|[^"\\])*"|'[^']*'|[^\r\n]*)/gm;
  for (const m of Array.from(input.matchAll(line))) {
    const raw = m[2].trim();
    if (raw.startsWith('"') && raw.endsWith('"') && raw.length > 1) {
      out[m[1]] = raw.slice(1, -1).replace(/\\n/g, '\n').replace(/\\(["\\$])/g, '$1');
    } else if (raw.startsWith("'") && raw.endsWith("'") && raw.length > 1) out[m[1]] = raw.slice(1, -1);
    else out[m[1]] = raw.replace(/\s+#.*$/, '');
  }
  return out;
}
