import { z } from 'zod';
import { repos, DEFAULT_ORG_ID, genId } from '@/lib/mongo/repositories';
import { adminRoute, ApiError, notFound, parse } from '@/lib/nexdeploy/admin-route';
import type { NxEnvironment, NxProject } from '@/lib/nexdeploy/types';

const org = { orgId: DEFAULT_ORG_ID };
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

const projectSchema = z.object({
  name: z.string().trim().min(1).max(120),
  clientId: z.string().max(80).optional(),
  description: z.string().max(500).default(''),
});

export const GET = adminRoute('deploy', async () => {
  const [projects, environments, applications, dependencies] = await Promise.all([
    repos.projects.listAll(org, { createdAt: -1 }),
    repos.environments.listAll(org),
    repos.applications.listAll(org),
    repos.serviceDependencies.listAll(org),
  ]);
  return { projects, environments, applications, dependencies };
});

function addEnvironment(projectId: string, name: string, requireApproval: boolean): Promise<NxEnvironment> {
  return repos.environments.insert({
    id: genId('env'),
    ...org,
    projectId,
    name,
    slug: slugify(name) || 'env',
    autoDeployEnabled: false,
    requireApproval,
    createdAt: new Date().toISOString(),
  });
}

export const POST = adminRoute('deploy', async ({ body, audit }) => {
  if (body.action === 'add_environment') {
    const project = await repos.projects.getById(body.projectId);
    if (!project) throw notFound('Project');
    const name = String(body.name || '').trim().slice(0, 60);
    if (!name) throw new ApiError('Enter a name');
    try {
      return { environment: await addEnvironment(project.id, name, Boolean(body.requireApproval)) };
    } catch (err: any) {
      throw err?.code === 11000 ? new ApiError('This project already has an environment with that name', 409) : err;
    }
  }

  if (body.action === 'add_dependency') {
    const [source, target] = await Promise.all([
      repos.applications.getById(body.sourceAppId),
      repos.applications.getById(body.targetAppId),
    ]);
    if (!source || !target) throw notFound('Application');
    if (source.id === target.id) throw new ApiError('An app cannot depend on itself');
    if (source.projectId !== target.projectId) throw new ApiError('Both apps must be in the same project');
    const dependency = await repos.serviceDependencies.upsert(
      { sourceAppId: source.id, targetAppId: target.id },
      {
        id: genId('dep'),
        ...org,
        projectId: source.projectId,
        sourceAppId: source.id,
        targetAppId: target.id,
        watchPath: String(body.watchPath || '').trim() || undefined,
        createdAt: new Date().toISOString(),
      }
    );
    return { dependency };
  }
  if (body.action === 'delete_dependency') {
    if (!(await repos.serviceDependencies.deleteById(body.id))) throw notFound('Dependency');
    return {};
  }

  const d = parse(projectSchema, body);
  const now = new Date().toISOString();
  const project: NxProject = await repos.projects.insert({
    id: genId('proj'),
    ...org,
    clientId: d.clientId || undefined,
    name: d.name,
    slug: `${slugify(d.name) || 'project'}-${genId('').slice(-3)}`,
    description: d.description,
    autoDeployEnabled: false,
    tags: [],
    createdAt: now,
    updatedAt: now,
  });
  const defaultEnvironment = await addEnvironment(project.id, 'Production', true);
  await addEnvironment(project.id, 'Staging', false);
  await audit('project.created', `Created project ${project.name}`, project.id);
  return { project, defaultEnvironment };
});

export const PATCH = adminRoute('deploy', async ({ body, audit }) => {
  if (body.environmentId) {
    const changes: Partial<NxEnvironment> = {};
    if (typeof body.autoDeployEnabled === 'boolean') changes.autoDeployEnabled = body.autoDeployEnabled;
    if (typeof body.requireApproval === 'boolean') changes.requireApproval = body.requireApproval;
    const environment = await repos.environments.updateById(body.environmentId, changes);
    if (!environment) throw notFound('Environment');
    await audit('environment.updated', `${environment.name}: ${JSON.stringify(changes)}`, environment.projectId);
    return { environment };
  }
  const changes: Partial<NxProject> = { updatedAt: new Date().toISOString() };
  if (typeof body.autoDeployEnabled === 'boolean') changes.autoDeployEnabled = body.autoDeployEnabled;
  if (typeof body.name === 'string' && body.name.trim()) changes.name = body.name.trim().slice(0, 120);
  if (typeof body.description === 'string') changes.description = body.description.slice(0, 500);
  if (typeof body.clientId === 'string') changes.clientId = body.clientId || undefined;
  const project = await repos.projects.updateById(body.id, changes);
  if (!project) throw notFound('Project');
  await audit('project.updated', `Changed project ${project.name}`, project.id);
  return { project };
});

export const DELETE = adminRoute('deploy', async ({ query, audit }) => {
  const project = await repos.projects.getById(query.get('id') || '');
  if (!project) throw notFound('Project');
  const apps = await repos.applications.count({ projectId: project.id });
  if (apps > 0) throw new ApiError(`Delete the ${apps} application(s) in this project first`, 409);
  await repos.environments.deleteMany({ projectId: project.id });
  await repos.projects.deleteById(project.id);
  await audit('project.deleted', `Deleted project ${project.name}`, project.id);
  return {};
});
