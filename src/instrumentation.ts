/** Runs once when the Next.js server starts. The background worker lives in the same process by default. */
export async function register() {
  // The import must sit inside this check: that is how the build leaves it out of the Edge bundle.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    if (process.env.NEXDEPLOY_INLINE_WORKER === 'false') return;
    const { startWorker } = await import('./lib/nexdeploy/worker');
    const holder = globalThis as { _nxWorker?: unknown };
    holder._nxWorker ||= startWorker();
  }
}
