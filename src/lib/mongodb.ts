import { MongoClient, Db, ClientSession } from 'mongodb';

const RETRY_COOLDOWN_MS = 15_000;

declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var _mongoLastFailure: { at: number; error: Error } | undefined;
  // eslint-disable-next-line no-var
  var _nxIndexesEnsured: Promise<void> | undefined;
}

function clientOptions() {
  return {
    maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE) || 20,
    minPoolSize: Number(process.env.MONGODB_MIN_POOL_SIZE) || 2,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    ignoreUndefined: true,
  };
}

/**
 * The local JSON store is a development convenience. In production a database outage must
 * surface as an error instead of silently splitting data between two stores.
 */
export function isLocalFallbackAllowed(): boolean {
  if (process.env.ALLOW_LOCAL_DB_FALLBACK === 'true') return true;
  if (process.env.ALLOW_LOCAL_DB_FALLBACK === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

/** True for "cannot reach the database" errors, false for query / validation / duplicate errors. */
export function isConnectionError(err: unknown): boolean {
  const e = err as { name?: string; code?: unknown; message?: string } | undefined;
  if (!e) return false;
  if (e.name === 'MongoUnavailableError') return true;
  if (/^Mongo(ServerSelection|Network|NetworkTimeout|TopologyClosed|NotConnected|PoolClosed|PoolCleared|WaitQueueTimeout)/.test(e.name || '')) {
    return true;
  }
  return /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|querySrv/.test(`${e.code || ''} ${e.message || ''}`);
}

export class MongoUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MongoUnavailableError';
  }
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new MongoUnavailableError('MONGODB_URI environment variable is not configured');

  if (global._mongoClientPromise) return global._mongoClientPromise;

  // Do not make every request wait for a fresh timeout while the database is down.
  const last = global._mongoLastFailure;
  if (last && Date.now() - last.at < RETRY_COOLDOWN_MS) {
    throw new MongoUnavailableError(last.error.message);
  }

  const attempt = (async () => {
    const client = new MongoClient(uri, clientOptions());
    try {
      await client.connect();
      global._mongoLastFailure = undefined;
      return client;
    } catch (err) {
      await client.close().catch(() => {});
      throw err;
    }
  })();

  global._mongoClientPromise = attempt;
  attempt.catch((err: Error) => {
    // Never cache a failed connection: the next request after the cooldown tries again.
    if (global._mongoClientPromise === attempt) global._mongoClientPromise = undefined;
    global._mongoLastFailure = { at: Date.now(), error: err };
    console.error(`[mongodb] connection failed: ${err.message}`);
  });
  return attempt;
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(process.env.MONGODB_DB || 'neurahost');
}

/**
 * Runs `remote` against MongoDB. Falls back to `local` only when the database cannot be
 * reached AND the fallback is allowed. Every other error is rethrown to the caller.
 */
export async function withDbFallback<T>(remote: (db: Db) => Promise<T>, local: () => T | Promise<T>): Promise<T> {
  try {
    return await remote(await getMongoDb());
  } catch (err) {
    if (isConnectionError(err) && isLocalFallbackAllowed()) return local();
    throw err;
  }
}

export async function withMongoTransaction<T>(
  fn: (session: ClientSession, db: Db) => Promise<T>
): Promise<T> {
  const client = await getMongoClient();
  const db = client.db(process.env.MONGODB_DB || 'neurahost');
  const session = client.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session, db);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function checkMongoHealth(): Promise<{ ok: boolean; latencyMs: number; dbName: string; error?: string }> {
  const start = Date.now();
  const dbName = process.env.MONGODB_DB || 'neurahost';
  try {
    const db = await getMongoDb();
    await db.command({ ping: 1 });
    return { ok: true, latencyMs: Date.now() - start, dbName };
  } catch (err: any) {
    return { ok: false, latencyMs: Date.now() - start, dbName, error: err?.message || 'MongoDB unreachable' };
  }
}
