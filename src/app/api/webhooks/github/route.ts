import { NextResponse } from 'next/server';
import { repos, DEFAULT_ORG_ID, genId } from '@/lib/mongo/repositories';
import { decryptVaultSecret, verifyGithubWebhookSignature } from '@/lib/nexdeploy/crypto';
import { autoDeployBlockedBy, queueApplicationDeployment } from '@/lib/nexdeploy/deployment-engine';
import { resolveAffectedApplications } from '@/lib/nexdeploy/git-integrations';
import type { NxRepository, NxWebhookDelivery } from '@/lib/nexdeploy/types';

const MAX_BODY = 5 * 1024 * 1024;

const reply = (status: string, extra: Record<string, unknown> = {}) => NextResponse.json({ success: true, status, ...extra });

/** Receives GitHub push events, checks their signature and deploys the affected applications. */
export async function POST(req: Request) {
  const rawBody = await req.text();
  if (rawBody.length > MAX_BODY) return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  // The same repository may be linked through several accounts, each with its own secret.
  const fullName = payload?.repository?.full_name;
  const candidates = typeof fullName === 'string' ? await repos.repositories.listAll({ fullName }) : [];
  const signature = req.headers.get('x-hub-signature-256');
  const repo = candidates.find((r) => verifyGithubWebhookSignature(rawBody, signature, decryptVaultSecret(r.webhookSecretEnc)));
  // Unsigned requests are not stored, so nobody can fill the delivery log or block a real delivery.
  if (!repo) return NextResponse.json({ error: 'Unknown repository or invalid signature' }, { status: 401 });

  const event = req.headers.get('x-github-event') || 'unknown';
  if (repo.webhookStatus !== 'active') await repos.repositories.updateById(repo.id, { webhookStatus: 'active' });
  if (event === 'ping') return reply('ok');

  const ref = String(payload.ref || '');
  if (event !== 'push' || !ref.startsWith('refs/heads/') || payload.deleted) return reply('ignored', { event });

  const delivery: NxWebhookDelivery = {
    id: genId('whd'),
    orgId: DEFAULT_ORG_ID,
    repositoryId: repo.id,
    repoFullName: repo.fullName,
    deliveryId: req.headers.get('x-github-delivery') || genId('dlv'),
    event,
    branch: ref.slice('refs/heads/'.length),
    commitSha: String(payload.after || ''),
    changedFiles: [],
    affectedAppIds: [],
    triggeredDeploymentIds: [],
    status: 'ignored',
    receivedAt: new Date().toISOString(),
    receivedAtDate: new Date(),
  };
  // Stored before the work starts: the unique delivery ID stops a repeated delivery from deploying twice.
  try {
    await repos.webhookDeliveries.insert(delivery);
  } catch (err: any) {
    if (err?.code === 11000) return reply('duplicate');
    throw err;
  }
  try {
    const result = await handlePush(repo, delivery, payload);
    await repos.webhookDeliveries.updateById(delivery.id, result);
    return reply(result.status, {
      affectedApps: result.affectedAppIds.length,
      triggeredDeployments: result.triggeredDeploymentIds.length,
    });
  } catch (err: any) {
    // Forgetting the delivery lets GitHub's "Redeliver" button work.
    await repos.webhookDeliveries.deleteById(delivery.id);
    console.error(`[webhook] push to ${repo.fullName} failed: ${err?.message}`);
    return NextResponse.json({ error: 'The push could not be processed' }, { status: 500 });
  }
}

async function handlePush(repo: NxRepository, delivery: NxWebhookDelivery, payload: any) {
  const { branch, commitSha } = delivery;
  const commitMessage = String(payload.head_commit?.message || '').split('\n')[0].slice(0, 300);
  const files = new Set<string>();
  for (const c of payload.commits || []) {
    for (const f of [...(c.added || []), ...(c.modified || []), ...(c.removed || [])]) files.add(String(f));
  }
  // GitHub lists at most 2048 commits, and none for a force push. Then every app counts as affected.
  const complete = !payload.forced && !payload.created && (payload.commits?.length || 0) < 2048;
  const changedFiles = complete ? Array.from(files) : [];

  const now = new Date().toISOString();
  if (branch === repo.defaultBranch) {
    await repos.repositories.updateById(repo.id, { lastCommitSha: commitSha, lastCommitMessage: commitMessage, updatedAt: now });
  }
  const apps = await repos.applications.listAll({ repositoryId: repo.id, branch });
  const dependencies = await repos.serviceDependencies.listAll({ projectId: { $in: apps.map((a) => a.projectId) } });
  const affected = resolveAffectedApplications(apps, dependencies, changedFiles);

  const triggeredDeploymentIds: string[] = [];
  const reasons = new Set<string>();
  for (const app of affected) {
    await repos.applications.updateById(app.id, { pendingCommitSha: commitSha, pendingCommitMsg: commitMessage, updatedAt: now });
    const blockedBy = await autoDeployBlockedBy(app, repo);
    if (blockedBy) {
      reasons.add(`${app.name}: auto-deploy is off in ${blockedBy}`);
      continue;
    }
    try {
      const { deployment } = await queueApplicationDeployment({
        app,
        trigger: 'github_push',
        triggeredBy: `github: ${payload.pusher?.name || 'push'}`,
        branch,
        commitSha,
        commitMessage,
      });
      if (deployment) triggeredDeploymentIds.push(deployment.id);
      // The runner deploys the pending commit when the current deployment finishes.
      else reasons.add(`${app.name}: waits for the running deployment`);
    } catch (err: any) {
      reasons.add(`${app.name}: ${err.message}`);
    }
  }
  return {
    changedFiles: Array.from(files).slice(0, 300),
    affectedAppIds: affected.map((a) => a.id),
    triggeredDeploymentIds,
    status: (triggeredDeploymentIds.length ? 'processed' : affected.length ? 'pending_manual' : 'ignored') as NxWebhookDelivery['status'],
    reason: Array.from(reasons).join('; ') || (affected.length ? undefined : 'No application uses this branch and these files'),
  };
}
