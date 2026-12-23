import { z } from 'zod';
import { repos, DEFAULT_ORG_ID, genId } from '@/lib/mongo/repositories';
import { adminRoute, ApiError, notFound, parse } from '@/lib/nexdeploy/admin-route';
import { encryptVaultSecret } from '@/lib/nexdeploy/crypto';
import { exploreDatabase, suggestDefaultEnvBindings, testDatabaseConnection } from '@/lib/nexdeploy/database-adapters';
import { runLoggedQuery } from '@/lib/nexdeploy/database-queries';
import type { NxDbConnection } from '@/lib/nexdeploy/types';

const org = { orgId: DEFAULT_ORG_ID };

const DEFAULT_PORTS: Record<NxDbConnection['engine'], number> = {
  postgresql: 5432,
  supabase: 5432,
  mysql: 3306,
  mariadb: 3306,
  mongodb: 27017,
  redis: 6379,
};
const CAPABILITIES: Record<NxDbConnection['engine'], string[]> = {
  postgresql: ['tables', 'sql_editor', 'backup'],
  supabase: ['tables', 'sql_editor', 'backup'],
  mysql: ['tables', 'sql_editor', 'backup'],
  mariadb: ['tables', 'sql_editor', 'backup'],
  mongodb: ['collections', 'documents', 'backup'],
  redis: ['scan_keys', 'ttl'],
};
const BINDING_TYPES = ['uri', 'host', 'port', 'user', 'password', 'database', 'supabase_url', 'supabase_anon'] as const;

const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);
const connectionSchema = z.object({
  name: z.string().trim().min(1).max(120),
  engine: z.enum(['postgresql', 'mysql', 'mariadb', 'mongodb', 'redis', 'supabase']),
  provider: z.string().max(80).default('Self-Hosted'),
  hostingType: z.enum(['local_vps', 'remote_vps', 'cloud', 'self_hosted']).default('cloud'),
  clientId: optional(80),
  projectId: optional(80),
  serverId: optional(80),
  host: optional(255),
  port: z.coerce.number().int().min(1).max(65535).optional(),
  databaseName: z.string().trim().max(120).default(''),
  username: optional(120),
  password: optional(500),
  connectionUri: optional(2000),
  managementApiUrl: optional(500),
  managementToken: optional(1000),
  publicAnonKey: optional(1000),
  tlsEnabled: z.boolean().default(true),
  allowWriteQueries: z.boolean().default(false),
});

function publicConnection(c: NxDbConnection) {
  const { passwordEnc, connectionUriEnc, managementTokenEnc, publicAnonKeyEnc, ...rest } = c;
  return {
    ...rest,
    hasPassword: Boolean(passwordEnc),
    hasUri: Boolean(connectionUriEnc),
    hasManagementToken: Boolean(managementTokenEnc),
    suggestedBindings: suggestDefaultEnvBindings(c),
  };
}

/** Shows where a connection string points, and checks that it fits the engine. */
function readUri(uri: string, engine: NxDbConnection['engine']) {
  const schemes: Record<string, RegExp> = {
    mongodb: /^mongodb(\+srv)?:$/,
    redis: /^rediss?:$/,
    mysql: /^mysql:$/,
    mariadb: /^(mysql|mariadb):$/,
  };
  let url: URL;
  try {
    // A list of replica set members is not a valid URL host, so only the first one is read.
    url = new URL(uri.replace(/^(mongodb:\/\/(?:[^@/]*@)?[^,/]+)(,[^/?]+)/, '$1'));
  } catch {
    throw new ApiError('The connection string is not valid. Special characters in the password must be URL-encoded.');
  }
  if (!(schemes[engine] || /^postgres(ql)?:$/).test(url.protocol)) {
    throw new ApiError(`A ${engine} connection string cannot start with ${url.protocol}//`);
  }
  return {
    host: url.hostname,
    port: Number(url.port) || DEFAULT_PORTS[engine],
    databaseName: decodeURIComponent(url.pathname.slice(1)),
  };
}

async function connection(id: string): Promise<NxDbConnection> {
  const conn = await repos.dbConnections.getById(id);
  if (!conn) throw notFound('Connection');
  return conn;
}

export const GET = adminRoute('database', async ({ query }) => {
  const engine = query.get('engine');
  const [connections, bindings] = await Promise.all([
    repos.dbConnections.listAll({ ...org, ...(engine && engine !== 'all' ? { engine: engine as any } : {}) }, { createdAt: -1 }),
    repos.dbBindings.listAll(org),
  ]);
  return { connections: connections.map(publicConnection), bindings };
});

