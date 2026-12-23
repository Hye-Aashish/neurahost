import { repos, DEFAULT_ORG_ID, genId } from '@/lib/mongo/repositories';
import { AdminContext, adminRoute, ApiError, notFound } from '@/lib/nexdeploy/admin-route';
import { uniqueAppSlug } from '@/lib/nexdeploy/app-service';
import { enqueueJob } from '@/lib/nexdeploy/job-queue';
import { PortConflictError, reservePort } from '@/lib/nexdeploy/port-manager';
import { previewSetupPlan, selectPackages, SOFTWARE_CATALOG } from '@/lib/nexdeploy/setup-engine';
import { assertSafeDomain, getServerAccess, testSshConnection, withSession } from '@/lib/nexdeploy/ssh-engine';
import type { NxServer, NxServerInventory } from '@/lib/nexdeploy/types';
import { discoverServer } from '@/lib/nexdeploy/worker';

type Params = { id: string };
type Suggestion = NxServerInventory['suggestions'][number];

export const GET = adminRoute<Params>('server', async (_ctx, { id }) => {
  const server = await repos.servers.getById(id);
  if (!server) throw notFound('Server');
  const latestInventory = await repos.serverInventory.findOne({ serverId: id }, undefined, { scannedAt: -1 });
  return {
    server,
    latestInventory,
    softwareCatalog: SOFTWARE_CATALOG.map(({ buildInstallCmd, checkCmd, ...p }) => p),
  };
});

/** Records an existing site as an application. Nothing changes on the server. */
async function importSite(server: NxServer, item: Suggestion): Promise<boolean> {
  const domain = item.domain ? assertSafeDomain(item.domain) : undefined;
  const name = domain || item.suggestedName;
  if (await repos.applications.findOne(domain ? { domain } : { serverId: server.id, name })) return false;
  const now = new Date().toISOString();
  const slug = await uniqueAppSlug(name);
  const project = await repos.projects.insert({
    id: genId('proj'),
    orgId: DEFAULT_ORG_ID,
    name,
    slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
    description: `Imported from ${server.name}`,
    autoDeployEnabled: false,
    tags: ['imported'],
    createdAt: now,
    updatedAt: now,
  });
  const environment = await repos.environments.insert({
    id: genId('env'),
    orgId: DEFAULT_ORG_ID,
    projectId: project.id,
    name: 'Production',
    slug: 'production',
    autoDeployEnabled: false,
    requireApproval: true,
    createdAt: now,
  });
  const appId = genId('app');
  if (item.port) {
    try {
      await reservePort({ serverId: server.id, applicationId: appId, label: name, port: item.port, source: 'discovered' });
    } catch (err) {
      if (!(err instanceof PortConflictError)) throw err; // Two sites may share one backend.
    }
  }
  await repos.applications.insert({
    id: appId,
    orgId: DEFAULT_ORG_ID,
    projectId: project.id,
    environmentId: environment.id,
    serverId: server.id,
    name,
    slug,
    imported: true,
    framework: item.port ? 'nodejs' : 'static',
    deploymentMode: item.port ? 'runtime' : 'static',
    rootDirectory: '.',
    branch: 'main',
    nodeVersion: '22',
    packageManager: item.port ? 'npm' : 'none',
    installCommand: '',
    buildCommand: '',
    startCommand: '',
    outputDirectory: item.port ? '' : '.',
    port: item.port,
    bindHost: '127.0.0.1',
    pm2Name: item.pm2Name,
    pm2Instances: 1,
    pm2ExecMode: 'fork',
    webServer: item.webServer || 'apache',
    domain,
    websitePath: item.documentRoot,
    autoDeployEnabled: false,
    status: 'running',
    createdAt: now,
    updatedAt: now,
  });
  return true;
}

async function runAction(server: NxServer, { body, audit }: AdminContext): Promise<Record<string, any>> {
  switch (body.action) {
    case 'preview_setup':
      return { plan: previewSetupPlan(body.packages || [], body.versions || {}) };
    case 'install_setup': {
      const packages = selectPackages(Array.isArray(body.packages) ? body.packages : []);
      if (packages.length === 0) throw new ApiError('Select at least one package');
      await getServerAccess(server.id);
      const job = await enqueueJob(
        'setup',
        { serverId: server.id, packages: packages.map((p) => p.id), versions: body.versions || {} },
        { priority: 5, maxAttempts: 1 }
      );
      await audit('server.setup', `Started installing ${packages.map((p) => p.label).join(', ')} on ${server.name}`, server.id);
      return { jobId: job.id };
    }
    case 'test_ssh': {
      const { cred } = await getServerAccess(server.id);
      const result = await testSshConnection(server, cred);
      await repos.servers.updateById(server.id, {
        status: result.ok ? 'online' : 'unreachable',
        ...(result.ok ? { osName: server.osName || result.osName } : {}),
        lastCheckedAt: new Date().toISOString(),
      });
      await audit('server.ssh_test', `SSH test ${result.ok ? 'succeeded' : `failed: ${result.error}`}`, server.id);
      return { success: result.ok, ...result };
    }
    case 'repin_host_key': {
      if (!/^SHA256:[A-Za-z0-9+/]{43}$/.test(body.fingerprint || '')) throw new ApiError('The new fingerprint is missing');
      await repos.servers.updateById(server.id, { hostKeyPinned: true, hostKeyFingerprint: body.fingerprint });
      await audit('server.host_key_repinned', `Trusted a new SSH host key ${body.fingerprint}`, server.id);
      return {};
    }
    case 'discover': {
      const inventory = await discoverServer(server.id).catch(async (err) => {
        await repos.servers.updateById(server.id, { status: 'unreachable', lastCheckedAt: new Date().toISOString() });
        throw new ApiError(err.message, 502);
      });
      await audit(
        'server.discover',
        `Found ${inventory.webVhosts.length} sites, ${inventory.pm2Processes.length} PM2 processes, ${inventory.listeningPorts.length} ports`,
        server.id
      );
      return { inventory };
    }
    case 'import_confirmed': {
      const items: Suggestion[] = Array.isArray(body.items) ? body.items.slice(0, 100) : [];
      let importedCount = 0;
      for (const item of items) if (await importSite(server, item)) importedCount++;
      await audit('server.import', `Imported ${importedCount} of ${items.length} sites from ${server.name}`, server.id);
      return { importedCount, skippedCount: items.length - importedCount };
    }
    case 'exec_terminal': {
      const command = body.command;
      if (typeof command !== 'string' || !command.trim()) throw new ApiError('Enter a command');
      if (command.length > 2000) throw new ApiError('The command is too long');
      const { cred } = await getServerAccess(server.id);
      // Audited before it runs, so a command that breaks the connection is recorded as well.
      await audit('terminal.exec', `Ran on ${server.name}: ${command.slice(0, 180)}`, server.id);
      try {
        return { ...(await withSession(server, cred, (s) => s.exec(command, { timeoutMs: 60_000 }, ''))) };
      } catch (err: any) {
        throw new ApiError(err.message, 502);
      }
    }
    default:
      throw new ApiError('Unknown action');
  }
}

export const POST = adminRoute<Params>('server', async (ctx, { id }) => {
  const server = await repos.servers.getById(id);
  if (!server) throw notFound('Server');
  return runAction(server, ctx);
});
