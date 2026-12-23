import { detectFrameworkFromFiles, DetectedAppSpec } from './framework-adapters';
import type { NxApplication, NxServiceDependency } from './types';

// Overridable for GitHub Enterprise and tests.
const GH_API = process.env.GITHUB_API_URL || 'https://api.github.com';

async function ghFetch<T = any>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'NexDeploy-ControlPlane',
    ...(init.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${GH_API}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    const detail = await res.json().then((d) => d.errors?.[0]?.message || d.message).catch(() => '');
    if (res.status === 401) throw new Error('GitHub rejected the token. It may be wrong or expired.');
    if (res.status === 403 || res.status === 404) {
      throw new Error(`GitHub refused this request (${detail || res.status}). Check that the token may access this repository.`);
    }
    throw new Error(`GitHub answered with HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
  }
  return (await res.json()) as T;
}

/** Reads every page of a list, up to 2000 entries. */
async function ghList(path: string, token?: string): Promise<any[]> {
  const all: any[] = [];
  for (let page = 1; page <= 20; page++) {
    const batch = await ghFetch<any[]>(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`, token);
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

/** Creates the push webhook, or updates the one that already points to this URL. Returns its ID. */
export async function ensureGithubWebhook(owner: string, repo: string, url: string, secret: string, token: string): Promise<string> {
  const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/hooks`;
  const existing = (await ghList(base, token)).find((h) => h.config?.url === url);
  const hook = await ghFetch<{ id: number }>(existing ? `${base}/${existing.id}` : base, token, {
    method: existing ? 'PATCH' : 'POST',
    body: JSON.stringify({ active: true, events: ['push'], config: { url, secret, content_type: 'json', insecure_ssl: '0' } }),
  });
  return String(hook.id);
}

export async function verifyGithubToken(token: string) {
  const user = await ghFetch<{ login: string; name?: string; email?: string }>('/user', token);
  return { ok: true, login: user.login, name: user.name || user.login };
}

export async function listGithubRepositories(token: string) {
  const repos = await ghList('/user/repos?sort=updated&affiliation=owner,collaborator,organization_member', token);
  return repos.map((r) => ({
    fullName: r.full_name as string,
    owner: r.owner?.login as string,
    name: r.name as string,
    cloneUrl: r.clone_url as string,
    defaultBranch: (r.default_branch as string) || 'main',
    isPrivate: Boolean(r.private),
  }));
}

export async function listGithubBranches(owner: string, repo: string, token?: string) {
  const branches = await ghList(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`, token);
  return branches.map((b) => ({ name: b.name as string, commitSha: b.commit?.sha as string }));
}

export async function listGithubCommits(owner: string, repo: string, branch = 'main', token?: string) {
  const commits = await ghFetch<any[]>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?sha=${encodeURIComponent(branch)}&per_page=15`,
    token
  );
  return commits.map((c) => ({
    sha: c.sha as string,
    message: (c.commit?.message || '').split('\n')[0] as string,
    author: c.commit?.author?.name || c.author?.login || 'unknown',
    date: c.commit?.author?.date || '',
  }));
}

/**
 * Inspects a GitHub repo tree to detect multi-service folders (website/, admin/, backend/, apps/*).
 */
export async function detectMonorepoApps(
  owner: string,
  repo: string,
  branch: string,
  token?: string
): Promise<DetectedAppSpec[]> {
  const treeResp = await ghFetch<{ tree?: Array<{ path: string; type: string }> }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    token
  );
  const allPaths = (treeResp.tree || []).filter((t) => t.type === 'blob').map((t) => t.path);

  const candidateRoots = new Set<string>();
  const markerFiles = ['package.json', 'Dockerfile', 'docker-compose.yml', 'docker-compose.yaml', 'artisan', 'requirements.txt'];

  for (const p of allPaths) {
    const parts = p.split('/');
    const file = parts[parts.length - 1];
    if (markerFiles.includes(file) && parts.length <= 3) {
      const dir = parts.length === 1 ? '.' : parts.slice(0, -1).join('/');
      if (!dir.includes('node_modules') && !dir.startsWith('.')) {
        candidateRoots.add(dir);
      }
    }
  }

  const detected: DetectedAppSpec[] = [];
  for (const dir of Array.from(candidateRoots)) {
    const prefix = dir === '.' ? '' : `${dir}/`;
    const localFiles = allPaths
      .filter((p) => (dir === '.' ? !p.includes('/') : p.startsWith(prefix) && !p.slice(prefix.length).includes('/')))
      .map((p) => (dir === '.' ? p : p.slice(prefix.length)));

    let pkgJson: any;
    if (localFiles.includes('package.json')) {
      try {
        const contentResp = await ghFetch<{ content?: string }>(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${(prefix + 'package.json').split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`,
          token
        );
        if (contentResp.content) {
          pkgJson = JSON.parse(Buffer.from(contentResp.content, 'base64').toString('utf8'));
        }
      } catch {}
    }

    // Skip root workspace-only container package.json if sub-apps exist and root has no framework
    const spec = detectFrameworkFromFiles(dir, localFiles, pkgJson);
    if (dir === '.' && candidateRoots.size > 1 && pkgJson?.workspaces && spec.framework === 'nodejs') {
      continue;
    }
    detected.push(spec);
  }
  return detected;
}

/**
 * Smart Changed-Application Deployment matcher.
 * Determines which applications in a repository are affected by changed file paths.
 */
export function resolveAffectedApplications(
  apps: NxApplication[],
  dependencies: NxServiceDependency[],
  changedFiles: string[]
): NxApplication[] {
  if (changedFiles.length === 0) return apps;

  const lockfileOrWorkspaceChanged = changedFiles.some((f) =>
    /^(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|pnpm-workspace\.yaml|turbo\.json|nx\.json)$/i.test(f)
  );
  if (lockfileOrWorkspaceChanged) {
    return apps; // Conservative full affected rebuild when root workspace/lockfile changes
  }

  const affectedIds = new Set<string>();
  const sharedPathChanged = changedFiles.some((f) => f.startsWith('packages/') || f.startsWith('shared/'));

  for (const app of apps) {
    const root = (app.rootDirectory || '.').replace(/^\/+|\/+$/g, '');
    if (root === '.' || root === '') {
      affectedIds.add(app.id);
      continue;
    }
    if (changedFiles.some((f) => f === root || f.startsWith(`${root}/`))) {
      affectedIds.add(app.id);
    }
  }

  // Propagate through explicit service dependencies or shared packages
  if (sharedPathChanged) {
    for (const dep of dependencies) {
      if (!dep.watchPath || changedFiles.some((f) => f.startsWith(dep.watchPath!))) {
        affectedIds.add(dep.targetAppId);
      }
    }
    if (affectedIds.size === 0) {
      // Conservative fallback if shared package changed and no explicit edge defined
      return apps;
    }
  } else {
    let changed = true;
    while (changed) {
      changed = false;
      for (const dep of dependencies) {
        if (affectedIds.has(dep.sourceAppId) && !affectedIds.has(dep.targetAppId)) {
          affectedIds.add(dep.targetAppId);
          changed = true;
        }
      }
    }
  }

  return apps.filter((a) => affectedIds.has(a.id));
}
