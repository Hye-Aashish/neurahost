import { repos, genId } from '../mongo/repositories';
import { executeSafeSqlQuery } from './database-adapters';
import type { NxDbConnection } from './types';

/** Runs a query and keeps it in the connection's history, whether it worked or not. */
export async function runLoggedQuery(conn: NxDbConnection, query: string, allowWrite: boolean, actorName: string) {
  if (query.length > 20_000) throw new Error('The query is too long');
  const record = async (outcome: { success: boolean; rowCount?: number; durationMs?: number; error?: string }) => {
    const now = new Date();
    await repos.dbQueryHistory.insert({
      id: genId('qry'),
      connectionId: conn.id,
      query: query.slice(0, 2000),
      mode: allowWrite ? 'write' : 'read',
      ...outcome,
      actorName,
      createdAt: now.toISOString(),
      createdAtDate: now,
    });
  };
  try {
    const result = await executeSafeSqlQuery(conn, query, allowWrite);
    await record({ success: true, rowCount: result.rowCount, durationMs: result.durationMs });
    return result;
  } catch (err: any) {
    await record({ success: false, error: err?.message });
    throw err;
  }
}
