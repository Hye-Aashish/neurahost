# Product requirements

## Who uses it

| User | Goal |
| --- | --- |
| Visitor | Compare plans, check a domain, ask a question, request a migration |
| Customer | Buy and renew services, pay, download GST invoices, see access details, get support |
| Staff | Run sales, billing, support and stock within the limits of their role |
| Administrator | All of the above, plus servers, deployments, databases, roles and branding |

## Storefront and billing

- Plans and categories come from the database and are edited in the admin panel.
- The server computes every price, coupon and tax. A changed price is shown to the customer before payment.
- Payments go through Razorpay or the prepaid wallet. A purchase is delivered once, even if the browser and the webhook both report it.
- Invoices show IGST, or CGST and SGST, depending on the states of seller and buyer.
- A renewal extends the service and creates its own invoice. Automatic renewal uses the wallet and only runs if the customer switched it on.

## NexDeploy

- Connect Linux servers over SSH with a pinned host key, and read what is installed on them.
- Deploy applications from GitHub: build, health check, switch over, and roll back to an earlier release.
- A push deploys only when automatic deployment is on for the platform, project, environment, repository and application. It is off by default. Production can require an approval.
- Manage ports, web server configuration, certificates, firewall rules, files, a terminal, backups and health checks.
- Manage Cloudflare DNS and connections to PostgreSQL, MySQL, MariaDB, MongoDB, Redis and Supabase.
- Customers see and control only what their permissions allow. The server enforces this.

## Not included

- Ordering servers from a hosting provider automatically
- Registering domains at a registrar automatically
- Refunds through the payment gateway (they are made in the Razorpay dashboard)
