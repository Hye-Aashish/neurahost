import { Readable } from 'stream';
import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp, requireSession, SessionUser } from '@/lib/auth';
import { repos, getEffectiveClientPermission, recordAudit } from '@/lib/mongo/repositories';
import { ApiError, errorResponse, notFound } from '@/lib/nexdeploy/admin-route';
import { setEnvVariable, updateApplication } from '@/lib/nexdeploy/app-service';
import * as cloudflare from '@/lib/nexdeploy/cloudflare';
import { decryptVaultSecret } from '@/lib/nexdeploy/crypto';
import { exploreDatabase } from '@/lib/nexdeploy/database-adapters';
import { runLoggedQuery } from '@/lib/nexdeploy/database-queries';
import { queueApplicationDeployment } from '@/lib/nexdeploy/deployment-engine';
import { enqueueJob } from '@/lib/nexdeploy/job-queue';
import * as ops from '@/lib/nexdeploy/server-ops';
import type { ClientActionPermissions, NxApplication, NxClientPermission } from '@/lib/nexdeploy/types';

/** An empty list means "no restriction beyond what belongs to this client". */
const permitted = (list: string[], id: string) => list.length === 0 || list.includes(id);

async function ownApps(session: SessionUser, perm: NxClientPermission) {
  const apps = await repos.applications.listAll({ clientId: session.id });
  return apps.filter((a) => permitted(perm.allowedAppIds, a.id) && permitted(perm.allowedProjectIds, a.projectId));
}
async function ownDatabases(session: SessionUser, perm: NxClientPermission) {
  const all = await repos.dbConnections.listAll({ clientId: session.id });
  return all.filter((d) => permitted(perm.allowedDbIds, d.id));
}
/** Backups of the client's own apps and databases. */
async function ownBackups(session: SessionUser, perm: NxClientPermission) {
  const [apps, dbs] = await Promise.all([ownApps(session, perm), ownDatabases(session, perm)]);
  const ids = [...apps.map((a) => a.id), ...dbs.map((d) => d.id)];
  return ids.length
    ? repos.backups.listAll({ targetId: { $in: ids }, status: { $in: ['completed', 'verified'] } }, { createdAt: -1 })
    : [];
}
/** File access needs a folder set by the admin and one of the client's servers. */
async function fileAccess(session: SessionUser, perm: NxClientPermission) {
  if (!perm.actions.canAccessFileManager || !perm.allowedFileRoot) return null;
  const serverId = (await ownApps(session, perm)).map((a) => a.serverId).find((id) => id && permitted(perm.allowedServerIds, id))
    || perm.allowedServerIds[0];
  return serverId ? { serverId, root: perm.allowedFileRoot } : null;
}