export const POST = adminRoute('database', async ({ body, session, audit }) => {
  switch (body.action || 'create') {
    case 'test': {
      const conn = await connection(body.connectionId);
      const result = await testDatabaseConnection(conn);
      const now = new Date().toISOString();
      await repos.dbConnections.updateById(conn.id, {
        status: result.ok ? 'connected' : 'error',
        lastHealthCheckAt: now,
        lastError: result.error,
        updatedAt: now,
      });
      return { success: result.ok, ...result };
    }
    case 'explore': {
      const conn = await connection(body.connectionId);
      return { ...(await exploreDatabase(conn, { target: body.target, limit: body.limit, cursor: body.cursor })) };
    }
    case 'query': {
      const conn = await connection(body.connectionId);
      const result = await runLoggedQuery(conn, String(body.query || ''), Boolean(conn.allowWriteQueries && body.confirmWrite), session.name);
      await audit('database.query', `Queried ${conn.name} (${result.rowCount} rows)`, conn.id);
      return { ...result };
    }
    case 'history': {
      const conn = await connection(body.connectionId);
      return { history: await repos.dbQueryHistory.list({ connectionId: conn.id }, { limit: 30, sort: { createdAt: -1 } }) };
    }
    case 'bind_app': {
      const conn = await connection(body.connectionId);
      const app = await repos.applications.getById(body.applicationId);
      if (!app) throw notFound('Application');
      const envKey = String(body.envKey || '').trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(envKey)) throw new ApiError('Enter a valid variable name');
      const suggested = suggestDefaultEnvBindings(conn).find((b) => b.envKey === envKey)?.bindingType;
      const bindingType = body.bindingType || suggested || 'uri';
      if (!BINDING_TYPES.includes(bindingType)) throw new ApiError('Unknown binding type');
      const clash = await repos.dbBindings.findOne({ applicationId: app.id, envKey, connectionId: { $ne: conn.id } });
      if (clash) throw new ApiError(`${envKey} of ${app.name} is already bound to another database`, 409);
      const binding = await repos.dbBindings.upsert(
        { applicationId: app.id, connectionId: conn.id, envKey },
        {
          id: genId('dbb'),
          ...org,
          applicationId: app.id,
          connectionId: conn.id,
          envKey,
          bindingType,
          createdAt: new Date().toISOString(),
        }
      );
      await audit('database.bound', `${app.name} receives ${envKey} from ${conn.name} on its next deployment`, conn.id);
      return { binding };
    }
    case 'unbind_app':
      if (!(await repos.dbBindings.deleteById(body.bindingId))) throw notFound('Binding');
      return {};
    case 'create':
      break;
    default:
      throw new ApiError('Unknown action');
  }

  const { password, connectionUri, managementToken, publicAnonKey, ...d } = parse(connectionSchema, body);
  if (!connectionUri && !d.host) throw new ApiError('Enter a host or a connection string');
  if (d.hostingType === 'local_vps' && !d.serverId) throw new ApiError('Choose the VPS this database runs on');
  if (d.serverId && !(await repos.servers.getById(d.serverId))) throw notFound('Server');
  const fromUri = connectionUri ? readUri(connectionUri, d.engine) : null;
  const now = new Date().toISOString();
  const conn: NxDbConnection = {
    ...d,
    id: genId('dbc'),
    ...org,
    host: fromUri?.host || (d.host as string),
    port: fromUri?.port || d.port || DEFAULT_PORTS[d.engine],
    databaseName: d.databaseName || fromUri?.databaseName || '',
    passwordEnc: password && encryptVaultSecret(password),
    connectionUriEnc: connectionUri && encryptVaultSecret(connectionUri),
    managementTokenEnc: managementToken && encryptVaultSecret(managementToken),
    publicAnonKeyEnc: publicAnonKey && encryptVaultSecret(publicAnonKey),
    readOnlyDefault: true,
    status: 'untested',
    capabilities: CAPABILITIES[d.engine],
    createdAt: now,
    updatedAt: now,
  };
  await repos.dbConnections.insert(conn);
  await audit('database.connected', `Added ${conn.engine} connection ${conn.name}`, conn.id);
  return { connection: publicConnection(conn) };
});

/** Removes the connection record. The database itself is not touched. */
export const DELETE = adminRoute('database', async ({ query, audit }) => {
  const conn = await connection(query.get('id') || '');
  const bound = await repos.dbBindings.count({ connectionId: conn.id });
  if (bound > 0) throw new ApiError(`${bound} application variable(s) use this connection. Unbind them first.`, 409);
  await repos.dbConnections.deleteById(conn.id);
  await audit('database.disconnected', `Removed connection ${conn.name}. Its data was not changed.`, conn.id);
  return {};
});
