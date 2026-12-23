import { NextResponse } from 'next/server';
import { getPlatformSettings } from '@/lib/branding';
import { checkMongoHealth, isLocalFallbackAllowed } from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

const WORKER_SILENCE_MS = 3 * 60_000;

/** Public health summary. It never contains error texts, because those can name hosts. */
export async function GET() {
  const mongo = await checkMongoHealth();
  const database = mongo.ok ? 'up' : isLocalFallbackAllowed() ? 'local' : 'down';
  let worker: 'up' | 'down' | 'unknown' = 'unknown';
  try {
    const { workerSeenAt } = await getPlatformSettings();
    worker = workerSeenAt && Date.now() - Date.parse(workerSeenAt) < WORKER_SILENCE_MS ? 'up' : 'down';
  } catch {
    // Unknown while the database cannot be read.
  }
  return NextResponse.json({ success: true, website: 'up', database, worker, checkedAt: new Date().toISOString() });
}