async function overview(session: SessionUser, perm: NxClientPermission) {
  const v = perm.visibility;
  const a = perm.actions;
  const [appsRaw, dbRaw, vaultRaw, subscriptions, zones, files] = await Promise.all([
    ownApps(session, perm),
    a.canManageDatabases || a.canExecuteDbQueries ? ownDatabases(session, perm) : [],
    repos.vaultEntries.listAll({ clientId: session.id, visibleToClient: true }),
    repos.subscriptions.listAll({ clientId: session.id }),
    a.canManageDns ? repos.cloudflareZones.listAll({ clientId: session.id }) : [],
    fileAccess(session, perm),
  ]);
  const servers = new Map(
    (await repos.servers.listAll({ id: { $in: appsRaw.map((x) => x.serverId || '') } })).map((s) => [s.id, s])
  );
  const repositories = v.showGitRepository
    ? new Map((await repos.repositories.listAll({ id: { $in: appsRaw.map((x) => x.repositoryId || '') } })).map((r) => [r.id, r.fullName]))
    : new Map<string, string>();
  const backups = a.canDownloadBackups || a.canRestoreBackups ? await ownBackups(session, perm) : [];

  return {
    permission: { serviceType: perm.serviceType, visibility: v, actions: a },
    applications: appsRaw.map((app) => {
      const server = servers.get(app.serverId || '');
      return {
        id: app.id,
        name: app.name,
        framework: app.framework,
        deploymentMode: app.deploymentMode,
        domain: app.domain,
        status: app.status,
        hasProcess: app.deploymentMode === 'runtime' && !['php', 'laravel'].includes(app.framework) || app.deploymentMode === 'container',
        canRedeploy: Boolean(app.repositoryId && app.serverId),
        branch: v.showGitRepository ? app.branch : undefined,
        repository: repositories.get(app.repositoryId || ''),
        lastDeployedCommitSha: v.showDeploymentLogs ? app.lastDeployedCommitSha : undefined,
        updatedAt: app.updatedAt,
        server: server && {
          ip: v.showServerIp ? server.publicIp : undefined,
          hostname: v.showServerHostname ? server.hostname : undefined,
          os: v.showOperatingSystem ? server.osName : undefined,
          sshHost: v.showSshHostname ? server.hostname || server.publicIp : undefined,
          sshPort: v.showSshPort ? server.sshPort : undefined,
          usage: v.showResourceUsage && server.ramTotalMb
            ? {
                ramUsedMb: server.ramUsedMb,
                ramTotalMb: server.ramTotalMb,
                diskUsedGb: server.diskUsedGb,
                diskTotalGb: server.diskTotalGb,
              }
            : undefined,
        },
      };
    }),
    databases: dbRaw.map((d) => ({
      id: d.id,
      name: d.name,
      engine: d.engine,
      hostingType: d.hostingType,
      status: d.status,
      databaseName: d.databaseName,
      host: v.showDbHostname ? d.host : undefined,
      port: v.showDbHostname ? d.port : undefined,
      username: v.showDbUsername ? d.username : undefined,
      password: v.showDbPassword && d.passwordEnc ? decryptVaultSecret(d.passwordEnc) : undefined,
    })),
    credentials: vaultRaw.map((e) => ({
      id: e.id,
      label: e.label,
      type: e.type,
      loginUrl: e.loginUrl,
      hostname: v.showServerHostname || v.showSshHostname ? e.hostname : undefined,
      port: v.showSshPort ? e.port : undefined,
      username: v.showAppUsername ? e.username : undefined,
      canReveal: v.showAppPassword,
      lastRotatedAt: e.lastRotatedAt,
    })),
    subscriptions: subscriptions.map(({ notes, ...s }) => ({
      ...s,
      price: v.showHostingPrice ? s.price : undefined,
      expiryDate: v.showSubscriptionExpiry ? s.expiryDate : undefined,
      renewalDate: v.showSubscriptionExpiry ? s.renewalDate : undefined,
    })),
    backups: backups.map((b) => ({
      id: b.id,
      type: b.type,
      targetName: b.targetName,
      sizeBytes: b.sizeBytes,
      createdAt: b.createdAt,
      canRestore: a.canRestoreBackups && b.type === 'database',
    })),
    zones: zones.map((z) => ({ zoneId: z.zoneId, name: z.name })),
    filesEnabled: Boolean(files),
  };
}

