import net from 'net';
import { z } from 'zod';
import { repos, DEFAULT_ORG_ID, genId } from '@/lib/mongo/repositories';
import { adminRoute, ApiError, notFound, parse } from '@/lib/nexdeploy/admin-route';
import { encryptVaultSecret } from '@/lib/nexdeploy/crypto';
import type { NxServer } from '@/lib/nexdeploy/types';

const HOSTNAME = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i;

const details = {
  name: z.string().trim().min(1).max(120),
  publicIp: z.string().trim().refine((v) => net.isIP(v) !== 0 || HOSTNAME.test(v), 'must be an IP address or host name'),
  privateIp: z.string().trim().max(255).optional(),
  hostname: z.string().trim().max(255).optional(),
  sshPort: z.coerce.number().int().min(1).max(65535),
  sshUsername: z.string().trim().regex(/^[a-z_][a-z0-9_-]{0,31}$/i, 'is not a valid Linux user name'),
  provider: z.string().trim().max(100),
  location: z.string().trim().max(100),
  group: z.string().trim().max(80),
  environment: z.enum(['production', 'staging', 'development', 'shared']),
  tags: z.array(z.string().max(40)).max(20),
  notes: z.string().max(1000).optional(),
};
const credential = {
  authType: z.enum(['password', 'private_key']),
  password: z.string().max(500).optional(),
  privateKey: z.string().max(16_000).optional(),
  passphrase: z.string().max(500).optional(),
};

const createSchema = z.object({
  ...details,
  ...credential,
  sshPort: details.sshPort.default(22),
  sshUsername: details.sshUsername.default('root'),
  provider: details.provider.default('Custom VPS'),
  location: details.location.default(''),
  group: details.group.default('Production'),
  environment: details.environment.default('production'),
  tags: details.tags.default([]),
  authType: credential.authType.default('password'),
});
const updateSchema = z.object({ ...details, ...credential }).partial();

async function saveCredential(
  serverId: string,
  c: { authType?: 'password' | 'private_key'; password?: string; privateKey?: string; passphrase?: string }
): Promise<boolean> {
  const authType = c.authType || (c.privateKey ? 'private_key' : 'password');
  const secret = authType === 'password' ? c.password : c.privateKey;
  if (!secret) return false;
  await repos.serverCredentials.upsert(
    { serverId },
    {
      id: genId('scred'),
      serverId,
      orgId: DEFAULT_ORG_ID,
      authType,
      passwordEnc: authType === 'password' ? encryptVaultSecret(secret) : undefined,
      // Pasted keys often lose the final line break, which OpenSSH keys need.
      privateKeyEnc: authType === 'private_key' ? encryptVaultSecret(`${secret.trim().replace(/\r\n/g, '\n')}\n`) : undefined,
      passphraseEnc: authType === 'private_key' && c.passphrase ? encryptVaultSecret(c.passphrase) : undefined,
      updatedAt: new Date().toISOString(),
    }
  );
  return true;
}

const duplicate = (err: any) =>
  err?.code === 11000 ? new ApiError('A server with this address and SSH port already exists', 409) : err;

export const GET = adminRoute('server', async () => ({
  servers: await repos.servers.listAll({ orgId: DEFAULT_ORG_ID }, { createdAt: -1 }),
}));

export const POST = adminRoute('server', async ({ body, audit }) => {
  const { password, privateKey, passphrase, ...d } = parse(createSchema, body);
  if (!(d.authType === 'password' ? password : privateKey)) {
    throw new ApiError(d.authType === 'password' ? 'Enter the SSH password' : 'Paste the SSH private key');
  }
  const now = new Date().toISOString();
  const server: NxServer = {
    ...d,
    id: genId('vps'),
    orgId: DEFAULT_ORG_ID,
    hostKeyPinned: false,
    status: 'unknown',
    hasCredential: true,
    createdAt: now,
    updatedAt: now,
  };
  await repos.servers.insert(server).catch((err) => {
    throw duplicate(err);
  });
  await saveCredential(server.id, { authType: d.authType, password, privateKey, passphrase });
  await audit('server.created', `Added ${server.name} (${server.publicIp}:${server.sshPort})`, server.id);
  return { server };
});

export const PATCH = adminRoute('server', async ({ body, audit }) => {
  const existing = await repos.servers.getById(body.id);
  if (!existing) throw notFound('Server');
  const { password, privateKey, passphrase, authType, ...changes } = parse(updateSchema, body);
  const moved =
    (changes.publicIp && changes.publicIp !== existing.publicIp) || (changes.sshPort && changes.sshPort !== existing.sshPort);
  const credentialSaved = await saveCredential(existing.id, { authType, password, privateKey, passphrase });
  if (authType && authType !== existing.authType && !credentialSaved) {
    throw new ApiError('Enter the new credential to change the login method');
  }
  const server = await repos.servers
    .updateById(existing.id, {
      ...Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)),
      ...(credentialSaved ? { authType: authType || (privateKey ? 'private_key' : 'password'), hasCredential: true } : {}),
      // A different address is a different machine, so its key must be learned again.
      ...(moved ? { hostKeyPinned: false, hostKeyFingerprint: undefined, status: 'unknown' as const } : {}),
      updatedAt: new Date().toISOString(),
    })
    .catch((err) => {
      throw duplicate(err);
    });
  await audit('server.updated', `Changed ${existing.name}${credentialSaved ? ', including its credential' : ''}`, existing.id);
  return { server };
});

export const DELETE = adminRoute('server', async ({ query, audit }) => {
  const server = await repos.servers.getById(query.get('id') || '');
  if (!server) throw notFound('Server');
  const apps = await repos.applications.count({ serverId: server.id });
  if (apps > 0) throw new ApiError(`Delete the ${apps} application(s) on this server first`, 409);
  await repos.servers.deleteById(server.id);
  for (const repo of [
    repos.serverCredentials,
    repos.serverInventory,
    repos.firewallRules,
    repos.portReservations,
    repos.sslCertificates,
  ] as any[]) {
    await repo.deleteMany({ serverId: server.id });
  }
  await repos.resourceMetrics.deleteMany({ targetId: server.id });
  await audit('server.deleted', `Removed ${server.name} (${server.publicIp}). The VPS itself was not changed.`, server.id);
  return {};
});
