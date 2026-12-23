import crypto from 'crypto';
import { repos, DEFAULT_ORG_ID, genId } from '@/lib/mongo/repositories';
import { adminRoute, ApiError, notFound } from '@/lib/nexdeploy/admin-route';
import { decryptVaultSecret, encryptVaultSecret } from '@/lib/nexdeploy/crypto';
import * as github from '@/lib/nexdeploy/git-integrations';
import type { NxRepository } from '@/lib/nexdeploy/types';

const org = { orgId: DEFAULT_ORG_ID };

const publicRepo = ({ webhookSecretEnc, ...r }: NxRepository) => ({ ...r, hasWebhookSecret: Boolean(webhookSecretEnc) });

/** The address GitHub must reach. Behind a proxy the request URL may be internal, so the setting wins. */
function webhookUrl(req: Request): string {
  const base = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
  return `${base.replace(/\/+$/, '')}/api/webhooks/github`;
}

async function repoAccess(repositoryId: string) {
  const repo = await repos.repositories.getById(repositoryId);
  if (!repo) throw notFound('Repository');
  const integration = await repos.gitIntegrations.getById(repo.integrationId);
  const token = decryptVaultSecret(integration?.tokenEnc);
  if (!token) throw new ApiError('The GitHub token of this account is missing. Connect the account again.');
  return { repo, token };
}

export const GET = adminRoute('git', async ({ req }) => {
  const [integrations, repositories, deliveries] = await Promise.all([
    repos.gitIntegrations.listAll(org),
    repos.repositories.listAll(org, { fullName: 1 }),
    repos.webhookDeliveries.list({}, { limit: 50, sort: { receivedAt: -1 } }),
  ]);
  return {
    integrations: integrations.map(({ tokenEnc, ...i }) => ({ ...i, hasToken: Boolean(tokenEnc) })),
    repositories: repositories.map(publicRepo),
    deliveries,
    webhookUrl: webhookUrl(req),
  };
});

export const POST = adminRoute('git', async ({ req, body, audit }) => {
  switch (body.action || 'add_integration') {
    case 'add_integration': {
      const label = String(body.label || '').trim();
      const token = String(body.token || '').trim();
      if (!label || !token) throw new ApiError('Enter a label and a GitHub token');
      const { login } = await github.verifyGithubToken(token);
      const now = new Date().toISOString();
      const same = await repos.gitIntegrations.findOne({ provider: 'github', accountLogin: login });
      const { tokenEnc, ...integration } = await repos.gitIntegrations.upsert(
        { id: same?.id || genId('gh') },
        {
          ...org,
          provider: 'github',
          label,
          accountLogin: login,
          authType: 'pat',
          tokenEnc: encryptVaultSecret(token),
          status: 'connected',
          lastVerifiedAt: now,
          createdAt: now,
        }
      );
      await audit('git.connected', `Connected GitHub account ${login}`, integration.id);
      return { integration: { ...integration, hasToken: true } };
    }
    case 'delete_integration': {
      const integration = await repos.gitIntegrations.getById(body.integrationId);
      if (!integration) throw notFound('GitHub account');
      const linked = await repos.repositories.listAll({ integrationId: integration.id });
      const used = await repos.applications.count({ repositoryId: { $in: linked.map((r) => r.id) } });
      if (used > 0) throw new ApiError(`${used} application(s) use repositories of this account`, 409);
      await repos.repositories.deleteMany({ integrationId: integration.id });
      await repos.gitIntegrations.deleteById(integration.id);
      await audit('git.disconnected', `Disconnected GitHub account ${integration.accountLogin}`, integration.id);
      return {};
    }
    case 'sync_repos': {
      const integration = await repos.gitIntegrations.getById(body.integrationId);
      const token = decryptVaultSecret(integration?.tokenEnc);
      if (!integration || !token) throw notFound('GitHub account');
      const found = await github.listGithubRepositories(token);
      const now = new Date().toISOString();
      for (const r of found) {
        const existing = await repos.repositories.findOne({ integrationId: integration.id, fullName: r.fullName });
        if (existing) await repos.repositories.updateById(existing.id, { ...r, lastSyncedAt: now, updatedAt: now });
        else {
          await repos.repositories.insert({
            ...r,
            id: genId('repo'),
            ...org,
            integrationId: integration.id,
            autoDeployEnabled: false,
            webhookSecretEnc: encryptVaultSecret(crypto.randomBytes(24).toString('hex')),
            webhookStatus: 'none',
            lastSyncedAt: now,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
      return { syncedCount: found.length };
    }
    case 'detect_monorepo': {
      const { repo, token } = await repoAccess(body.repositoryId);
      const detectedServices = await github.detectMonorepoApps(repo.owner, repo.name, body.branch || repo.defaultBranch, token);
      await repos.repositories.updateById(repo.id, { detectedServices, updatedAt: new Date().toISOString() });
      return { detectedServices };
    }
    case 'branches_commits': {
      const { repo, token } = await repoAccess(body.repositoryId);
      const [branches, commits] = await Promise.all([
        github.listGithubBranches(repo.owner, repo.name, token),
        github.listGithubCommits(repo.owner, repo.name, body.branch || repo.defaultBranch, token),
      ]);
      return { branches, commits };
    }
    case 'toggle_autodeploy': {
      const enabled = Boolean(body.autoDeployEnabled);
      const updated = await repos.repositories.updateById(body.repositoryId, {
        autoDeployEnabled: enabled,
        updatedAt: new Date().toISOString(),
      });
      if (!updated) throw notFound('Repository');
      await audit('git.autodeploy', `Auto-deploy ${enabled ? 'on' : 'off'} for ${updated.fullName}`, updated.id);
      return { repository: publicRepo(updated) };
    }
    case 'create_webhook': {
      const { repo, token } = await repoAccess(body.repositoryId);
      const url = webhookUrl(req);
      if (!url.startsWith('https://')) {
        throw new ApiError('GitHub needs a public https address. Set NEXT_PUBLIC_APP_URL to the address of this panel.');
      }
      const webhookId = await github.ensureGithubWebhook(repo.owner, repo.name, url, decryptVaultSecret(repo.webhookSecretEnc), token);
      await repos.repositories.updateById(repo.id, { webhookId, webhookStatus: 'active', updatedAt: new Date().toISOString() });
      await audit('git.webhook_created', `Connected the webhook of ${repo.fullName}`, repo.id);
      return {};
    }
    case 'reveal_webhook_secret': {
      const { repo } = await repoAccess(body.repositoryId);
      await repos.repositories.updateById(repo.id, repo.webhookStatus === 'none' ? { webhookStatus: 'manual' } : {});
      await audit('git.webhook_secret_revealed', `Showed the webhook secret of ${repo.fullName}`, repo.id);
      return { secret: decryptVaultSecret(repo.webhookSecretEnc), url: webhookUrl(req) };
    }
    default:
      throw new ApiError('Unknown action');
  }
});
