import net from 'net';
import { Client as PgClient } from 'pg';
import mysql from 'mysql2/promise';
import { MongoClient } from 'mongodb';
import Redis from 'ioredis';
import { decryptVaultSecret } from './crypto';
import { getServerAccess, SshSession } from './ssh-engine';
import type { NxDbBinding, NxDbConnection } from './types';

const CONNECT_MS = 8000;
const MAX_ROWS = 200;

export interface DbTestResult {
  ok: boolean;
  latencyMs: number;
  version?: string;
  error?: string;
}

export interface DbExplorerResult {
  engine: NxDbConnection['engine'];
  items: string[];
  rows?: any[];
  columns?: string[];
  stats?: Record<string, any>;
}

const isPostgres = (c: NxDbConnection) => c.engine === 'postgresql' || c.engine === 'supabase';
const isMysql = (c: NxDbConnection) => c.engine === 'mysql' || c.engine === 'mariadb';

const SCHEMES: Record<NxDbConnection['engine'], string> = {
  postgresql: 'postgresql',
  supabase: 'postgresql',
  mysql: 'mysql',
  mariadb: 'mysql',
  mongodb: 'mongodb',
  redis: 'redis',
};

/** The connection string applications use: the saved one, or one built from the separate fields. */
export function connectionUri(conn: NxDbConnection): string {
  if (conn.connectionUriEnc) {
    const saved = decryptVaultSecret(conn.connectionUriEnc);
    if (!saved) throw new Error(`The saved connection string of ${conn.name} could not be decrypted. Save it again.`);
    return saved;
  }
  const password = readPassword(conn);
  const user = conn.username ? encodeURIComponent(conn.username) : '';
  const login = user || password ? `${user}${password ? `:${encodeURIComponent(password)}` : ''}@` : '';
  const name = conn.databaseName ? encodeURIComponent(conn.databaseName) : '';
  const tls = conn.tlsEnabled;
  const query =
    conn.engine === 'mongodb'
      ? [login ? 'authSource=admin' : '', tls ? 'tls=true' : ''].filter(Boolean).join('&')
      : isPostgres(conn) && tls
        ? 'sslmode=require'
        : '';
  const scheme = conn.engine === 'redis' && tls ? 'rediss' : SCHEMES[conn.engine];
  return `${scheme}://${login}${conn.host}:${conn.port}/${name}${query ? `?${query}` : ''}`;
}

function readPassword(conn: NxDbConnection): string {
  const password = decryptVaultSecret(conn.passwordEnc);
  if (conn.passwordEnc && !password) {
    throw new Error(`The saved password of ${conn.name} could not be decrypted. Save it again.`);
  }
  return password;
}

/** The value an application receives for one binding. */
export function bindingValue(conn: NxDbConnection, type: NxDbBinding['bindingType']): string {
  if (type === 'uri') return connectionUri(conn);
  if (type === 'supabase_url') return conn.managementApiUrl || '';
  if (type === 'supabase_anon') return decryptVaultSecret(conn.publicAnonKeyEnc);
  // Only a connection string was saved: take the parts out of it.
  if (conn.connectionUriEnc && !conn.username) {
    const url = new URL(connectionUri(conn));
    const parts = {
      host: url.hostname,
      port: url.port || String(conn.port),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.slice(1)),
    };
    return parts[type];
  }
  return {
    host: conn.host,
    port: String(conn.port),
    user: conn.username || '',
    password: readPassword(conn),
    database: conn.databaseName,
  }[type];
}

/**
 * Yields a connection string this process can reach. A database that listens only inside a VPS is
 * reached through an SSH tunnel to that VPS.
 */
