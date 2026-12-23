import { repos, DEFAULT_ORG_ID, genId } from '../mongo/repositories';
import { getPlatformSettings } from '../branding';
import { enqueueJob } from './job-queue';
import type { DeploymentStage, NxApplication, NxDeployment, NxDeploymentLog, NxRepository } from './types';

/** Longer than the longest allowed deployment, so a live one never loses its lock. */
const LOCK_MS = 2 * 60 * 60 * 1000;

export class DeployRequestError extends Error {}

export async function appendDeploymentLog(
  deploymentId: string,
  seq: number,
  stage: DeploymentStage,
  level: NxDeploymentLog['level'],
  message: string
): Promise<void> {
  const now = new Date();
  await repos.deploymentLogs.insert({
    id: genId('dlog'),
    deploymentId,
    seq,
    stage,
    level,
    message,
    createdAt: now.toISOString(),
    createdAtDate: now,
  });
}

/** One deployment per application at a time. Returns false while another one holds the lock. */
export async function acquireDeploymentLock(applicationId: string, deploymentId: string): Promise<boolean> {
  const expiresAtDate = new Date(Date.now() + LOCK_MS);
  try {
    await repos.deploymentLocks.insert({
      id: genId('lock'),
      applicationId,
      deploymentId,
      expiresAtDate,
      createdAt: new Date().toISOString(),
    });
    return true;
  } catch (err: any) {
    if (err?.code !== 11000) throw err;
    const taken = await repos.deploymentLocks.updateOneWhere(
      { applicationId, expiresAtDate: { $lt: new Date() } },
      { deploymentId, expiresAtDate }
    );
    return Boolean(taken);
  }
}

/** Releases the lock only if this deployment still holds it. */
export async function releaseDeploymentLock(applicationId: string, deploymentId: string): Promise<void> {
  await repos.deploymentLocks.deleteMany({ applicationId, deploymentId });
}

/** Why a push would not deploy this app by itself, or null when auto-deploy is on at every level. */
export async function autoDeployBlockedBy(app: NxApplication, repo: NxRepository | null): Promise<string | null> {
  const settings = await getPlatformSettings();
  if (!settings.globalAutoDeployEnabled) return 'platform settings';
  if (!repo?.autoDeployEnabled) return 'the repository';
  const [project, env] = await Promise.all([
    repos.projects.getById(app.projectId),
    repos.environments.getById(app.environmentId),
  ]);
  if (!project?.autoDeployEnabled) return 'the project';
  if (!env?.autoDeployEnabled) return 'the environment';
  if (!app.autoDeployEnabled) return 'the application';
  return null;
}

function setApp(app: NxApplication, updates: Partial<NxApplication>) {
  return repos.applications.updateById(app.id, { ...updates, updatedAt: new Date().toISOString() });
}

/** What the app's status should be when no deployment is running. */
export function restingStatus(app: NxApplication): NxApplication['status'] {
  if (!app.serverId) return 'unassigned';
  return app.currentReleaseId || app.imported ? 'running' : 'stopped';
}

async function start(app: NxApplication, deployment: NxDeployment): Promise<void> {
  await enqueueJob('deploy', { deploymentId: deployment.id, applicationId: app.id }, { priority: 10, maxAttempts: 1 });
  await setApp(app, { status: 'deploying' });
}

/**
 * Creates a deployment and queues it for the worker. Returns `locked: true` and no deployment while
 * another one is running. Pushes to an environment that requires approval wait for an admin.
 */
