# NexDeploy — System Architecture (MongoDB-First, Scalable)

## 1. Core Decision: 100% MongoDB Control Plane
NexDeploy runs **entirely on MongoDB** (`neurahost` database via the official `mongodb` Node.js driver v7.8+) inside the existing Next.js 14 + TypeScript platform. **No separate PostgreSQL/Prisma control-plane database is required** for NexDeploy itself.

> Note: NexDeploy's **Universal Database Manager** still supports connecting, browsing, linking, and backing up client application databases across **PostgreSQL, MySQL, MariaDB, MongoDB, Redis, and Supabase** — only NexDeploy's own control-plane metadata lives in MongoDB.

## 2. Why This Structure Scales Cleanly (Zero Bottlenecks / Zero Regressions)
1. **Zero Collision With Existing Collections**:
   - All 13 existing NeuraHost collections (`users`, `orders`, `services`, `plans`, `serviceCategories`, `domains`, `tickets`, `crmClients`, `resellerAssets`, `coupons`, `backups`, `logs`, `walletTransactions`) remain **100% intact**.
   - New NexDeploy collections use the clean **`nx_` prefix** (e.g., `nx_servers`, `nx_projects`, `nx_applications`, `nx_deployments`, `nx_deployment_logs`, `nx_port_reservations`, etc.) so schemas, indexes, migrations, and backups are cleanly namespaced.
2. **Strict Anti-16MB Document Rules**:
   - Never push unbounded logs, metrics, webhook payloads, or audit trails into parent documents.
   - `nx_deployment_logs`, `nx_resource_metrics`, `nx_webhook_deliveries`, `nx_audit_logs`, and `nx_query_history` are **separate append-only collections** with cursor pagination and **MongoDB TTL indexes** for automatic retention cleanup.
3. **Database-Enforced Uniqueness & Concurrency Safety**:
   - `nx_port_reservations`: unique compound index `{ serverId: 1, port: 1 }` prevents race-condition double port assignment across concurrent deployments.
   - `nx_webhook_deliveries`: unique `{ deliveryId: 1 }` guarantees idempotent GitHub webhook deduplication.
   - `nx_deployment_locks`: unique `{ applicationId: 1 }` + TTL lease prevents conflicting simultaneous deploys on the same app.
   - `nx_domains`: unique `{ fqdn: 1 }` prevents domain hijack or double virtual-host binding.
   - `nx_servers`: unique `{ publicIp: 1, sshPort: 1 }` prevents duplicate server records.
4. **Shared Singleton Connection Pooling & Index Bootstrap**:
   - `src/lib/mongodb.ts` maintains a cached `MongoClient` promise (production & dev safe, configurable `maxPoolSize`, `minPoolSize`, `serverSelectionTimeoutMS`).
   - `src/lib/mongo/indexes.ts` idempotently creates all required unique, compound, partial, and TTL indexes on startup / migration script (`npm run db:indexes`).
5. **Repository Pattern**: every collection is reached through `NxRepo` (`src/lib/mongo/base-repo.ts`), which limits list sizes, removes `_id` and creates indexes on first use. If MongoDB is unreachable, development falls back to local JSON files; production reports an error.
6. **Persistent Background Job Engine (MongoDB)**:
   - Jobs are stored in `nx_jobs` and claimed atomically, with a lease that is renewed while the job runs, retries, and a final failed state.
   - By default the website runs the worker itself (`src/instrumentation.ts`). For a separate process, set `NEXDEPLOY_INLINE_WORKER=false` and run `npm run worker`.
   - Deployment runs are not retried after a crash. They are marked as failed, because the state on the server is unknown.

## 3. Where things are

| Path | Content |
| --- | --- |
| `src/app` | Public pages, `admin`, `dashboard` and `api` |
| `src/lib/db.ts` | NeuraHost data: users, orders, services, plans, tickets, CRM, stock |
| `src/lib/auth.ts`, `rbac.ts` | Sessions, two-step sign-in, staff roles |
| `src/lib/payments.ts`, `service-lifecycle.ts`, `gst.ts` | Payments, renewals, tax |
| `src/lib/mongo/` | Collection names, indexes, repositories |
| `src/lib/nexdeploy/` | SSH, discovery, deployments, server operations, Git, Cloudflare, databases, job queue, worker |
| `src/components/portal-ui.tsx` | Shared building blocks of the admin and customer pages |
| `worker/runner.ts` | Background worker as a separate process |
| `scripts/manage.ts` | Indexes, data import, administrator password |
