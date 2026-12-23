# NexDeploy — Scalable MongoDB Database Schema

> **Database**: `process.env.MONGODB_DB || "neurahost"`
> **Convention**: All IDs are immutable string keys (`id` indexed unique) so references stay clean across MongoDB Atlas, exports, APIs, and local caches. All timestamps are ISO-8601 UTC strings (plus `Date` fields wherever TTL indexes apply).

---

## A. NeuraHost Collections
1. `users` — Existing login accounts (`admin`, `client`). Optional fields: `roleSlug` (staff role), `twoFactorEnabled`, `totpSecretEnc`.
2. `orders` — Existing orders & GST invoices.
3. `services` — Existing provisioned customer service nodes & vendor links.
4. `plans` — Existing dynamic storefront catalog plans.
5. `serviceCategories` — Existing dynamic catalog categories.
6. `domains` — Existing domain records.
7. `tickets` — Existing support tickets & threaded replies.
8. `crmClients` — Existing B2B CRM leads & notes.
9. `resellerAssets` — Existing vendor inventory stock & resale links.
10. `coupons` — Existing promo codes.
11. `backups` — Existing backup records.
12. `logs` — Existing audit logs.
13. `walletTransactions` — Existing prepaid wallet ledger.

---

## B. New NexDeploy Collections (`nx_*` Namespace)

### 1. Multi-Tenancy, RBAC & Auth
| Collection | Purpose | Key Indexes |
| --- | --- | --- |
| `nx_organizations` | Root tenant / white-label workspace | Unique `{ id: 1 }`, Unique `{ slug: 1 }` |
| `nx_roles` | Built-in (`super_admin`, `administrator`, `developer`, `support_staff`, `client`) & Custom Roles with granular `permissions[]` | Unique `{ id: 1 }`, Unique `{ orgId: 1, slug: 1 }` |
| `nx_sessions` | Active login sessions (supports remote revoke & impersonation metadata) | Unique `{ jti: 1 }`, `{ userId: 1, revoked: 1 }`, **TTL** `{ expiresAt: 1 }` |
| `nx_login_history` | Login success/failure history (IP, UA, method, 2FA) | `{ userId: 1, createdAt: -1 }`, **TTL** `{ createdAtDate: 1 }` (180d) |
| `nx_client_permissions` | Per-client **16 visibility toggles** (`showServerIp`, `showDbPassword`, etc.) + **15 action toggles** (`canRestartApp`, `canManageDb`, etc.) + scoped `allowedProjectIds`, `allowedAppIds`, `allowedServerIds`, `allowedDbIds` | Unique `{ clientId: 1 }`, `{ orgId: 1 }` |
| `nx_branding_settings` | White-label platform name, logo, favicon, colors, portal domain, footer, support contact, invoice & email templates | Unique `{ orgId: 1 }` |
| `nx_platform_settings` | Global flags: `publicRegistrationEnabled`, `globalAutoDeployEnabled`, `defaultDeployUser`, notification defaults | Unique `{ orgId: 1 }` |

### 2. Subscriptions & Extended Billing (linked with existing `plans`, `orders`, `users`)
| Collection | Purpose | Key Indexes |
| --- | --- | --- |
| `nx_subscriptions` | Flexible billing cycles (`monthly`, `quarterly`, `half_yearly`, `yearly`, `lifetime`, `custom`), `serviceType` (`dedicated_vps`, `managed_app`, `managed_workspace`, `shared_app`, `business`, `custom`), grace period, auto-suspend flag, renewal history refs | Unique `{ id: 1 }`, `{ clientId: 1, status: 1 }`, `{ expiryDate: 1, status: 1 }` |
| `nx_payments` | Manual/partial/gateway payments, transaction refs, currency (INR default), receipts | Unique `{ id: 1 }`, `{ subscriptionId: 1 }`, `{ orderId: 1 }`, `{ paidAt: -1 }` |

### 3. Servers, Credentials & Discovery
| Collection | Purpose | Key Indexes |
| --- | --- | --- |
| `nx_servers` | Multiple VPS servers (public/private IP, SSH port/user, provider, location, group, env, tags, online status, OS/CPU/RAM/disk specs, hostKeyFingerprint) | Unique `{ id: 1 }`, Unique `{ publicIp: 1, sshPort: 1 }`, `{ orgId: 1, group: 1, status: 1 }` |
| `nx_server_credentials` | Isolated AES-256-GCM encrypted SSH password/private key/passphrase (NEVER returned in list APIs) | Unique `{ serverId: 1 }`, `{ keyVersion: 1 }` |
| `nx_server_inventory` | Latest read-only discovery snapshot (software versions, `/var/www`, vhosts, PM2 list, listening ports, SSL certs, DB services) | `{ serverId: 1, scannedAt: -1 }` |
| `nx_firewall_rules` | UFW rule mirror + preview history + protected port flags | Unique `{ id: 1 }`, `{ serverId: 1, port: 1, protocol: 1 }` |

