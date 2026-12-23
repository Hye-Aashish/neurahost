import { repos, DEFAULT_ORG_ID, genId } from '../mongo/repositories';
import type { NxJob } from './types';

/** A worker renews its claim well within this time. A job past it belonged to a worker that died. */
export const LEASE_MS = 60_000;

export async function enqueueJob(
  type: NxJob['type'],
  payload: Record<string, any>,
  opts: { priority?: number; maxAttempts?: number; runAt?: Date } = {}
): Promise<NxJob> {
  const now = new Date().toISOString();
  return repos.jobs.insert({
    id: genId('job'),
    orgId: DEFAULT_ORG_ID,
    type,
    payload,
    status: 'pending',
    priority: opts.priority ?? 1,
    attempts: 0,
    maxAttempts: opts.maxAttempts ?? 3,
    runAt: opts.runAt || new Date(),
    createdAt: now,
    updatedAt: now,
  });
}

export async function claimNextJob(): Promise<NxJob | null> {
  const now = new Date();
  return repos.jobs.updateOneWhere(
    { status: 'pending', runAt: { $lte: now } },
    {
      status: 'running',
      claimId: genId('claim'),
      lockUntil: new Date(now.getTime() + LEASE_MS),
      updatedAt: now.toISOString(),
    },
    { sort: { priority: -1, createdAt: 1 }, inc: { attempts: 1 } }
  );
}

/** Extends the claim. False means another worker or a recovery pass took the job away. */
export async function renewLease(job: NxJob): Promise<boolean> {
  const renewed = await repos.jobs.updateOneWhere(
    { id: job.id, status: 'running', claimId: job.claimId },
    { lockUntil: new Date(Date.now() + LEASE_MS) }
  );
  return Boolean(renewed);
}

/** Stores the result. A failed job is retried with a growing delay until its attempts run out. */
export async function finishJob(job: NxJob, result: { output?: string; error?: string }): Promise<void> {
  const retry = Boolean(result.error) && job.attempts < job.maxAttempts;
  await repos.jobs.updateOneWhere(
    { id: job.id, claimId: job.claimId },
    {
      status: !result.error ? 'completed' : retry ? 'pending' : 'failed',
      ...(retry ? { runAt: new Date(Date.now() + 30_000 * job.attempts) } : {}),
      lastError: result.error,
      output: result.output?.slice(-60_000),
      lockUntil: undefined,
      updatedAt: new Date().toISOString(),
    }
  );
}

/** Takes jobs away from dead workers. Those that must not run twice are returned as `dead`. */
export async function recoverExpiredJobs(): Promise<NxJob[]> {
  const dead: NxJob[] = [];
  for (const job of await repos.jobs.list({ status: 'running', lockUntil: { $lt: new Date() } }, { limit: 50 })) {
    const retry = job.attempts < job.maxAttempts;
    const taken = await repos.jobs.updateOneWhere(
      { id: job.id, status: 'running', claimId: job.claimId, lockUntil: { $lt: new Date() } },
      {
        status: retry ? 'pending' : 'dead',
        lastError: 'The worker stopped before this job finished',
        updatedAt: new Date().toISOString(),
      }
    );
    if (taken && !retry) dead.push(taken);
  }
  return dead;
}