export async function queueApplicationDeployment(params: {
  app: NxApplication;
  trigger: NxDeployment['trigger'];
  triggeredBy: string;
  branch?: string;
  commitSha?: string;
  commitMessage?: string;
  targetReleaseId?: string;
}): Promise<{ deployment: NxDeployment | null; locked: boolean }> {
  const { app, trigger, triggeredBy } = params;
  if (app.status === 'suspended') throw new DeployRequestError('This app is suspended. Resume it before deploying.');
  if (!app.serverId) throw new DeployRequestError('Assign a VPS server to this app before deploying.');
  const isRollback = trigger === 'rollback';
  if (!isRollback && !app.repositoryId) {
    throw new DeployRequestError('Link a Git repository to this app before deploying.');
  }

  let targetReleaseId: string | undefined;
  if (isRollback) {
    const releases = await repos.releases.list({ applicationId: app.id }, { limit: 20, sort: { createdAt: -1 } });
    const target = params.targetReleaseId
      ? releases.find((r) => r.id === params.targetReleaseId)
      : releases[releases.findIndex((r) => r.isCurrent) + 1];
    if (!target || target.isCurrent) throw new DeployRequestError('There is no earlier release to roll back to.');
    targetReleaseId = target.id;
  }

  let needsApproval = false;
  if (trigger === 'github_push') {
    const [settings, env] = await Promise.all([getPlatformSettings(), repos.environments.getById(app.environmentId)]);
    needsApproval = Boolean(settings.requireProdDeployApproval && env?.requireApproval);
  }

  const id = genId('dep');
  if (!needsApproval && !(await acquireDeploymentLock(app.id, id))) return { deployment: null, locked: true };
  try {
    if (needsApproval) {
      // Only the newest push matters.
      for (const old of await repos.deployments.listAll({ applicationId: app.id, status: 'awaiting_approval' })) {
        await repos.deployments.updateOneWhere(
          { id: old.id, status: 'awaiting_approval' },
          { status: 'cancelled', errorSummary: 'Replaced by a newer push', finishedAt: new Date().toISOString() }
        );
      }
    }
    const deployment = await repos.deployments.insert({
      id,
      orgId: DEFAULT_ORG_ID,
      projectId: app.projectId,
      applicationId: app.id,
      serverId: app.serverId,
      trigger,
      branch: params.branch || app.branch || 'main',
      commitSha: params.commitSha,
      commitMessage: params.commitMessage,
      targetReleaseId,
      status: needsApproval ? 'awaiting_approval' : 'queued',
      currentStage: 'queued',
      progress: 0,
      triggeredBy,
      createdAt: new Date().toISOString(),
    });
    await appendDeploymentLog(
      id,
      1,
      'queued',
      'info',
      `${needsApproval ? 'Waiting for approval' : 'Queued'}: ${app.name}, ${trigger.replace('_', ' ')} by ${triggeredBy}`
    );
    if (!needsApproval) await start(app, deployment);
    return { deployment, locked: false };
  } catch (err) {
    await releaseDeploymentLock(app.id, id);
    throw err;
  }
}

export async function approveDeployment(deploymentId: string, approvedBy: string): Promise<NxDeployment> {
  const dep = await repos.deployments.getById(deploymentId);
  const app = dep && (await repos.applications.getById(dep.applicationId));
  if (!dep || !app) throw new DeployRequestError('Deployment not found');
  if (!(await acquireDeploymentLock(app.id, dep.id))) {
    throw new DeployRequestError('Another deployment of this app is running. Approve this one when it finishes.');
  }
  const queued = await repos.deployments.updateOneWhere({ id: dep.id, status: 'awaiting_approval' }, { status: 'queued' });
  if (!queued) {
    await releaseDeploymentLock(app.id, dep.id);
    throw new DeployRequestError('This deployment is no longer waiting for approval');
  }
  await appendDeploymentLog(dep.id, 2, 'queued', 'info', `Approved by ${approvedBy}`);
  await start(app, queued);
  return queued;
}

/** Cancels a waiting deployment at once. A running one stops at the next safe point. */
export async function cancelDeployment(deploymentId: string): Promise<NxDeployment> {
  const now = new Date().toISOString();
  const cancelled = await repos.deployments.updateOneWhere(
    { id: deploymentId, status: { $in: ['queued', 'awaiting_approval'] } },
    { status: 'cancelled', finishedAt: now }
  );
  if (cancelled) {
    const app = await repos.applications.getById(cancelled.applicationId);
    if (app?.status === 'deploying') await setApp(app, { status: restingStatus(app) });
    await releaseDeploymentLock(cancelled.applicationId, deploymentId);
    return cancelled;
  }
  const running = await repos.deployments.updateOneWhere({ id: deploymentId, status: 'running' }, { cancelRequested: true });
  if (!running) throw new DeployRequestError('This deployment has already finished');
  return running;
}

/** Closes a deployment whose worker disappeared. It is not rerun, because it may have gone live already. */
export async function failInterruptedDeployment(deploymentId: string): Promise<void> {
  const dep = await repos.deployments.updateOneWhere(
    { id: deploymentId, status: { $in: ['queued', 'running'] } },
    {
      status: 'failed',
      errorSummary: 'The worker stopped during this deployment. Check the site, then deploy again.',
      finishedAt: new Date().toISOString(),
    }
  );
  if (!dep) return;
  await releaseDeploymentLock(dep.applicationId, dep.id);
  const app = await repos.applications.getById(dep.applicationId);
  if (app?.status === 'deploying') await setApp(app, { status: app.currentReleaseId ? 'running' : 'failed' });
}