export async function GET(req: Request) {
  const auth = await requireSession(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { session } = auth;
  try {
    const perm = await getEffectiveClientPermission(session.id);
    const backupId = new URL(req.url).searchParams.get('downloadBackup');
    if (!backupId) return NextResponse.json({ success: true, ...(await overview(session, perm)) });

    if (!perm.actions.canDownloadBackups) throw new ApiError('Backup downloads are not enabled for your account', 403);
    const backup = (await ownBackups(session, perm)).find((b) => b.id === backupId);
    if (!backup) throw notFound('Backup');
    const file = await ops.downloadBackup(backup);
    return new Response(Readable.toWeb(file.stream) as ReadableStream, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(file.size),
        'Content-Disposition': `attachment; filename="${file.name}"`,
        'Cache-Control': 'no-store, private',
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}

interface ClientContext {
  body: any;
  session: SessionUser;
  perm: NxClientPermission;
}

const NEEDS: Record<string, keyof ClientActionPermissions> = {
  start: 'canStartApp',
  stop: 'canStopApp',
  restart: 'canRestartApp',
  redeploy: 'canRedeployApp',
  logs: 'canViewAppLogs',
  set_domain: 'canManageDomains',
  list_env: 'canManageEnvVars',
  set_env: 'canManageEnvVars',
  delete_env: 'canManageEnvVars',
  explore: 'canManageDatabases',
  query: 'canExecuteDbQueries',
  list_dns: 'canManageDns',
  upsert_dns: 'canManageDns',
  delete_dns: 'canManageDns',
  restore_backup: 'canRestoreBackups',
  file_list: 'canAccessFileManager',
  file_read: 'canAccessFileManager',
  file_write: 'canAccessFileManager',
  file_delete: 'canAccessFileManager',
};

async function appAction(ctx: ClientContext, app: NxApplication): Promise<Record<string, any>> {
  const { body, session, perm } = ctx;
  if (app.status === 'suspended') throw new ApiError('This app is suspended. Contact support.', 403);
  if (app.status === 'deploying' && body.action !== 'logs' && body.action !== 'list_env') {
    throw new ApiError('A deployment is running. Try again when it finishes.', 409);
  }
  switch (body.action) {
    case 'start':
    case 'stop':
    case 'restart':
      return { status: (await ops.controlApp(app, body.action)).status };
    case 'redeploy': {
      const { deployment } = await queueApplicationDeployment({ app, trigger: 'manual', triggeredBy: session.name });
      if (!deployment) throw new ApiError('A deployment is already running', 409);
      return { deploymentId: deployment.id };
    }
    case 'logs':
      return { logs: await ops.appLogs(app, 200) };
    case 'set_domain':
      return { domain: (await updateApplication(app.id, { domain: String(body.domain || '') })).domain };
    case 'list_env': {
      const variables = await repos.envVariables.listAll({ applicationId: app.id }, { key: 1 });
      return {
        variables: variables.map((e) => ({
          id: e.id,
          key: e.key,
          isSecret: e.isSecret,
          value: !e.isSecret && perm.visibility.showEnvVariables ? decryptVaultSecret(e.valueEnc) : undefined,
        })),
      };
    }
    case 'set_env':
      await setEnvVariable(app, { key: body.key, value: body.value, isSecret: body.isSecret }, session.name);
      return {};
    default: {
      const variable = await repos.envVariables.getById(body.variableId);
      if (!variable || variable.applicationId !== app.id) throw notFound('Variable');
      await repos.envVariables.deleteById(variable.id);
      return {};
    }
  }
}

async function databaseAction({ body, session, perm }: ClientContext): Promise<Record<string, any>> {
  const conn = (await ownDatabases(session, perm)).find((d) => d.id === body.connectionId);
  if (!conn) throw notFound('Database');
  if (body.action === 'explore') return { ...(await exploreDatabase(conn, { target: body.target, limit: 50 })) };
  // Clients always work in read-only mode.
  return { ...(await runLoggedQuery(conn, String(body.query || ''), false, session.name)) };
}

async function dnsAction({ body, session }: ClientContext): Promise<Record<string, any>> {
  const zone = await repos.cloudflareZones.findOne({ clientId: session.id, zoneId: String(body.zoneId || '') });
  const integration = zone && (await repos.cloudflareIntegrations.getById(zone.integrationId));
  if (!integration) throw notFound('Zone');
  const token = decryptVaultSecret(integration.tokenEnc);
  if (body.action === 'upsert_dns') {
    const record = cloudflare.parseDnsRecord(body.record);
    await cloudflare.upsertCloudflareDnsRecord(token, zone.zoneId, record);
    await cloudflare.recordDnsChange(zone.zoneId, 'upsert', record, session.name);
  } else if (body.action === 'delete_dns') {
    await cloudflare.deleteCloudflareDnsRecord(token, zone.zoneId, String(body.recordId || ''));
    await cloudflare.recordDnsChange(zone.zoneId, 'delete', { content: String(body.recordId) }, session.name);
  }
  return { records: await cloudflare.listCloudflareDnsRecords(token, zone.zoneId) };
}

async function fileAction({ body, session, perm }: ClientContext): Promise<Record<string, any>> {
  const access = await fileAccess(session, perm);
  if (!access) throw new ApiError('No folder has been assigned to your account', 403);
  const path = String(body.path || '/');
  switch (body.action) {
    case 'file_list':
      return { entries: await ops.listFiles(access.serverId, access.root, path) };
    case 'file_read':
      return { content: await ops.readTextFile(access.serverId, access.root, path) };
    case 'file_write': {
      const data = Buffer.from(String(body.content ?? ''), body.encoding === 'base64' ? 'base64' : 'utf8');
      if (data.length > 10 * 1024 * 1024) throw new ApiError('The file is larger than 10 MB', 413);
      await ops.writeRemoteFile(access.serverId, access.root, path, data);
      return {};
    }
    default:
      await ops.deleteRemote(access.serverId, access.root, path);
      return {};
  }
}

async function dispatch(ctx: ClientContext): Promise<Record<string, any>> {
  const { body, session, perm } = ctx;
  const action = String(body.action || '');
  if (action === 'reveal_credential') {
    const entry = await repos.vaultEntries.getById(body.id);
    if (!entry || entry.clientId !== session.id || !entry.visibleToClient) throw notFound('Credential');
    if (!perm.visibility.showAppPassword) throw new ApiError('Your administrator has hidden this secret', 403);
    return { secret: decryptVaultSecret(entry.secretEnc) };
  }
  const needed = Object.prototype.hasOwnProperty.call(NEEDS, action) ? NEEDS[action] : null;
  if (!needed) throw new ApiError('Unknown action');
  if (!perm.actions[needed]) throw new ApiError('This action is not enabled for your account', 403);

  if (action === 'explore' || action === 'query') return databaseAction(ctx);
  if (action.endsWith('_dns')) return dnsAction(ctx);
  if (action.startsWith('file_')) return fileAction(ctx);
  if (action === 'restore_backup') {
    const backup = (await ownBackups(session, perm)).find((b) => b.id === body.id);
    if (!backup || backup.type !== 'database') throw notFound('Database backup');
    return { jobId: (await enqueueJob('backup', { backupId: backup.id, restore: true }, { maxAttempts: 1 })).id };
  }
  const app = (await ownApps(session, perm)).find((a) => a.id === body.applicationId);
  if (!app) throw notFound('Application');
  return appAction(ctx, app);
}

const READ_ONLY = ['logs', 'list_env', 'list_dns', 'explore', 'file_list'];

export async function POST(req: Request) {
  const auth = await requireSession(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { session } = auth;
  try {
    const limit = checkRateLimit(`client-action:${session.id}`, 60, 60_000);
    if (!limit.allowed) throw new ApiError('Too many requests. Wait a minute and try again.', 429);
    const body = (await req.json().catch(() => null)) || {};
    const perm = await getEffectiveClientPermission(session.id);
    const result = await dispatch({ body, session, perm });
    if (!READ_ONLY.includes(body.action)) {
      await recordAudit({
        actorId: session.id,
        actorName: session.name,
        actorRole: session.role,
        action: `client.${body.action}`,
        category: 'deploy',
        targetId: body.applicationId || body.connectionId || body.zoneId || body.id,
        detail: `Client used ${body.action}${body.path ? ` on ${body.path}` : ''}${body.key ? ` for ${body.key}` : ''}`,
        ip: getClientIp(req),
      });
    }
    return NextResponse.json({ success: true, ...result }, { headers: { 'Cache-Control': 'no-store, private' } });
  } catch (err) {
    return errorResponse(err);
  }
}
