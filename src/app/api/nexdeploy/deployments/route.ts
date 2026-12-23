import { repos, DEFAULT_ORG_ID } from '@/lib/mongo/repositories';
import { adminRoute, ApiError, notFound } from '@/lib/nexdeploy/admin-route';
import { approveDeployment, cancelDeployment, queueApplicationDeployment } from '@/lib/nexdeploy/deployment-engine';

export const GET = adminRoute('deploy', async ({ query }) => {
  const id = query.get('id');
  if (id) {
    const deployment = await repos.deployments.getById(id);
    if (!deployment) throw notFound('Deployment');
    // `after` lets the log viewer fetch only new entries.
    const after = Number(query.get('after')) || 0;
    const logs = await repos.deploymentLogs.listAll({ deploymentId: id, seq: { $gt: after } }, { seq: 1 });
    return { deployment, logs };
  }
  const applicationId = query.get('applicationId');
  const [deployments, applications, releases] = await Promise.all([
    repos.deployments.list(
      { orgId: DEFAULT_ORG_ID, ...(applicationId ? { applicationId } : {}) },
      { limit: 100, sort: { createdAt: -1 } }
    ),
    repos.applications.listAll({ orgId: DEFAULT_ORG_ID }),
    repos.releases.listAll({ orgId: DEFAULT_ORG_ID }, { createdAt: -1 }),
  ]);
  return { deployments, applications, releases };
});

export const POST = adminRoute('deploy', async ({ body, session, audit }) => {
  const action = body.action || 'deploy';
  if (action === 'cancel') {
    const deployment = await cancelDeployment(body.deploymentId);
    await audit('deployment.cancelled', `Cancelled ${deployment.id}`, deployment.applicationId);
    return { deployment };
  }
  if (action === 'approve') {
    const deployment = await approveDeployment(body.deploymentId, session.name);
    await audit('deployment.approved', `Approved ${deployment.id}`, deployment.applicationId);
    return { deployment };
  }
  if (!['deploy', 'retry', 'rollback'].includes(action)) throw new ApiError('Unknown action');

  const app = await repos.applications.getById(body.applicationId);
  if (!app) throw notFound('Application');
  if (body.commitSha && !/^[0-9a-f]{40}$/.test(body.commitSha)) throw new ApiError('Give the full 40-character commit SHA');
  const failed = action === 'retry' && body.deploymentId ? await repos.deployments.getById(body.deploymentId) : null;
  const source = failed?.applicationId === app.id ? failed : null;
  if (source?.trigger === 'rollback') throw new ApiError('Start the rollback again instead of retrying it');
  const { deployment } = await queueApplicationDeployment({
    app,
    trigger: action === 'deploy' ? 'manual' : action,
    triggeredBy: session.name,
    branch: body.branch || source?.branch,
    commitSha: body.commitSha || source?.commitSha,
    commitMessage: source?.commitMessage,
    targetReleaseId: body.targetReleaseId,
  });
  if (!deployment) throw new ApiError('Another deployment of this app is already running', 409);
  await audit(`deployment.${action}`, `Started ${action} ${deployment.id} of ${app.name}`, app.id);
  return { deployment };
});
