import { getPlatformSettings } from '../branding';
import { DEFAULT_ORG_ID, repos } from '../mongo/repositories';
import { runAutoRenewals } from '../service-lifecycle';
import { failInterruptedDeployment } from './deployment-engine';
import { runDeployment } from './deploy-runner';
import { runReadOnlyServerDiscovery } from './discovery-engine';
import { claimNextJob, enqueueJob, finishJob, LEASE_MS, recoverExpiredJobs, renewLease } from './job-queue';
import { fetchPublicStatus } from './net-guard';
import { dispatchNotification } from './notifications';
import { certStatus, collectServerMetrics, createBackup, installSoftware, issueCertificate, restoreBackup, syncCertificates } from './server-ops';
import { getServerAccess } from './ssh-engine';
import type { NxHealthCheck, NxJob, NxServer } from './types';

const POLL_MS = Number(process.env.NEXDEPLOY_WORKER_POLL_MS) || 3000;
const SCHEDULE_MS = 30_000;
const METRICS_EVERY_MS = 5 * 60_000;
const CERT_CHECK_EVERY_MS = 12 * 3_600_000;
const AUTO_RENEW_EVERY_MS = 3_600_000;
const CONCURRENCY = 3;

/** Runs a check and alerts only when its state changes. */
export async function runHealthCheck(check: NxHealthCheck): Promise<NxHealthCheck> {
  let up = false;
  let detail: string;
  let code: number | undefined;
  let latency: number | undefined;
  try {
    const res = await fetchPublicStatus(check.url || '');
    code = res.status;
    latency = res.latencyMs;
    up = code === check.expectedStatus;
    detail = `Expected HTTP ${check.expectedStatus}, received HTTP ${code}.`;
  } catch (err: any) {
    detail = err?.message || err?.code || 'No response';
  }
  const updated = await repos.healthChecks.updateById(check.id, {
    lastStatus: up ? 'up' : 'down',
    lastHttpCode: code,
    lastLatencyMs: latency,
    lastCheckedAt: new Date().toISOString(),
  });
  if (up !== (check.lastStatus === 'up') && !(up && check.lastStatus === 'unknown')) {
    await dispatchNotification({
      trigger: up ? 'healthcheck_recovered' : 'healthcheck_down',
      title: `${check.name} is ${up ? 'up again' : 'down'}`,
      message: up ? `${check.url} answered with HTTP ${code}.` : `${check.url}: ${detail}`,
      severity: up ? 'success' : 'critical',
    });
  }
  return updated || check;
}

/** Discovers a server and stores what was found. */
export async function discoverServer(serverId: string) {
  const { server, cred } = await getServerAccess(serverId);
  const inv = await runReadOnlyServerDiscovery(server, cred);
  await repos.serverInventory.insert(inv);
  await repos.servers.updateById(server.id, {
    status: 'online',
    osName: inv.osInfo.PRETTY_NAME || inv.osInfo.NAME || server.osName,
    cpuCores: inv.osInfo.cpuCores,
    ramTotalMb: inv.osInfo.ramTotalMb,
    ramUsedMb: inv.osInfo.ramUsedMb,
    diskTotalGb: inv.osInfo.diskTotalGb,
    diskUsedGb: inv.osInfo.diskUsedGb,
    uptimeText: inv.osInfo.uptime,
    lastCheckedAt: inv.scannedAt,
    updatedAt: inv.scannedAt,
  });
  return inv;
}

async function measureServer(server: NxServer): Promise<void> {
  let status: NxServer['status'] = 'online';
  let reason = '';
  try {
    await collectServerMetrics(server.id);
  } catch (err: any) {
    status = 'unreachable';
    reason = err?.message || 'SSH connection failed';
  }
  await repos.servers.updateById(server.id, { status });
  const wasUp = server.status === 'online';
  if (wasUp === (status === 'online') || server.status === 'unknown') return;
  await dispatchNotification({
    trigger: wasUp ? 'server_down' : 'server_recovered',
    title: `${server.name} is ${wasUp ? 'unreachable' : 'reachable again'}`,
    message: wasUp ? reason : `SSH to ${server.name} works again.`,
    severity: wasUp ? 'critical' : 'success',
  });
}

