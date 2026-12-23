# Security

## Sign-in

- Passwords are stored as salted hashes. Sign-in attempts are limited per address and account.
- The session cookie is signed, `HttpOnly` and `SameSite=Lax`, and `Secure` in production. Each session is also stored in the database, so it can be ended at once.
- Two-step sign-in with an authenticator app is available to customers and staff.
- Changing a password, role or two-step setting ends the other sessions of that account.
- Public demo passwords do not work in production.

## Permissions

- Staff roles are checked on the server for every admin API call (`src/lib/rbac.ts`).
- Customers can reach only their own records. Hidden fields are removed on the server, not in the browser.
- Acting as a customer, revealing a secret and running a command are written to the audit log.

## Secrets

- SSH, database, GitHub and Cloudflare secrets are encrypted with AES-256-GCM.
- `CREDENTIAL_ENCRYPTION_KEY` is the key. Without it the key is derived from `SESSION_SECRET`.
- To rotate, move the old value to `CREDENTIAL_ENCRYPTION_KEY_PREVIOUS` or `SESSION_SECRET_PREVIOUS`, set the new one, and restart. Old data stays readable; new data uses the new key.

## Servers

- The SSH host key is pinned on first contact. A changed key stops the connection.
- Values in shell commands are quoted. File access is limited to allowed folders.
- The SSH port cannot be closed by a firewall rule.
- Health checks cannot reach private or internal addresses.
- Webhooks from GitHub and Razorpay are accepted only with a valid signature, and each delivery counts once.

## Before going live

1. Create a new `SESSION_SECRET`. One that was ever committed to Git is not secret.
2. Remove `data/db.json` from the repository. It holds customer records and password hashes.
3. Serve the site over HTTPS only. The reverse proxy must overwrite the `X-Forwarded-For` header, because rate limits rely on it.
4. Give the Cloudflare token only the rights Zone:Read and DNS:Edit (plus Cache Purge if used).
5. Update Next.js. Version 14 has open advisories that are fixed only in newer major versions.
