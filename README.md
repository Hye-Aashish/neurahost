# NeuraHost + NexDeploy

Hosting storefront, customer portal and admin panel (NeuraHost), with a server and deployment manager (NexDeploy). Next.js 14, TypeScript, MongoDB.

## Start on your computer

```bash
npm install
copy .env.example .env.local     # then fill it in
npm run dev
```

Open http://localhost:3000. The admin panel is at `/admin/login`.

If MongoDB cannot be reached, development uses the JSON files in `data/`. The admin sidebar then shows "Local files". Production refuses to do this and returns errors instead.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Development, production build, production server |
| `npm run worker` | Background jobs in their own process (needs `NEXDEPLOY_INLINE_WORKER=false` on the website) |
| `npm run db:indexes` | Create the MongoDB indexes |
| `npm run db:import` | Copy `data/*.json` into MongoDB without overwriting anything |
| `npm run admin:set-password -- you@example.com` | Set a new password, or create the first administrator |

## Go live

1. Set `MONGODB_URI`, `SESSION_SECRET`, `CREDENTIAL_ENCRYPTION_KEY` and `NEXT_PUBLIC_APP_URL` (see `.env.example`).
2. Run `npm run db:indexes`, then `npm run db:import` if you want to keep the local data.
3. Run `npm run admin:set-password -- your@email`. Demo passwords do not work in production.
4. Add the Razorpay keys and the webhook `https://<site>/api/webhooks/razorpay`.
5. Run `npm run build` and `npm start` behind a reverse proxy with HTTPS, or `docker compose up -d --build`.
6. In Admin > White-Label Branding, enter your legal company name, address, GSTIN, phone and WhatsApp number.

Use a host with a long-running Node process, such as a VPS or Docker. Background jobs and SSH sessions do not work on serverless hosting.

## What needs a person

- After payment, staff prepare the service and enter its access details under Admin > Cloud Servers. The platform does not order servers from a provider.
- The domain search checks availability. Registering the domain at a registrar is a manual step.

More: [architecture](docs/ARCHITECTURE.md), [API](docs/API.md), [database](docs/DATABASE_SCHEMA.md), [security](docs/SECURITY.md), [requirements](docs/PRD.md), [status](docs/PROGRESS.md).
