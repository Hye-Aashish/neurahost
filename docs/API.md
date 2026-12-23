# NexDeploy API Reference (MongoDB-First)

All `/api/nexdeploy/*` endpoints require an authenticated **Admin** session cookie (`nh_session`, `role: "admin"`) except:
- `GET /api/nexdeploy/client` — requires any authenticated session and enforces strict tenant isolation + server-side field redaction.
- `GET /api/nexdeploy/branding` — returns public white-label branding; returns `settings` only when called by an Admin.
- `POST /api/webhooks/github` — verified via `X-Hub-Signature-256` HMAC-SHA256 using the stored encrypted webhook secret.

All mutating `/api/*` calls also pass same-origin CSRF checks in `src/middleware.ts`.

## Endpoints
| Method & Path | Purpose |
| --- | --- |
| `GET/POST/DELETE /api/nexdeploy/servers` | Manage VPS fleet & encrypted SSH credentials (`nx_servers`, `nx_server_credentials`). |
| `GET/POST /api/nexdeploy/servers/[id]` | Actions: `preview_setup`, `test_ssh`, `discover` (read-only), `import_confirmed`, `exec_terminal`. |
| `GET/POST/PATCH/DELETE /api/nexdeploy/projects` | Projects & auto-created `production`/`staging` environments. |
| `GET/POST/PATCH/DELETE /api/nexdeploy/apps` | Multi-service apps, auto loopback port allocation (4001–4999, runtime only), env vars, vhost preview. |
| `GET/POST /api/nexdeploy/deployments` | Deployment queue, logs, trigger deploy, retry, cancel, rollback. |
| `GET/POST /api/nexdeploy/git` | GitHub accounts, repo sync, monorepo auto-detect, branches/commits, Auto-Deploy toggle. |
| `POST /api/webhooks/github` | HMAC-SHA256 verified webhook, `deliveryId` dedup, 5-tier Auto-Deploy ON/OFF gate, changed-path matcher. |
| `GET/POST /api/nexdeploy/cloudflare` | Multi-account Cloudflare API tokens, zones, DNS CRUD, SSL mode check, cache purge. |
| `GET/POST/DELETE /api/nexdeploy/databases` | PostgreSQL, MySQL, MariaDB, MongoDB, Redis, Supabase: connect, test, read-only explorer, safe SQL editor, bind app, safe disconnect. |
| `GET/POST/PATCH/DELETE /api/nexdeploy/vault` | Encrypted Credential Vault: create, audited `reveal`, `rotate`, toggle `visibleToClient`. |
| `GET/POST /api/nexdeploy/permissions` | RBAC roles, custom roles, 16-vis + 15-action Client Permission Matrix, session revoke, audit logs. |
| `GET/PATCH /api/nexdeploy/branding` | White-label branding & platform settings (Auto-Deploy kill switch, public registration toggle, webhooks). |
| `GET/POST /api/nexdeploy/ops` | SSL records, port reservations, firewall rules (SSH 22 anti-lockout), health checks (SSRF-safe), SFTP file manager (path-jailed), notifications, backups. |
| `GET /api/nexdeploy/client` | Strict tenant-isolated Client Portal API with server-side field redaction. |
| `POST/DELETE /api/impersonate` | Start and end acting as a customer. Both are audited. |

Staff with a limited role get `403` when the role does not cover the area.

## NeuraHost endpoints
| Method & Path | Access | Purpose |
| --- | --- | --- |
| `GET /api/status` | Public | Website, database and worker state |
| `POST /api/contact` | Public, rate limited | Contact form: ticket plus CRM entry |
| `POST /api/migrations` | Public, rate limited | Migration request |
| `GET /api/plans`, `GET /api/categories` | Public | Catalog. Changes need staff rights |
| `GET /api/domains/check` | Public | Domain availability (RDAP, then DNS) |
| `POST /api/auth/login`, `register`, `logout`, `password`, `2fa` | Mixed | Sign-in and account security |
| `GET/PATCH/DELETE /api/auth/me` | Signed in | Profile and sign-out |
| `GET/POST /api/orders`, `GET /api/orders/:id/invoice` | Signed in | Orders and GST invoice |
| `POST /api/payments/confirm`, `POST /api/webhooks/razorpay` | Signature | Payment results |
| `GET/POST /api/services`, `/:id/credentials`, `/:id/renew` | Owner or staff | Services, access details, renewal |
| `GET/POST /api/wallet` | Signed in | Balance, history and top-up |
| `GET/POST /api/tickets`, `/:id` | Owner or staff | Support tickets |
| `/api/domains`, `/:id`, `/:id/dns` | Owner (read) or staff | Domain records |
| `/api/crm/clients`, `/api/reseller`, `/api/coupons`, `/api/users`, `/api/backups`, `/api/admin/*` | Staff | Back office |