async function withReachableUri<T>(conn: NxDbConnection, fn: (uri: string, tunnelled: boolean) => Promise<T>): Promise<T> {
  const uri = connectionUri(conn);
  const viaServer = conn.sshTunnelServerId || (conn.hostingType === 'local_vps' ? conn.serverId : undefined);
  if (!viaServer) {
    if (conn.hostingType === 'local_vps') throw new Error('Choose the VPS this database runs on, so it can be reached over SSH.');
    return fn(uri, false);
  }
  if (uri.startsWith('mongodb+srv:')) throw new Error('A mongodb+srv address cannot be used through an SSH tunnel');
  const url = new URL(uri);
  const target = { host: url.hostname.replace(/^\[|\]$/g, ''), port: Number(url.port) || conn.port };
  const { server, cred } = await getServerAccess(viaServer);
  const session = await SshSession.open(server, cred);
  const sockets = new Set<net.Socket>();
  const listener = net.createServer((socket) => {
    sockets.add(socket);
    socket.on('error', () => socket.destroy());
    socket.on('close', () => sockets.delete(socket));
    session.forward(target.host, target.port).then(
      (stream) => {
        stream.on('error', () => socket.destroy());
        socket.pipe(stream).pipe(socket);
      },
      () => socket.destroy()
    );
  });
  try {
    await new Promise<void>((resolve, reject) => listener.once('error', reject).listen(0, '127.0.0.1', resolve));
    url.hostname = '127.0.0.1';
    url.port = String((listener.address() as net.AddressInfo).port);
    if (conn.engine === 'mongodb') {
      url.searchParams.delete('replicaSet');
      url.searchParams.set('directConnection', 'true');
    }
    return await fn(url.toString(), true);
  } finally {
    sockets.forEach((s) => s.destroy());
    listener.close();
    session.close();
  }
}

// Managed databases often use certificates that no public authority signed.
const tlsOptions = (conn: NxDbConnection) => (conn.tlsEnabled ? { rejectUnauthorized: false } : undefined);

async function withPg<T>(conn: NxDbConnection, fn: (client: PgClient) => Promise<T>): Promise<T> {
  return withReachableUri(conn, async (uri) => {
    const url = new URL(uri);
    url.searchParams.delete('sslmode'); // It would override the ssl option below.
    const client = new PgClient({
      connectionString: url.toString(),
      ssl: tlsOptions(conn),
      connectionTimeoutMillis: CONNECT_MS,
      statement_timeout: CONNECT_MS,
      query_timeout: CONNECT_MS + 2000,
    });
    client.on('error', () => {}); // The pending query rejects as well.
    await client.connect();
    try {
      return await fn(client);
    } finally {
      await client.end().catch(() => {});
    }
  });
}

async function withMysql<T>(conn: NxDbConnection, fn: (c: mysql.Connection) => Promise<T>): Promise<T> {
  return withReachableUri(conn, async (uri) => {
    const url = new URL(uri);
    const c = await mysql.createConnection({
      host: url.hostname,
      port: Number(url.port) || 3306,
      user: decodeURIComponent(url.username) || undefined,
      password: decodeURIComponent(url.password) || undefined,
      database: decodeURIComponent(url.pathname.slice(1)) || undefined,
      ssl: tlsOptions(conn),
      connectTimeout: CONNECT_MS,
      multipleStatements: false,
    });
    try {
      return await fn(c);
    } finally {
      c.destroy();
    }
  });
}

async function withMongo<T>(conn: NxDbConnection, fn: (client: MongoClient) => Promise<T>): Promise<T> {
  return withReachableUri(conn, async (uri, tunnelled) => {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: CONNECT_MS,
      // The certificate names the real host, not the local end of the tunnel.
      ...(tunnelled && conn.tlsEnabled ? { tlsAllowInvalidHostnames: true } : {}),
    });
    try {
      await client.connect();
      return await fn(client);
    } finally {
      await client.close();
    }
  });
}

async function withRedis<T>(conn: NxDbConnection, fn: (redis: Redis) => Promise<T>): Promise<T> {
  return withReachableUri(conn, async (uri) => {
    const redis = new Redis(uri, {
      connectTimeout: CONNECT_MS,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
      ...(uri.startsWith('rediss:') ? { tls: { rejectUnauthorized: false } } : {}),
    });
    let lastError: Error | undefined;
    redis.on('error', (err) => (lastError = err));
    try {
      await redis.connect().catch((err) => {
        throw lastError || err;
      });
      return await fn(redis);
    } finally {
      redis.disconnect();
    }
  });
}