/** Runs one job and returns its output. Throwing marks it as failed. */
async function execute(job: NxJob, signal: AbortSignal): Promise<string | undefined> {
  const p = job.payload;
  switch (job.type) {
    case 'deploy':
      await runDeployment(p.deploymentId, signal);
      return;
    case 'discover':
      await discoverServer(p.serverId);
      return;
    case 'setup':
      return installSoftware(p.serverId, p.packages, p.versions || {}, async (output) => {
        await repos.jobs.updateById(job.id, { output });
      });
    case 'healthcheck': {
      const check = await repos.healthChecks.getById(p.checkId);
      if (check?.enabled) await runHealthCheck(check);
      return;
    }
    case 'server_metrics': {
      const server = await repos.servers.getById(p.serverId);
      if (server) await measureServer(server);
      return;
    }
    case 'backup': {
      const backup = await repos.backups.getById(p.backupId);
      if (!backup) return;
      try {
        if (p.restore) await restoreBackup(backup);
        else await createBackup(backup);
      } catch (err: any) {
        // A failed restore does not make the backup itself unusable.
        await repos.backups.updateById(backup.id, p.restore ? { notes: `Restore failed: ${err?.message}` } : { status: 'failed', notes: err?.message });
        throw err;
      }
      return;
    }
    case 'ssl_issue': {
      const cert = await repos.sslCertificates.getById(p.certificateId);
      if (!cert) return;
      try {
        await issueCertificate(cert);
        await syncCertificates(cert.serverId as string);
      } catch (err: any) {
        await repos.sslCertificates.updateById(cert.id, { status: 'error', lastError: err?.message });
        throw err;
      }
      return;
    }
  }
}

async function runJob(job: NxJob): Promise<void> {
  const controller = new AbortController();
  const heartbeat = setInterval(async () => {
    try {
      if (!(await renewLease(job))) return controller.abort();
      if (job.type === 'deploy') {
        const dep = await repos.deployments.getById(job.payload.deploymentId);
        if (dep?.cancelRequested) controller.abort();
      }
    } catch (err: any) {
      console.error(`[worker] heartbeat failed: ${err?.message}`);
    }
  }, Math.min(5000, LEASE_MS / 4));
  try {
    await finishJob(job, { output: await execute(job, controller.signal) });
  } catch (err: any) {
    console.error(`[worker] ${job.type} job ${job.id} failed: ${err?.message}`);
    await finishJob(job, { error: err?.message || 'Job failed', output: err?.output });
  } finally {
    clearInterval(heartbeat);
  }
}

const olderThan = (iso: string | undefined, ms: number) => !iso || Date.now() - new Date(iso).getTime() >= ms;

/** Queues periodic work. Each item is claimed by moving its timestamp, so several workers can run. */
async function schedule(): Promise<void> {
  for (const job of await recoverExpiredJobs()) {
    if (job.type === 'deploy') await failInterruptedDeployment(job.payload.deploymentId);
    if (job.type === 'backup' && !job.payload.restore) {
      await repos.backups.updateById(job.payload.backupId, { status: 'failed', notes: job.lastError });
    }
    if (job.type === 'ssl_issue') {
      await repos.sslCertificates.updateById(job.payload.certificateId, { status: 'error', lastError: job.lastError });
    }
  }

  const now = new Date().toISOString();
  if (olderThan((await getPlatformSettings()).workerSeenAt, 60_000)) {
    await repos.platformSettings.upsert({ orgId: DEFAULT_ORG_ID }, { id: 'pset_default', workerSeenAt: now });
  }
  const seen = (iso?: string) => (iso ? iso : { $exists: false });

  for (const check of await repos.healthChecks.listAll({ enabled: true })) {
    if (!check.url || !olderThan(check.lastCheckedAt, check.intervalSec * 1000)) continue;
    const mine = await repos.healthChecks.updateOneWhere(
      { id: check.id, lastCheckedAt: seen(check.lastCheckedAt) as any },
      { lastCheckedAt: now }
    );
    if (mine) await enqueueJob('healthcheck', { checkId: check.id }, { maxAttempts: 1 });
  }
  for (const server of await repos.servers.listAll({ hasCredential: true })) {
    if (!olderThan(server.lastCheckedAt, METRICS_EVERY_MS)) continue;
    const mine = await repos.servers.updateOneWhere(
      { id: server.id, lastCheckedAt: seen(server.lastCheckedAt) as any },
      { lastCheckedAt: now }
    );
    if (mine) await enqueueJob('server_metrics', { serverId: server.id }, { maxAttempts: 1 });
  }
  await checkCertificates(now, seen);
  await repos.jobs.deleteMany({
    status: { $in: ['completed', 'failed', 'cancelled'] },
    type: { $in: ['healthcheck', 'server_metrics'] },
    updatedAt: { $lt: new Date(Date.now() - 3_600_000).toISOString() },
  });
}

