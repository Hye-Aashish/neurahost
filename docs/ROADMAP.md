# NexDeploy Implementation Roadmap

"Built" means the code exists and passes the automated checks described in [PROGRESS.md](PROGRESS.md).
Those checks use stand-ins for outside services, so phase 9 is still required before going live.

- **Phase 1, Foundation (built)**: MongoDB collections with the `nx_` prefix, indexes, `NxRepo<T>`, AES-256-GCM encryption, two-factor sign-in, audit log. Local JSON files are used only in development.
- **Phase 2, Servers (built)**: SSH connections with a pinned host key, read-only discovery, software catalogue.
- **Phase 3, Applications and deployment (built)**: framework detection, Nginx/Apache site files, port allocation, deployment locks, job queue, background worker, rollback.
- **Phase 4, GitHub auto-deploy (built)**: repository access, monorepo paths, signed webhooks, duplicate protection, on/off switches.
- **Phase 5, Domains, Cloudflare and SSL (built)**: several Cloudflare accounts, DNS records, cache purge, certificates.
- **Phase 6, Databases (built)**: PostgreSQL, MySQL, MongoDB, Redis and Supabase; read-only by default.
- **Phase 7, Client portal, vault and branding (built)**: encrypted credentials with audited reveal, per-client permissions, branding.
- **Phase 8, Operations (built)**: files, terminal, firewall, health checks, notifications, backups.
- **Phase 9, Live checks (not done, needs real accounts)**:
  1. Set a working `MONGODB_URI`, then run `npm run db:indexes`. A new database has no plans, so also run `npm run db:import` once.
  2. Run `npm run admin:set-password` to create the first administrator.
  3. On a disposable Ubuntu VPS: discovery, a first deployment, PM2, Nginx/Apache reload, Certbot, firewall, backup and restore.
  4. With real accounts: one Razorpay test-mode payment and its webhook, one GitHub push that deploys, one Cloudflare DNS change, one email.
  5. Build and start the Docker image.

## Not part of the current code

- Buying domains from a registrar. Availability checks are live, but registration is completed by staff.
- Creating a server automatically after an order. Staff set up the service and enter its login details.
- Upgrading Next.js 14 to a current major version, which the open security advisories require.