export async function testDatabaseConnection(conn: NxDbConnection): Promise<DbTestResult> {
  const started = Date.now();
  try {
    let version: string;
    if (isPostgres(conn)) {
      version = await withPg(conn, async (c) => String((await c.query('SELECT version() AS v')).rows[0]?.v).slice(0, 80));
    } else if (isMysql(conn)) {
      version = await withMysql(conn, async (c) => {
        const [rows]: any = await c.query('SELECT VERSION() AS v');
        return String(rows[0].v);
      });
    } else if (conn.engine === 'mongodb') {
      version = await withMongo(conn, async (c) => {
        await c.db().command({ ping: 1 });
        const info = await c.db().admin().serverInfo().catch(() => null);
        return `MongoDB ${info?.version || ''}`.trim();
      });
    } else {
      version = await withRedis(conn, async (r) => {
        await r.ping();
        const info = await r.info('server').catch(() => '');
        return `Redis ${info.match(/redis_version:([^\r\n]+)/)?.[1] || ''}`.trim();
      });
    }
    return { ok: true, latencyMs: Date.now() - started, version };
  } catch (err: any) {
    // Failed connections to several addresses arrive as one error without a message.
    const error = err?.message || err?.errors?.[0]?.message || err?.code || 'Connection failed';
    return { ok: false, latencyMs: Date.now() - started, error };
  }
}

export async function exploreDatabase(
  conn: NxDbConnection,
  opts: { target?: string; limit?: number; cursor?: string } = {}
): Promise<DbExplorerResult> {
  const limit = Math.min(Math.max(1, Math.floor(Number(opts.limit)) || 50), 100);
  const { engine } = conn;

  if (isPostgres(conn)) {
    return withPg(conn, async (client) => {
      const tables = await client.query(
        `SELECT table_schema, table_name FROM information_schema.tables
         WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
         ORDER BY table_schema <> 'public', table_schema, table_name LIMIT 500`
      );
      const label = (r: any) => (r.table_schema === 'public' ? r.table_name : `${r.table_schema}.${r.table_name}`);
      const items = tables.rows.map(label);
      const table = opts.target && tables.rows.find((r) => label(r) === opts.target);
      if (!table) return { engine, items };
      const quoted = [table.table_schema, table.table_name].map((s: string) => `"${s.replace(/"/g, '""')}"`).join('.');
      const data = await client.query(`SELECT * FROM ${quoted} LIMIT $1`, [limit]);
      return { engine, items, columns: data.fields.map((f) => f.name), rows: data.rows };
    });
  }

  if (isMysql(conn)) {
    return withMysql(conn, async (c) => {
      const [tables]: any = await c.query('SHOW TABLES');
      const items: string[] = tables.map((r: any) => String(Object.values(r)[0]));
      if (!opts.target || !items.includes(opts.target)) return { engine, items };
      const [rows, fields]: any = await c.query(`SELECT * FROM \`${opts.target.replace(/`/g, '``')}\` LIMIT ?`, [limit]);
      return { engine, items, columns: fields.map((f: any) => f.name), rows };
    });
  }

  if (engine === 'mongodb') {
    return withMongo(conn, async (client) => {
      const db = client.db(conn.databaseName || undefined);
      const items = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).sort();
      if (!opts.target || !items.includes(opts.target)) return { engine, items };
      const rows = await db.collection(opts.target).find({}, { maxTimeMS: CONNECT_MS }).limit(limit).toArray();
      return { engine, items, rows };
    });
  }

  return withRedis(conn, async (redis) => {
    // SCAN works in small steps. KEYS would block the server.
    const [nextCursor, keys] = await redis.scan(opts.cursor || '0', 'MATCH', opts.target || '*', 'COUNT', limit);
    const rows = await Promise.all(
      keys.slice(0, limit).map(async (key) => ({ key, type: await redis.type(key), ttl: await redis.ttl(key) }))
    );
    return { engine, items: keys, rows, columns: ['key', 'type', 'ttl'], stats: { nextCursor } };
  });
}