### 4. Projects, Applications, Monorepo & Ports
| Collection | Purpose | Key Indexes |
| --- | --- | --- |
| `nx_projects` | Multi-service projects (can hold multiple repos & apps across different VPS servers), project-level Auto-Deploy toggle | Unique `{ id: 1 }`, `{ orgId: 1, clientId: 1 }`, `{ slug: 1 }` |
| `nx_environments` | `production`, `staging`, `development`, custom environments with env-level Auto-Deploy & approval gate | Unique `{ id: 1 }`, Unique `{ projectId: 1, slug: 1 }` |
| `nx_applications` | Individual deployable service (`website`, `admin`, `backend`), framework adapter, rootDir, branch, serverId, port, runtime, build/start/install cmds, domainId, PM2 config, health endpoint, `autoDeployEnabled` (default `false`), pending commit SHA | Unique `{ id: 1 }`, `{ projectId: 1, environmentId: 1 }`, `{ serverId: 1, status: 1 }`, `{ repositoryId: 1, branch: 1 }` |
| `nx_service_dependencies` | Directed dependency edges (e.g. `packages/shared` -> `website`, `admin`) for smart affected-app deploys | `{ projectId: 1 }`, Unique `{ sourceAppId: 1, targetAppId: 1 }` |
| `nx_port_reservations` | Persistent per-VPS port lock table (prevents race-condition conflicts) | Unique `{ serverId: 1, port: 1 }`, `{ applicationId: 1 }` |
| `nx_runtime_processes` | Managed & imported PM2 processes linked to servers/apps | Unique `{ serverId: 1, pm2Name: 1 }`, `{ applicationId: 1 }` |
| `nx_env_variables` | Encrypted per-service & per-env variables (`isBuildTime`, `isSecret`, `linkedFromAppId`, version) | Unique `{ applicationId: 1, environmentId: 1, key: 1 }` |

### 5. GitHub Integrations, Webhooks & Auto-Deploy
| Collection | Purpose | Key Indexes |
| --- | --- | --- |
| `nx_git_integrations` | Multiple GitHub accounts (PAT/GitHub App creds encrypted, org scope) | Unique `{ id: 1 }`, `{ orgId: 1, provider: 1 }` |
| `nx_repositories` | Synced repos, default branch, webhook ID/secretEnc, `autoDeployEnabled` (default `false`), last commit cache | Unique `{ id: 1 }`, Unique `{ integrationId: 1, fullName: 1 }` |
| `nx_webhook_deliveries` | Deduplicated GitHub push delivery log, affected apps list, status | Unique `{ deliveryId: 1 }`, `{ repositoryId: 1, receivedAt: -1 }`, **TTL** `{ receivedAtDate: 1 }` (30d) |

### 6. Deployments, Releases & Background Queue
| Collection | Purpose | Key Indexes |
| --- | --- | --- |
| `nx_deployments` | Deployment records (18-stage state, trigger type, commit SHA, duration, active step, error summary) | Unique `{ id: 1 }`, `{ applicationId: 1, createdAt: -1 }`, `{ status: 1, createdAt: -1 }` |
| `nx_deployment_logs` | Separate append-only log chunks per deployment (prevents 16MB cap) | `{ deploymentId: 1, seq: 1 }`, **TTL** `{ createdAtDate: 1 }` (90d) |
| `nx_deployment_locks` | Per-application concurrency lock preventing overlapping deploys | Unique `{ applicationId: 1 }`, **TTL** `{ expiresAt: 1 }` |
| `nx_releases` | Versioned release snapshots (`releasePath`, `commitSha`, `apacheConfigBackup`, `isCurrent`) for 1-click rollback | Unique `{ id: 1 }`, `{ applicationId: 1, createdAt: -1 }` |
| `nx_jobs` | Atomic MongoDB background job queue (deploy, discovery, setup, backup, healthcheck) | `{ status: 1, runAt: 1, priority: -1 }`, `{ lockUntil: 1 }` |

