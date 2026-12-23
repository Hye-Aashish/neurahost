# NexDeploy Progress

Last full check: 23 December 2026. See [ROADMAP.md](ROADMAP.md) for the list of features.

## How it was checked

A production build ran against a real local MongoDB 6. Outside services were replaced by stand-ins:
Razorpay, GitHub, Cloudflare, an email server, and a Linux server that answers SSH and SFTP.

| Area | Result |
| --- | --- |
| Production build, type check, lint | Pass |
| Sign-in, two-factor, roles, sessions | 112 of 112 |
| Payments, wallet, coupons, invoices, webhooks | 78 of 78 |
| Tickets, CRM, catalogue, domains, branding, vault, Cloudflare | 81 of 81 |
| Servers, projects, deployments, rollback, files, databases, firewall, backups | 119 of 120 (see below) |
| Background worker: auto-renewal, metrics, two workers at once | 9 of 9 |
| Buying, invoice, ticket form and admin sign-in by clicking in Chrome | 19 of 19 |
| All 68 pages without a dynamic address, desktop and phone width, and their links | No page errors or broken links |
| Production with the database unreachable | 9 of 9 |
| Development without MongoDB (local JSON files) | 10 of 10 |
| 100 generated shell scripts | Valid syntax |

The one miss is the check that expects server metrics at once. The worker collects them within about five
minutes of adding a server, and the worker test confirms that they arrive.

## Not checked

- Generated scripts have not been executed on a real Linux server. Only their syntax and order were checked.
- No real Razorpay, GitHub, Cloudflare, Let's Encrypt, Telegram, Discord or email account was used.
- The Docker image was not built.
- The configured MongoDB Atlas host did not resolve (`querySrv ENOTFOUND`).

## Known limits

- Next.js 14 has open security advisories that are fixed only in a newer major version.
- Paid domain orders and new hosting services are completed by staff.