const READ_STATEMENT_RE = /^\s*(SELECT|SHOW|DESCRIBE|DESC|EXPLAIN|WITH|VALUES|TABLE)\b/i;

/**
 * Runs one SQL statement. Read-only queries run in a transaction that the database itself refuses to
 * write in. The first keyword is checked as well, because MySQL commits before schema changes.
 */
export async function executeSafeSqlQuery(
  conn: NxDbConnection,
  query: string,
  allowWrite: boolean
): Promise<{ columns: string[]; rows: any[]; rowCount: number; durationMs: number }> {
  const sql = (query || '').trim().replace(/;\s*$/, '');
  if (!sql) throw new Error('Query cannot be empty');
  if (!isPostgres(conn) && !isMysql(conn)) {
    throw new Error('SQL queries work only on PostgreSQL, Supabase, MySQL and MariaDB connections');
  }
  // Comments could hide the real statement from the check.
  const statement = sql.replace(/\/\*[\s\S]*?\*\/|--[^\n]*(\n|$)|#[^\n]*(\n|$)/g, ' ');
  if (!allowWrite && (!READ_STATEMENT_RE.test(statement) || /\/\*!|\bINTO\s+(OUTFILE|DUMPFILE)\b/i.test(sql))) {
    throw new Error('Read-only mode: only SELECT, SHOW, DESCRIBE, EXPLAIN and WITH queries are allowed');
  }

  if (isPostgres(conn)) {
    return withPg(conn, async (client) => {
      await client.query(allowWrite ? 'BEGIN' : 'BEGIN READ ONLY');
      const started = Date.now();
      // The extended protocol accepts a single statement, so nothing can end the transaction early.
      const res = await client.query({ text: sql, queryMode: 'extended' } as any);
      await client.query(allowWrite ? 'COMMIT' : 'ROLLBACK');
      return {
        columns: (res.fields || []).map((f: { name: string }) => f.name),
        rows: (res.rows || []).slice(0, MAX_ROWS),
        rowCount: res.rowCount ?? 0,
        durationMs: Date.now() - started,
      };
    });
  }
  return withMysql(conn, async (c) => {
    if (!allowWrite) await c.query('START TRANSACTION READ ONLY');
    await c.query(`SET SESSION sql_select_limit = ${MAX_ROWS}`);
    const started = Date.now();
    const [result, fields]: any = await c.query({ sql, timeout: CONNECT_MS });
    const rows = Array.isArray(result) ? result : [];
    return {
      columns: (fields || []).map((f: any) => f.name),
      rows,
      rowCount: Array.isArray(result) ? rows.length : result.affectedRows,
      durationMs: Date.now() - started,
    };
  });
}

export function suggestDefaultEnvBindings(
  conn: NxDbConnection
): Array<{ envKey: string; bindingType: NxDbBinding['bindingType'] }> {
  switch (conn.engine) {
    case 'postgresql':
      return [{ envKey: 'DATABASE_URL', bindingType: 'uri' }];
    case 'supabase':
      return [
        { envKey: 'DATABASE_URL', bindingType: 'uri' },
        { envKey: 'SUPABASE_URL', bindingType: 'supabase_url' },
        { envKey: 'SUPABASE_ANON_KEY', bindingType: 'supabase_anon' },
      ];
    case 'mongodb':
      return [{ envKey: 'MONGODB_URI', bindingType: 'uri' }];
    case 'redis':
      return [{ envKey: 'REDIS_URL', bindingType: 'uri' }];
    default:
      return [
        { envKey: 'MYSQL_HOST', bindingType: 'host' },
        { envKey: 'MYSQL_PORT', bindingType: 'port' },
        { envKey: 'MYSQL_USER', bindingType: 'user' },
        { envKey: 'MYSQL_PASSWORD', bindingType: 'password' },
        { envKey: 'MYSQL_DATABASE', bindingType: 'database' },
      ];
  }
}