### 7. Cloudflare, Domains & SSL
| Collection | Purpose | Key Indexes |
| --- | --- | --- |
| `nx_cloudflare_integrations` | Multiple Cloudflare accounts with encrypted scoped API tokens & verification status | Unique `{ id: 1 }`, `{ orgId: 1 }` |
| `nx_cloudflare_zones` | Authorized zones mapped to Cloudflare account & client | Unique `{ integrationId: 1, zoneId: 1 }`, `{ name: 1 }` |
| `nx_domains` | App-bound domains/subdomains, redirect rules, HTTPS force, verification status | Unique `{ id: 1 }`, Unique `{ fqdn: 1 }`, `{ applicationId: 1 }`, `{ serverId: 1 }` |
| `nx_dns_history` | Snapshot/diff backup before every DNS change for safe rollback | `{ domainId: 1, createdAt: -1 }`, **TTL** `{ createdAtDate: 1 }` (90d) |
| `nx_ssl_certificates` | Discovered & Certbot-issued certs, challenge type, expiry date, auto-renew status | Unique `{ id: 1 }`, `{ domain: 1, serverId: 1 }`, `{ expiresAt: 1 }` |

### 8. Universal Database Manager (6 Engines)
| Collection | Purpose | Key Indexes |
| --- | --- | --- |
| `nx_db_connections` | Connections for `postgresql`, `mysql`, `mariadb`, `mongodb`, `redis`, `supabase` (separate encrypted DB user creds & mgmt API creds, optional SSH tunnel, read-only default, health status) | Unique `{ id: 1 }`, `{ orgId: 1, engine: 1 }`, `{ clientId: 1 }`, `{ serverId: 1 }` |
| `nx_db_bindings` | Links `nx_db_connections` -> `nx_applications` with custom env var names (`DATABASE_URL`, `MONGODB_URI`, `REDIS_URL`, etc.) | Unique `{ applicationId: 1, connectionId: 1, envKey: 1 }` |
| `nx_db_backups` | Backup metadata, schedule, encryption flag, checksum, S3/local path, verification status | Unique `{ id: 1 }`, `{ connectionId: 1, createdAt: -1 }` |
| `nx_db_query_history` | Audited query history (redacted parameters, duration, row count, read/write flag) | `{ connectionId: 1, createdAt: -1 }`, **TTL** `{ createdAtDate: 1 }` (30d) |

### 9. Credential Vault, Monitoring, Alerts, Audit & Backups
| Collection | Purpose | Key Indexes |
| --- | --- | --- |
| `nx_vault_entries` | Encrypted app admin, DB, SSH, SFTP, API key, external & custom secrets with client/project/app visibility flags | Unique `{ id: 1 }`, `{ orgId: 1, clientId: 1 }`, `{ applicationId: 1 }` |
| `nx_resource_metrics` | Time-series server/app/DB metric points (genuine measured values only) | `{ targetType: 1, targetId: 1, ts: -1 }`, **TTL** `{ tsDate: 1 }` (30d) |
| `nx_health_checks` | Configured HTTP/TCP/DB health probes & thresholds | Unique `{ id: 1 }`, `{ targetId: 1, enabled: 1 }` |
| `nx_alerts` | Active/resolved alert incidents with dedup fingerprint & cooldown | `{ fingerprint: 1, status: 1 }`, `{ createdAt: -1 }` |
| `nx_notifications` | In-app & dispatched Email/Telegram/Discord alerts | `{ userId: 1, read: 1, createdAt: -1 }`, **TTL** `{ createdAtDate: 1 }` (90d) |
| `nx_audit_logs` | Immutable security & operations audit trail (impersonation, vault reveal, SSH commands, DNS, firewall, deploys) | `{ orgId: 1, createdAt: -1 }`, `{ actorId: 1, action: 1 }`, `{ targetId: 1 }` |
| `nx_backups` | File/app/config/control-plane backups & VPS-to-VPS migration manifests | Unique `{ id: 1 }`, `{ orgId: 1, type: 1, createdAt: -1 }` |

---

## C. Scaling & Reliability Guarantees
1. **Bounded Queries**: Every list API enforces `limit <= 100` and cursor/page pagination.
2. **No Multi-MB Embedded Arrays**: Logs, metrics, webhook payloads, and query histories live in dedicated collections with TTL auto-pruning.
3. **Optimistic & Unique Guards**: Concurrent port allocation, duplicate webhook processing, and overlapping app deployments are prevented by MongoDB unique indexes (`E11000` handled gracefully).
4. **Key Separation & Rotation**: `CREDENTIAL_ENCRYPTION_KEY` (falling back to derived key from `SESSION_SECRET` only if unset) encrypts secrets with `enc:v2:<keyId>:...` envelope format for zero-downtime key rotation.
5. **Atlas Compatibility**: Works on MongoDB Atlas M0/M10/Dedicated clusters and self-hosted MongoDB 6/7/8 replica sets. Note: avoids features exclusive to sharded enterprise clusters while staying shard-key ready (`orgId` included on every tenant document).