async function checkCertificates(now: string, seen: (iso?: string) => unknown): Promise<void> {
  const refreshed = new Set<string>();
  for (const cert of await repos.sslCertificates.listAll({ status: { $in: ['active', 'expiring'] } })) {
    if (!cert.expiresAt || !olderThan(cert.lastCheckedAt, CERT_CHECK_EVERY_MS)) continue;
    const mine = await repos.sslCertificates.updateOneWhere(
      { id: cert.id, lastCheckedAt: seen(cert.lastCheckedAt) as any },
      { lastCheckedAt: now }
    );
    if (!mine) continue;
    // Certbot may have renewed it on the server.
    if (cert.serverId && !refreshed.has(cert.serverId)) {
      refreshed.add(cert.serverId);
      await syncCertificates(cert.serverId).catch((err) => console.error(`[worker] certificates: ${err.message}`));
    }
    const fresh = (await repos.sslCertificates.getById(cert.id)) || cert;
    const status = certStatus(fresh.expiresAt as string);
    if (status !== fresh.status) await repos.sslCertificates.updateById(cert.id, { status });
    if (status !== 'active' && status !== cert.status) {
      await dispatchNotification({
        trigger: 'ssl_expiring',
        title: `Certificate for ${cert.domain} ${status === 'expired' ? 'has expired' : 'expires soon'}`,
        message: `Expiry: ${fresh.expiresAt}. Automatic renewal has not happened.`,
        severity: status === 'expired' ? 'critical' : 'warning',
      });
    }
  }
}

export interface WorkerHandle {
  /** Stops taking new jobs and waits for the running ones. */
  stop(): Promise<void>;
}

export function startWorker(): WorkerHandle {
  let stopping = false;
  const sleepers = new Set<() => void>();
  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      const wake = () => {
        clearTimeout(timer);
        sleepers.delete(wake);
        resolve();
      };
      const timer = setTimeout(wake, ms);
      sleepers.add(wake);
    });
  const loop = async (step: () => Promise<boolean>, pauseMs: number) => {
    while (!stopping) {
      let busy = false;
      try {
        busy = await step();
      } catch (err: any) {
        console.error(`[worker] ${err?.message || err}`);
      }
      if (!busy && !stopping) await sleep(pauseMs);
    }
  };
  const takeJob = async () => {
    const job = await claimNextJob();
    if (job) await runJob(job);
    return Boolean(job);
  };
  const loops = [
    ...Array.from({ length: CONCURRENCY }, () => loop(takeJob, POLL_MS)),
    loop(async () => {
      await schedule();
      return false;
    }, SCHEDULE_MS),
    loop(async () => {
      await runAutoRenewals();
      return false;
    }, AUTO_RENEW_EVERY_MS),
  ];
  console.log('[worker] started');
  return {
    async stop() {
      stopping = true;
      sleepers.forEach((wake) => wake());
      await Promise.all(loops);
    },
  };
}
