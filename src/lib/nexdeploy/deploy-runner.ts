import dns from 'dns/promises';
import { repos, genId } from '../mongo/repositories';
import { getPlatformSettings } from '../branding';
import { decryptVaultSecret } from './crypto';
import { bindingValue } from './database-adapters';
import {
  appendDeploymentLog,
  autoDeployBlockedBy,
  queueApplicationDeployment,
  releaseDeploymentLock,
  restingStatus,
} from './deployment-engine';
import * as sh from './deploy-scripts';
import { dispatchNotification } from './notifications';
import { reservePort } from './port-manager';
import { assertSafeIdentifier, getServerAccess, shellQuote, SshExecResult, SshSession } from './ssh-engine';
import { DEPLOYMENT_STAGES, DeploymentStage, NxApplication, NxDeployment, NxDeploymentLog, NxRelease } from './types';

const MINUTE = 60_000;
const MAX_LOG_LINES = 3000;
// eslint-disable-next-line no-control-regex
const ANSI_RE = /\x1b\[[0-9;?]*[ -/]*[@-~]/g;

/** Groups output lines into one record per second, and hides secret values. */
class DeployLog {
  private seq = 10;
  private lines: string[] = [];
  private total = 0;
  private stage: DeploymentStage = 'preflight';
  private queue: Promise<unknown> = Promise.resolve();
  private timer?: NodeJS.Timeout;
  private secrets: string[] = [];

  constructor(private readonly deploymentId: string) {}

  hide(...values: Array<string | undefined>) {
    for (const v of values) {
      // Very short values such as "1" or "true" would blank out ordinary words.
      if (v && v.length >= 6) this.secrets.push(v, encodeURIComponent(v));
    }
    this.secrets.sort((a, b) => b.length - a.length);
  }

  clean(text: string): string {
    return this.secrets.reduce((t, s) => t.split(s).join('***'), text.replace(ANSI_RE, ''));
  }

  setStage(stage: DeploymentStage) {
    this.flush();
    this.stage = stage;
  }

  line(text: string) {
    this.total++;
    if (this.total > MAX_LOG_LINES) return;
    this.lines.push(this.total === MAX_LOG_LINES ? '[more output not stored]' : text.slice(0, 2000));
    if (this.lines.length >= 100) this.flush();
    else if (!this.timer) this.timer = setTimeout(() => this.flush(), 1000);
  }

  write(level: NxDeploymentLog['level'], message: string) {
    this.flush();
    this.save(level, message);
  }

  private flush() {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (this.lines.length === 0) return;
    this.save('info', this.lines.join('\n'));
    this.lines = [];
  }

  private save(level: NxDeploymentLog['level'], message: string) {
    const { stage } = this;
    const seq = this.seq++;
    this.queue = this.queue
      .then(() => appendDeploymentLog(this.deploymentId, seq, stage, level, this.clean(message)))
      .catch((err) => console.error(`[deploy] log not stored: ${err.message}`));
  }

  async close() {
    this.flush();
    await this.queue;
  }
}

const marker = (res: SshExecResult, name: string) =>
  res.stdout.match(new RegExp(`^NX_${name}:(.*)$`, 'm'))?.[1].trim() || '';

/** The app's variables: database bindings first, then its own values, which win. */
export async function resolveAppEnv(app: NxApplication) {
  const [variables, bindings] = await Promise.all([
    repos.envVariables.listAll({ applicationId: app.id }),
    repos.dbBindings.listAll({ applicationId: app.id }),
  ]);
  const all: Record<string, string> = {};
  const buildOnly: Record<string, string> = {};
  const secrets: string[] = [];
  for (const b of bindings) {
    const conn = await repos.dbConnections.getById(b.connectionId);
    if (!conn) throw new Error(`${b.envKey} is bound to a database connection that no longer exists`);
    all[b.envKey] = bindingValue(conn, b.bindingType);
    if (!['host', 'port', 'user', 'database', 'supabase_url'].includes(b.bindingType)) secrets.push(all[b.envKey]);
  }
  for (const v of variables) {
    const value = decryptVaultSecret(v.valueEnc);
    if (v.valueEnc && !value) throw new Error(`${v.key} could not be decrypted. Save its value again.`);
    all[v.key] = value;
    if (v.isBuildTime) buildOnly[v.key] = value;
    if (v.isSecret) secrets.push(value);
  }
  return { all, buildOnly, secrets };
}

/** Runs one queued deployment from start to finish. Problems are recorded, not thrown. */
export async function runDeployment(deploymentId: string, signal: AbortSignal): Promise<void> {
  const startedAt = new Date();
  const dep = await repos.deployments.updateOneWhere(
    { id: deploymentId, status: 'queued' },
    { status: 'running', currentStage: 'preflight', startedAt: startedAt.toISOString() }
  );
  if (!dep) return; // Cancelled before it started.
  const app = await repos.applications.getById(dep.applicationId);
  const log = new DeployLog(dep.id);
  const finish = async (updates: Partial<NxDeployment>) => {
    await log.close();
    await repos.deployments.updateById(dep.id, {
      ...updates,
      finishedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt.getTime(),
    });
  };

  if (!app) {
    await finish({ status: 'failed', errorSummary: 'The application was deleted' });
    await releaseDeploymentLock(dep.applicationId, dep.id);
    return;
  }

  let succeeded = false;
  try {
    const release = await deploy(dep, app, log, signal);
    succeeded = true;
    log.write('success', `Release ${release.id} is live`);
    await finish({
      status: 'succeeded',
      currentStage: 'succeeded',
      progress: 100,
      releaseId: release.id,
      commitSha: release.commitSha,
    });
  } catch (err: any) {
    const message = log.clean(err?.message || 'Deployment failed');
    log.write('error', signal.aborted ? 'Cancelled' : message);
    await finish(signal.aborted ? { status: 'cancelled' } : { status: 'failed', errorSummary: message.slice(0, 500) });
    const fresh = (await repos.applications.getById(app.id)) || app;
    await repos.applications.updateById(app.id, {
      status: fresh.currentReleaseId || fresh.imported || signal.aborted ? restingStatus(fresh) : 'failed',
      updatedAt: new Date().toISOString(),
    });
  } finally {
    await releaseDeploymentLock(app.id, dep.id);
  }

  if (!signal.aborted) {
    await dispatchNotification({
      trigger: succeeded ? 'deployment_succeeded' : 'deployment_failed',
      title: `${app.name}: deployment ${succeeded ? 'succeeded' : 'failed'}`,
      message: `${dep.trigger.replace('_', ' ')} of ${dep.branch} by ${dep.triggeredBy}`,
      severity: succeeded ? 'success' : 'critical',
    });
  }
  await queueMissedPush(app.id, dep).catch((err) => console.error(`[deploy] pending push not queued: ${err.message}`));
}

/** Deploys a commit that was pushed while this deployment was running. */
async function queueMissedPush(appId: string, finished: NxDeployment): Promise<void> {
  const app = await repos.applications.getById(appId);
  if (!app?.pendingCommitSha || app.pendingCommitSha === finished.commitSha || !app.repositoryId) return;
  if (finished.trigger === 'rollback') return;
  const seen = await repos.deployments.findOne({ applicationId: appId, commitSha: app.pendingCommitSha });
  if (seen || (await autoDeployBlockedBy(app, await repos.repositories.getById(app.repositoryId)))) return;
  await queueApplicationDeployment({
    app,
    trigger: 'github_push',
    triggeredBy: 'github: pushed during a deployment',
    commitSha: app.pendingCommitSha,
    commitMessage: app.pendingCommitMsg,
  });
}

async function deploy(dep: NxDeployment, appInput: NxApplication, log: DeployLog, signal: AbortSignal): Promise<NxRelease> {
  let app = appInput;
  let live = false; // Once true, cancelling is ignored: activation must finish or be undone.
  const enter = async (stage: DeploymentStage, title: string) => {
    if (signal.aborted && !live) throw new Error('Cancelled');
    log.setStage(stage);
    log.write('info', title);
    const progress = Math.round((DEPLOYMENT_STAGES.indexOf(stage) / DEPLOYMENT_STAGES.indexOf('succeeded')) * 100);
    await repos.deployments.updateById(dep.id, { currentStage: stage, progress });
  };

  const kind = sh.appKind(app);
  const base = sh.appBaseDir(app);
  const isRollback = dep.trigger === 'rollback';
  const target = isRollback ? await repos.releases.getById(dep.targetReleaseId || '') : null;
  if (isRollback && !target) throw new Error('The release to roll back to no longer exists');
  const releaseId = target?.id || genId('rel');
  const { server, cred } = await getServerAccess(app.serverId);
  const env = await resolveAppEnv(app);
  const repo = app.repositoryId ? await repos.repositories.getById(app.repositoryId) : null;
  const integration = repo ? await repos.gitIntegrations.getById(repo.integrationId) : null;
  const token = decryptVaultSecret(integration?.tokenEnc);
  log.hide(token, ...env.secrets);

  await enter('preflight', `Connecting to ${server.name}`);
  const session = await SshSession.open(server, cred);
  try {
    const asRoot = (await session.exec('id -u')).stdout.trim() === '0';
    // Repository code never runs as root. An imported app stays with the user that runs its PM2.
    const appUser =
      asRoot && !app.imported
        ? assertSafeIdentifier((await getPlatformSettings()).defaultDeployUser, 'deploy user')
        : server.sshUsername || 'root';
    const switchUser = asRoot && appUser !== 'root';

    const run = async (
      script: string,
      opts: { as: 'app' | 'admin'; timeoutMs?: number; quiet?: boolean } = { as: 'app' }
    ): Promise<SshExecResult> => {
      const shell = opts.as === 'app' && switchUser ? `runuser -l ${appUser} -s /bin/bash -c 'bash -s'` : 'bash -s';
      let lastError = '';
      const res = await session.script(
        script,
        {
          timeoutMs: opts.timeoutMs || 3 * MINUTE,
          signal: live ? undefined : signal,
          onLine: (line) => {
            if (line.startsWith('ERROR: ')) lastError = line.slice(7);
            if (!opts.quiet && line.trim() && !line.startsWith('NX_')) log.line(line);
          },
        },
        shell
      );
      if (res.code !== 0) throw new Error(lastError || `The command stopped with exit code ${res.code ?? res.signal}`);
      return res;
    };
    const admin = { as: 'admin' as const };

    const checked = await run(sh.preflightScript(app, kind, base, appUser, !isRollback), admin);
    const previous = marker(checked, 'PREV').replace(/^releases\//, '');

    let commitSha = target?.commitSha;
    if (!isRollback) {
      if (!repo) throw new Error('The linked Git repository no longer exists');
      await enter('checkout', `Fetching ${repo.fullName} (${dep.branch})`);
      const out = await run(
        sh.checkoutScript({
          base,
          release: releaseId,
          cloneUrl: repo.cloneUrl,
          branch: dep.branch,
          commitSha: dep.commitSha,
          token,
        }),
        { as: 'app', timeoutMs: 10 * MINUTE }
      );
      commitSha = marker(out, 'SHA');
      await repos.deployments.updateById(dep.id, { commitSha, commitMessage: marker(out, 'MSG') });
      log.write('info', `Commit ${commitSha.slice(0, 7)}: ${marker(out, 'MSG')}`);

      const docker = sh.usesDocker(kind);
      if (app.installCommand.trim() && !docker) {
        await enter('install', app.installCommand);
        await run(sh.installScript(app, base, releaseId, env.buildOnly), { as: 'app', timeoutMs: 20 * MINUTE });
      }
      await enter('env_prep', `Writing ${Object.keys(env.all).length} environment variables`);
      await run(sh.envScript(app, kind, base, releaseId, env.all));
      if (docker) {
        await enter('build', 'Building the image');
        await run(sh.dockerBuildScript(app, base, releaseId), { as: 'admin', timeoutMs: 30 * MINUTE });
      } else if (app.buildCommand.trim()) {
        await enter('build', app.buildCommand);
        await run(sh.commandScript(app, base, releaseId, app.buildCommand), { as: 'app', timeoutMs: 30 * MINUTE });
      }
      if (app.migrateCommand?.trim() && !docker) {
        await enter('migrate', app.migrateCommand);
        await run(sh.commandScript(app, base, releaseId, app.migrateCommand), { as: 'app', timeoutMs: 10 * MINUTE });
      }
    } else if ((await repos.releases.findOne({ applicationId: app.id, isCurrent: true }))?.hasSchemaMigration) {
      log.write('warn', 'The current release changed the database schema. A rollback does not undo that.');
    }

    if (sh.usesPort(kind)) {
      await enter('port_alloc', 'Checking the port');
      const listening = await run(`${sh.prelude()}\nss -ltnH | awk '{print $4}' | sed 's/.*://'`, { as: 'admin', quiet: true });
      app = await ensurePort(app, new Set(listening.stdout.split('\n').map(Number).filter(Boolean)), Boolean(previous));
      log.write('info', `Using port ${app.port} on 127.0.0.1`);
    }

    const servesDomain = Boolean(app.domain && app.webServer !== 'none' && kind !== 'files');
    let config = '';
    let certDir = '';
    if (servesDomain) {
      await enter('config_gen', `Preparing the ${app.webServer} site for ${app.domain}`);
      const probe = await run(sh.webProbeScript(app), admin);
      certDir = marker(probe, 'CERT');
      config = sh.vhostFor(app, kind, base, { phpSocket: marker(probe, 'PHP') || undefined, certDir: certDir || undefined });
    }

    if (!isRollback) {
      await enter('candidate_prep', 'Checking the new release before it goes live');
      await run(sh.candidateScript(app, kind, base, releaseId), { as: sh.usesDocker(kind) ? 'admin' : 'app' });
    }

    await enter('runtime_start', 'Switching to the new release');
    const starter = { as: sh.usesDocker(kind) ? ('admin' as const) : ('app' as const) };
    live = true;
    let siteInstalled = false;
    try {
      if (servesDomain) {
        await run(sh.installVhostScript(app, config), admin);
        siteInstalled = true;
      }
      if (kind === 'php') await run(sh.phpPermissionsScript(app, base, releaseId), admin);
      await run(sh.switchScript(base, releaseId));
      await run(sh.startScript(app, kind, base, releaseId), starter);
      if (servesDomain) await run(sh.reloadWebServerScript(app.webServer), admin);
      await enter('health_check', 'Checking the live site');
      await run(sh.healthScript(app, kind));
    } catch (err: any) {
      log.write('error', err.message);
      log.write('warn', previous ? `Restoring the previous release ${previous}` : 'Undoing the first activation');
      const undo: Array<() => Promise<unknown>> = [
        ...(siteInstalled ? [() => run(sh.restoreVhostScript(app), admin)] : []),
        ...(previous
          ? [() => run(sh.switchScript(base, previous)), () => run(sh.startScript(app, kind, base, previous), starter)]
          : [() => run(sh.undoFirstStartScript(app, kind, base), starter)]),
        ...(servesDomain ? [() => run(sh.reloadWebServerScript(app.webServer), admin)] : []),
      ];
      let undone = true;
      for (const step of undo) {
        await step().catch((e) => {
          undone = false;
          log.write('error', `Could not undo a step: ${e.message}`);
        });
      }
      if (undone && previous) log.write('info', 'The previous release is serving again');
      throw err;
    }

    await enter('publish', 'Recording the release');
    const release = await recordRelease(app, dep, {
      id: releaseId,
      commitSha,
      releasePath: `${base}/releases/${releaseId}`,
      publicPath: kind === 'static' || kind === 'php' ? `${base}/current${sh.publicSubdir(app, kind)}` : undefined,
      existing: Boolean(target),
    });

    // From here on the site is live, so nothing below may fail the deployment.
    const optional = async (what: string, fn: () => Promise<unknown>) => {
      await fn().catch((err) => log.write('warn', `${what}: ${err.message}`));
    };
    if (kind === 'process') await optional('PM2 boot setup', () => run(sh.pm2StartupScript(app, appUser), admin));
    await optional('Cleaning up old releases', async () => {
      const releases = await repos.releases.list({ applicationId: app.id }, { limit: 100, sort: { createdAt: -1 } });
      const keep = releases.filter((r, i) => i < sh.KEEP_RELEASES || r.isCurrent).map((r) => r.id);
      await run(sh.pruneScript(app, kind, base, keep), admin);
      await repos.releases.deleteMany({ applicationId: app.id, id: { $nin: keep } });
    });
    if (servesDomain) {
      await optional('DNS check', async () => {
        const addresses = await dns.resolve4(app.domain as string).catch(() => [] as string[]);
        if (addresses.includes(server.publicIp)) log.write('info', `${app.domain} points to this server`);
        else {
          log.write(
            'warn',
            `${app.domain} resolves to ${addresses.join(', ') || 'nothing'}, not ${server.publicIp}. ` +
              'Add an A record, or ignore this if Cloudflare proxies the domain.'
          );
        }
      });
      if (!certDir) log.write('warn', `${app.domain} has no certificate yet. Issue one under Admin > SSL.`);
    }
    return release;
  } finally {
    session.close();
  }
}

async function ensurePort(app: NxApplication, busy: Set<number>, hasPrevious: boolean): Promise<NxApplication> {
  const serverId = app.serverId as string;
  if (app.port) {
    // The app itself is what listens on its port once it has been deployed or imported.
    if (app.imported && !app.currentReleaseId && !app.pm2Name && busy.has(app.port)) {
      throw new Error(`Port ${app.port} belongs to a process that NexDeploy cannot stop. Set its PM2 name in the app settings.`);
    }
    if (hasPrevious || app.imported || !busy.has(app.port)) {
      await reservePort({ serverId, applicationId: app.id, label: app.name, port: app.port });
      return app;
    }
    const mine = await repos.portReservations.findOne({ serverId, port: app.port, applicationId: app.id });
    if (mine?.source !== 'auto') throw new Error(`Port ${app.port} is already in use on this server. Choose another port.`);
    await repos.portReservations.deleteById(mine.id);
  }
  const port = await reservePort({ serverId, applicationId: app.id, label: app.name, busy });
  return (await repos.applications.updateById(app.id, { port })) || { ...app, port };
}

async function recordRelease(
  app: NxApplication,
  dep: NxDeployment,
  r: { id: string; commitSha?: string; releasePath: string; publicPath?: string; existing: boolean }
): Promise<NxRelease> {
  for (const old of await repos.releases.listAll({ applicationId: app.id, isCurrent: true })) {
    if (old.id !== r.id) await repos.releases.updateById(old.id, { isCurrent: false });
  }
  const release = r.existing
    ? ((await repos.releases.updateById(r.id, { isCurrent: true })) as NxRelease)
    : await repos.releases.insert({
        id: r.id,
        orgId: app.orgId,
        applicationId: app.id,
        deploymentId: dep.id,
        serverId: app.serverId,
        commitSha: r.commitSha,
        releasePath: r.releasePath,
        publicPath: r.publicPath,
        isCurrent: true,
        hasSchemaMigration: Boolean(app.migrateCommand?.trim()),
        createdAt: new Date().toISOString(),
      });
  await repos.applications.updateById(app.id, {
    status: 'running',
    currentReleaseId: r.id,
    lastDeployedCommitSha: r.commitSha,
    updatedAt: new Date().toISOString(),
  });
  // A branch deployment includes everything pushed before it started, so nothing older is pending.
  const covered = dep.commitSha || (dep.trigger !== 'rollback' ? app.pendingCommitSha : undefined);
  for (const sha of [covered, dep.trigger !== 'rollback' ? r.commitSha : undefined]) {
    if (sha) {
      await repos.applications.updateOneWhere(
        { id: app.id, pendingCommitSha: sha },
        { pendingCommitSha: undefined, pendingCommitMsg: undefined }
      );
    }
  }
  return release;
}

/** Runs a maintenance script, such as a restart, as the user that owns the app's process. */
export async function runAsAppUser(app: NxApplication, script: string, timeoutMs = MINUTE): Promise<SshExecResult> {
  const { server, cred } = await getServerAccess(app.serverId);
  const session = await SshSession.open(server, cred);
  try {
    const asRoot = (await session.exec('id -u')).stdout.trim() === '0';
    const user = (await getPlatformSettings()).defaultDeployUser;
    const shell =
      asRoot && !app.imported && !sh.usesDocker(sh.appKind(app))
        ? `runuser -l ${shellQuote(assertSafeIdentifier(user, 'deploy user'))} -s /bin/bash -c 'bash -s'`
        : 'bash -s';
    return await session.script(script, { timeoutMs }, shell);
  } finally {
    session.close();
  }
}
