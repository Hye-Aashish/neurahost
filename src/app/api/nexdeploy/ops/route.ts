import { Readable } from 'stream';
import { getPlatformSettings } from '@/lib/branding';
import { repos, DEFAULT_ORG_ID, genId } from '@/lib/mongo/repositories';
import { adminRoute, ApiError, AdminContext, notFound } from '@/lib/nexdeploy/admin-route';
import { enqueueJob } from '@/lib/nexdeploy/job-queue';
import { assertSafePublicUrl } from '@/lib/nexdeploy/net-guard';
import { reservePort } from '@/lib/nexdeploy/port-manager';
import * as ops from '@/lib/nexdeploy/server-ops';
import { assertSafeDomain } from '@/lib/nexdeploy/ssh-engine';
import type { NxHealthCheck, NxJob } from '@/lib/nexdeploy/types';
import { runHealthCheck } from '@/lib/nexdeploy/worker';

const org = { orgId: DEFAULT_ORG_ID };

function fileResponse(file: { stream: Readable; size: number; name: string }): Response {
  return new Response(Readable.toWeb(file.stream) as ReadableStream, {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Length': String(file.size),
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export const GET = adminRoute('server', async ({ query, audit }) => {
  const param = (name: string) => query.get(name) || '';
  switch (query.get('module') || 'summary') {
    case 'ssl':
      return { certificates: await repos.sslCertificates.listAll(org, { domain: 1 }), emailConfigured: Boolean(process.env.LETSENCRYPT_EMAIL) };
    case 'ports':
      return { ports: await repos.portReservations.listAll(org, { serverId: 1, port: 1 }) };
    case 'firewall':
      return { rules: await repos.firewallRules.listAll(org, { createdAt: -1 }) };
    case 'monitoring': {
      const [checks, notifications, servers] = await Promise.all([
        repos.healthChecks.listAll(org, { createdAt: -1 }),
        repos.notifications.list(org, { limit: 50, sort: { createdAt: -1 } }),
        repos.servers.listAll(org),
      ]);
      const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
      const metrics = await repos.resourceMetrics.listAll({ targetType: 'server', ts: { $gte: since } }, { ts: 1 });
      return {
        checks,
        notifications,
        servers: servers.map((s) => ({
          id: s.id,
          name: s.name,
          status: s.status,
          samples: metrics.filter((m) => m.targetId === s.id),
        })),
      };
    }
    case 'backups':
      return { backups: await repos.backups.listAll({ ...org, type: { $ne: 'control_plane' } }, { createdAt: -1 }) };
    case 'job': {
      const job = await repos.jobs.getById(param('id'));
      if (!job) throw notFound('Job');
      return { job: { id: job.id, type: job.type, status: job.status, output: job.output, lastError: job.lastError } };
    }
    case 'file_roots':
      return { roots: ops.FILE_ROOTS };
    case 'download_file': {
      const file = await ops.downloadRemote(param('serverId'), ops.assertFileRoot(param('rootPath')), param('path'));
      await audit('files.download', `Downloaded ${param('rootPath')}/${param('path')}`, param('serverId'));
      return fileResponse(file);
    }
    case 'download_backup': {
      const backup = await repos.backups.getById(param('id'));
      if (!backup) throw notFound('Backup');
      const file = await ops.downloadBackup(backup);
      await audit('backup.download', `Downloaded the backup of ${backup.targetName}`, backup.id);
      return fileResponse(file);
    }
    case 'summary': {
      const counted = {
        servers: repos.servers,
        projects: repos.projects,
        apps: repos.applications,
        deployments: repos.deployments,
        dbs: repos.dbConnections,
        cfIntegrations: repos.cloudflareIntegrations,
        repos: repos.repositories,
        certs: repos.sslCertificates,
        vaultCount: repos.vaultEntries,
        checks: repos.healthChecks,
      };
      const counts = await Promise.all(Object.entries(counted).map(async ([k, r]) => [k, await (r as any).count(org)]));
      const unreadNotifications = await repos.notifications.count({ ...org, read: false });
      return { summary: { ...Object.fromEntries(counts), unreadNotifications } };
    }
    default:
      throw new ApiError('Unknown module');
  }
});

/** Upload arrives as multipart form data: serverId, rootPath, path (target folder) and file. */
async function upload(ctx: AdminContext) {
  const form = await ctx.req.formData();
  const file = form.get('file');
  if (!file || typeof file === 'string') throw new ApiError('Choose a file');
  const { maxUploadMb } = await getPlatformSettings();
  if (file.size > maxUploadMb * 1024 * 1024) throw new ApiError(`The file is larger than ${maxUploadMb} MB`, 413);
  const name = file.name.split(/[\\/]/).pop();
  if (!name || name === '.' || name === '..') throw new ApiError('The file has no usable name');
  const serverId = String(form.get('serverId'));
  const target = `${form.get('path') || ''}/${name}`;
  await ops.writeRemoteFile(serverId, ops.assertFileRoot(form.get('rootPath')), target, Buffer.from(await file.arrayBuffer()));
  await ctx.audit('files.upload', `Uploaded ${form.get('rootPath')}${target}`, serverId);
  return {};
}

type Action = (ctx: AdminContext) => Promise<Record<string, any>>;

const queueJob = async (type: NxJob['type'], payload: Record<string, any>) =>
  ({ jobId: (await enqueueJob(type, payload, { maxAttempts: 1 })).id });

async function firewallRule(id: string) {
  const rule = await repos.firewallRules.getById(id);
  if (!rule) throw notFound('Rule');
  return rule;
}
async function applyRule(id: string) {
  const rule = await firewallRule(id);
  try {
    await ops.applyFirewallRule(rule);
  } catch (err: any) {
    await repos.firewallRules.updateById(id, { lastError: err.message });
    throw err;
  }
  return repos.firewallRules.updateById(id, { applied: true, lastError: undefined });
}

const actions: Record<string, Action> = {
  // Firewall
  async add_firewall_rule({ body, audit }) {
    const server = await repos.servers.getById(body.serverId);
    if (!server) throw new ApiError('Choose a server');
    const rule = ops.validateFirewallRule({ ...body, action: body.ruleAction });
    const sshPort = server.sshPort || 22;
    if (ops.wouldBlockSsh(rule, sshPort)) {
      throw new ApiError(`Blocked: this rule covers SSH port ${sshPort} and could lock you out of the server.`);
    }
    const saved = await repos.firewallRules.insert({
      id: genId('fwr'),
      ...org,
      serverId: server.id,
      ...rule,
      comment: String(body.comment || '').slice(0, 200),
      isProtectedSsh: rule.port === String(sshPort) && rule.action === 'allow',
      applied: false,
      createdAt: new Date().toISOString(),
    });
    await audit('firewall.rule_added', `Drafted ${rule.action} ${rule.port}/${rule.protocol} on ${server.name}`, server.id);
    return { rule: saved };
  },
  async apply_firewall_rule({ body, audit }) {
    const rule = await applyRule(body.id);
    await audit('firewall.rule_applied', `Applied ${rule?.action} ${rule?.port}/${rule?.protocol}`, rule?.serverId);
    return { rule };
  },
  async delete_firewall_rule({ body, audit }) {
    const rule = await firewallRule(body.id);
    if (rule.applied) await ops.removeFirewallRule(rule);
    await repos.firewallRules.deleteById(rule.id);
    await audit('firewall.rule_removed', `Removed ${rule.action} ${rule.port}/${rule.protocol}`, rule.serverId);
    return {};
  },
  firewall_status: async ({ body }) => ({ status: await ops.firewallStatus(body.serverId) }),
  async set_firewall({ body, audit }) {
    const status = await ops.setFirewallEnabled(body.serverId, Boolean(body.enabled));
    await audit(body.enabled ? 'firewall.enabled' : 'firewall.disabled', 'Changed the UFW state', body.serverId);
    return { status };
  },

  // Health checks and notifications
  async add_health_check({ body }) {
    const url = assertSafePublicUrl(String(body.url || ''));
    const check = await repos.healthChecks.insert({
      id: genId('hc'),
      ...org,
      targetType: 'application',
      targetId: String(body.targetId || url.hostname),
      name: String(body.name || url.hostname).slice(0, 120),
      url: url.toString(),
      intervalSec: Math.min(86_400, Math.max(30, Number(body.intervalSec) || 60)),
      expectedStatus: Number(body.expectedStatus) || 200,
      enabled: true,
      lastStatus: 'unknown',
      createdAt: new Date().toISOString(),
    });
    return { check };
  },
  async run_health_check({ body }) {
    const check = await repos.healthChecks.getById(body.id);
    if (!check) throw notFound('Health check');
    return { check: await runHealthCheck(check) };
  },
  async update_health_check({ body }) {
    const changes: Partial<NxHealthCheck> = { enabled: Boolean(body.enabled) };
    const check = await repos.healthChecks.updateById(body.id, changes);
    if (!check) throw notFound('Health check');
    return { check };
  },
  async delete_health_check({ body }) {
    if (!(await repos.healthChecks.deleteById(body.id))) throw notFound('Health check');
    return {};
  },
  async mark_notifications_read() {
    for (const n of await repos.notifications.listAll({ ...org, read: false })) {
      await repos.notifications.updateById(n.id, { read: true });
    }
    return {};
  },

  // Certificates
  async issue_ssl({ body, audit }) {
    const domain = assertSafeDomain(body.domain);
    if (domain.startsWith('*.')) throw new ApiError('Wildcard certificates are not supported. Use a Cloudflare origin certificate for those.');
    if (!process.env.LETSENCRYPT_EMAIL) throw new ApiError('Set LETSENCRYPT_EMAIL in the environment first');
    const server = await repos.servers.getById(body.serverId);
    if (!server) throw new ApiError('Choose the server that hosts this domain');
    const app = await repos.applications.findOne({ domain, serverId: server.id });
    const certificate = await repos.sslCertificates.upsert(
      { domain, serverId: server.id },
      {
        id: genId('ssl'),
        ...org,
        domain,
        serverId: server.id,
        applicationId: app?.id,
        issuer: "Let's Encrypt",
        challengeType: 'http-01',
        wildcard: false,
        autoRenew: true,
        status: 'pending',
        lastError: undefined,
        createdAt: new Date().toISOString(),
      }
    );
    await audit('ssl.requested', `Requested a certificate for ${domain} on ${server.name}`, certificate.id);
    return { certificate, ...(await queueJob('ssl_issue', { certificateId: certificate.id })) };
  },
  sync_ssl: async ({ body }) => ({ count: await ops.syncCertificates(body.serverId) }),
  async delete_ssl({ body }) {
    if (!(await repos.sslCertificates.deleteById(body.id))) throw notFound('Certificate');
    return {};
  },

  // Ports
  async reserve_port({ body, audit }) {
    const server = await repos.servers.getById(body.serverId);
    if (!server) throw new ApiError('Choose a server');
    const label = String(body.label || '').trim().slice(0, 120);
    if (!label) throw new ApiError('Say what this port is for');
    const port = await reservePort({ serverId: server.id, label, port: Number(body.port) || undefined });
    await audit('port.reserved', `Reserved port ${port} on ${server.name} for ${label}`, server.id);
    return { port };
  },
  async release_port({ body, audit }) {
    const reservation = await repos.portReservations.getById(body.id);
    if (!reservation) throw notFound('Reservation');
    const app = reservation.applicationId && (await repos.applications.getById(reservation.applicationId));
    if (app) throw new ApiError(`${app.name} uses this port. Change the port in its settings instead.`, 409);
    await repos.portReservations.deleteById(reservation.id);
    await audit('port.released', `Released port ${reservation.port}`, reservation.serverId);
    return {};
  },

  // Files
  sftp_list: async ({ body }) => ({
    entries: await ops.listFiles(body.serverId, ops.assertFileRoot(body.rootPath), body.path || '/'),
  }),
  async sftp_read({ body, audit }) {
    const content = await ops.readTextFile(body.serverId, ops.assertFileRoot(body.rootPath), body.path);
    await audit('files.read', `Opened ${body.rootPath}${body.path}`, body.serverId);
    return { content };
  },
  async sftp_write({ body, audit }) {
    if (typeof body.content !== 'string') throw new ApiError('No content was sent');
    await ops.writeRemoteFile(body.serverId, ops.assertFileRoot(body.rootPath), body.path, Buffer.from(body.content));
    await audit('files.write', `Saved ${body.rootPath}${body.path}`, body.serverId);
    return {};
  },
  async sftp_mkdir({ body, audit }) {
    await ops.makeRemoteDir(body.serverId, ops.assertFileRoot(body.rootPath), body.path);
    await audit('files.mkdir', `Created ${body.rootPath}${body.path}`, body.serverId);
    return {};
  },
  async sftp_rename({ body, audit }) {
    await ops.renameRemote(body.serverId, ops.assertFileRoot(body.rootPath), body.path, body.newPath);
    await audit('files.rename', `Renamed ${body.rootPath}${body.path} to ${body.newPath}`, body.serverId);
    return {};
  },
  async sftp_delete({ body, audit }) {
    await ops.deleteRemote(body.serverId, ops.assertFileRoot(body.rootPath), body.path);
    await audit('files.delete', `Deleted ${body.rootPath}${body.path}`, body.serverId);
    return {};
  },

  // Backups
  async create_backup({ body, audit }) {
    const target = { type: body.type, targetId: body.targetId as string | undefined, targetName: '', serverId: '' };
    if (body.type === 'application') {
      const app = await repos.applications.getById(body.targetId);
      if (!app?.serverId) throw new ApiError('Choose an app that has a server');
      Object.assign(target, { targetName: app.name, serverId: app.serverId });
    } else if (body.type === 'database') {
      const conn = await repos.dbConnections.getById(body.targetId);
      if (!conn) throw new ApiError('Choose a database connection');
      // The dump tool runs on this server, which must be able to reach the database.
      const serverId = conn.serverId || body.serverId;
      if (!serverId) throw new ApiError('Choose the server that should create and keep this backup');
      Object.assign(target, { targetName: conn.name, serverId });
    } else if (body.type === 'web_config') {
      const server = await repos.servers.getById(body.serverId);
      if (!server) throw new ApiError('Choose a server');
      Object.assign(target, { targetId: server.id, targetName: `${server.name} web config`, serverId: server.id });
    } else throw new ApiError('Unknown backup type');
    const backup = await repos.backups.insert(ops.newBackup(target));
    await audit('backup.created', `Started a backup of ${backup.targetName}`, backup.id);
    return { backup, ...(await queueJob('backup', { backupId: backup.id })) };
  },
  async restore_backup({ body, audit }) {
    const backup = await repos.backups.getById(body.id);
    if (!backup) throw notFound('Backup');
    if (backup.type !== 'database') throw new ApiError('Only database backups can be restored. Use Rollback for apps.');
    await audit('backup.restored', `Started restoring ${backup.targetName} from ${backup.createdAt}`, backup.id);
    return queueJob('backup', { backupId: backup.id, restore: true });
  },
  async delete_backup({ body, audit }) {
    const backup = await repos.backups.getById(body.id);
    if (!backup) throw notFound('Backup');
    if (body.recordOnly) await repos.backups.deleteById(backup.id);
    else await ops.deleteBackup(backup);
    await audit('backup.deleted', `Deleted the backup of ${backup.targetName}`, backup.id);
    return {};
  },
};

export const POST = adminRoute('server', async (ctx) => {
  if (ctx.req.headers.get('content-type')?.startsWith('multipart/')) return upload(ctx);
  const action = Object.prototype.hasOwnProperty.call(actions, ctx.body.action) ? actions[ctx.body.action] : null;
  if (!action) throw new ApiError('Unknown action');
  return action(ctx);
});
