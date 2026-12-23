import { repos, DEFAULT_ORG_ID } from '@/lib/mongo/repositories';
import { adminRoute, ApiError, notFound } from '@/lib/nexdeploy/admin-route';
import { createApplication, parseDotenv, setEnvVariable, updateApplication } from '@/lib/nexdeploy/app-service';
import { decryptVaultSecret, maskSecret } from '@/lib/nexdeploy/crypto';
import * as sh from '@/lib/nexdeploy/deploy-scripts';
import { appLogs, controlApp, removeAppFromServer, setAppSuspended } from '@/lib/nexdeploy/server-ops';
import type { NxApplication } from '@/lib/nexdeploy/types';

async function previewVhost(app: NxApplication): Promise<string> {
  if (!app.domain || app.webServer === 'none') return '';
  try {
    const kind = sh.appKind(app);
    if (sh.usesPort(kind) && !app.port) return 'The port is chosen when a server is assigned.';
    const cert = await repos.sslCertificates.findOne({ domain: app.domain, serverId: app.serverId });
    return sh.vhostFor(app, kind, sh.appBaseDir(app), {
      phpSocket: '/run/php/php-fpm.sock',
      certDir: cert?.certPath,
    });
  } catch (err: any) {
    return `Not ready: ${err.message}`;
  }
}

export const GET = adminRoute('deploy', async ({ query }) => {
  const id = query.get('id');
  if (id) {
    const app = await repos.applications.getById(id);
    if (!app) throw notFound('Application');
    const [variables, bindings, releases] = await Promise.all([
      repos.envVariables.listAll({ applicationId: id }, { key: 1 }),
      repos.dbBindings.listAll({ applicationId: id }),
      repos.releases.list({ applicationId: id }, { limit: 20, sort: { createdAt: -1 } }),
    ]);
    return {
      app,
      envVariables: variables.map(({ valueEnc, ...v }) => {
        const value = decryptVaultSecret(valueEnc);
        return { ...v, valueMasked: v.isSecret ? maskSecret(value) : value };
      }),
      bindings,
      releases,
      vhostPreview: await previewVhost(app),
    };
  }
  const projectId = query.get('projectId');
  const [applications, ports] = await Promise.all([
    repos.applications.listAll({ orgId: DEFAULT_ORG_ID, ...(projectId ? { projectId } : {}) }, { createdAt: -1 }),
    repos.portReservations.listAll({ orgId: DEFAULT_ORG_ID }),
  ]);
  return { applications, ports };
});

export const POST = adminRoute('deploy', async ({ body, session, audit }) => {
  if (!body.action || body.action === 'create') {
    const app = await createApplication(body);
    await audit('app.created', `Created ${app.framework} app ${app.name}${app.port ? ` on port ${app.port}` : ''}`, app.id);
    return { app };
  }

  const app = await repos.applications.getById(body.applicationId);
  if (!app) throw notFound('Application');
  switch (body.action) {
    case 'set_env': {
      const envVar = await setEnvVariable(app, body, session.name);
      await audit('app.env_set', `Set ${envVar.key} on ${app.name}`, app.id);
      return { envVar };
    }
    case 'import_env': {
      const entries = Object.entries(parseDotenv(String(body.text || '').slice(0, 200_000)));
      if (entries.length === 0) throw new ApiError('No KEY=value lines were found');
      for (const [key, value] of entries) await setEnvVariable(app, { key, value }, session.name);
      await audit('app.env_imported', `Imported ${entries.length} variables into ${app.name}`, app.id);
      return { count: entries.length };
    }
    case 'delete_env': {
      const variable = await repos.envVariables.getById(body.variableId);
      if (!variable || variable.applicationId !== app.id) throw notFound('Variable');
      await repos.envVariables.deleteById(variable.id);
      await audit('app.env_deleted', `Deleted ${variable.key} from ${app.name}`, app.id);
      return {};
    }
    case 'start':
    case 'stop':
    case 'restart': {
      if (app.status === 'deploying') throw new ApiError('Wait until the running deployment finishes', 409);
      if (app.status === 'suspended') throw new ApiError('Resume this app first', 409);
      const updated = await controlApp(app, body.action);
      await audit(`app.${body.action}`, `${body.action} ${app.name}`, app.id);
      return { app: updated };
    }
    case 'suspend':
    case 'resume': {
      if (app.status === 'deploying') throw new ApiError('Wait until the running deployment finishes', 409);
      const updated = await setAppSuspended(app, body.action === 'suspend');
      await audit(`app.${body.action}`, `${body.action} ${app.name}`, app.id);
      return { app: updated };
    }
    case 'logs':
      return { logs: await appLogs(app, Number(body.lines) || 200) };
    default:
      throw new ApiError('Unknown action');
  }
});

export const PATCH = adminRoute('deploy', async ({ body, audit }) => {
  const { id, ...changes } = body;
  const app = await updateApplication(id, changes);
  await audit('app.updated', `Changed ${Object.keys(changes).join(', ')} of ${app.name}`, app.id);
  return { app };
});

export const DELETE = adminRoute('deploy', async ({ query, audit }) => {
  const app = await repos.applications.getById(query.get('id') || '');
  if (!app) throw notFound('Application');
  if (app.status === 'deploying') throw new ApiError('Cancel the running deployment first', 409);
  // `force` removes only the record, for servers that no longer exist.
  if (query.get('force') !== '1') {
    await removeAppFromServer(app).catch((err) => {
      throw new ApiError(`The app could not be removed from its server: ${err.message}`, 502);
    });
  }
  for (const repo of [repos.portReservations, repos.envVariables, repos.dbBindings, repos.releases] as any[]) {
    await repo.deleteMany({ applicationId: app.id });
  }
  await repos.serviceDependencies.deleteMany({ $or: [{ sourceAppId: app.id }, { targetAppId: app.id }] });
  await repos.applications.deleteById(app.id);
  await audit('app.deleted', `Deleted ${app.name}. Its files stay on the server.`, app.id);
  return {};
});
