/**
 * Runs the background jobs in a process of their own: npm run worker
 * Set NEXDEPLOY_INLINE_WORKER=false on the web process when you use this.
 */
import { loadEnvConfig } from '@next/env';

async function main() {
  loadEnvConfig(process.cwd());
  // Imported after the environment is loaded, because some modules read it when they start.
  const { checkMongoHealth } = await import('../src/lib/mongodb');
  const { startWorker } = await import('../src/lib/nexdeploy/worker');

  // The local JSON store cannot be shared safely between two processes.
  const health = await checkMongoHealth();
  if (!health.ok) throw new Error(`The worker needs MongoDB: ${health.error}`);

  const worker = startWorker();
  const shutdown = () => {
    console.log('[worker] finishing running jobs');
    worker.stop().then(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(`[worker] ${err.message}`);
  process.exit(1);
});
