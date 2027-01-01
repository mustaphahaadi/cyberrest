# CyberRest

Security tools, training and team administration for many customers, each in a separate workspace. React front end, Node API, SQLite storage.

## Run it

Needs Node 22.13 or newer.

```bash
npm install
npm run dev        # http://localhost:3000, API included
```

In development you can sign in with `demo@example.com` / `password`. Signing up creates a workspace with you as its admin. An invitation link adds someone to an existing workspace.

The first real account also runs the server: it gets a Customers page with every workspace, its plan, support requests and sign-up settings. It does not show what customers find with the tools.

```bash
npm run build
NODE_ENV=production npm start   # serves dist/ and the API on port 3000
npm test                        # API and security engine tests
npm run lint
```

The demo account is off in production.

## Put it online

You need a server with Docker and a domain pointing at it. This sets up HTTPS by itself.

```bash
cp .env.example .env            # then fill it in
docker compose up -d --build
```

Sign up straight away, because the first account runs the server. Point an uptime monitor at `/api/health`.

Run one copy of the app at a time. It uses a SQLite file, so a second copy needs a different database first.

### Backups

`npm start` writes a copy of the database once a day to `DATA_DIR/backups` and keeps 14. To make one now, run `npm run backup`. Copy the folder to another machine regularly: a backup on the same disk does not survive losing the disk. Keep `APP_SECRET` too, or people with two-factor sign-in cannot get in after a restore.

To restore, stop the server, replace `cyberrest.db` with a backup, delete `cyberrest.db-wal` and `cyberrest.db-shm`, and start it again.

When a new version changes the database, the old one is first saved as `cyberrest.db.before-v2`.

## Plans

Prices and limits live in `shared/plans.js`. The server charges and enforces them, and the pricing and billing pages show them. In Stripe, send `checkout.session.completed` and `customer.subscription.created`, `.updated` and `.deleted` to `/api/billing/webhook`, and turn on the customer portal.

## Settings

All are optional environment variables.

| Variable | What it does |
| --- | --- |
| `PORT`, `HOST` | Where the server listens |
| `DATA_DIR` | Where the database lives (default `server/data`) |
| `BACKUP_DIR`, `BACKUP_KEEP` | Where daily backups go and how many to keep (default 14) |
| `BACKUPS` | `0` turns daily backups off |
| `ERROR_WEBHOOK_URL` | Slack or Discord webhook that hears about server errors |
| `APP_SECRET` | Encrypts two-factor secrets. Without it, one is generated in `DATA_DIR` |
| `PUBLIC_URL` | Public address, used in links and origin checks. Required in production once email or payments are on |
| `TRUST_PROXY` | Set to `1` behind a reverse proxy so client addresses are right |
| `DEMO_ACCOUNT` | `1` or `0` to force the demo account on or off |
| `ENABLE_LAN_SCAN` | `1` allows local port scans in production, only for the workspace that runs the server |
| `RESEND_API_KEY`, `MAIL_FROM` | Send email. Once set, new accounts must confirm their address before they invite people, create keys or pay |
| `HIBP_API_KEY` | Look up breaches by email address |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Take payments. Point the Stripe webhook at `/api/billing/webhook` |

## What leaves the browser

- Stays on the device: encryption, password tools, file hashing and scanning, phishing checks, VPN keys.
- Encrypted before upload: Secure Notes and Two-Factor Manager. A lost passphrase cannot be recovered.
- Asks public services: Pwned Passwords (first 5 characters of a hash), Have I Been Pwned, OSV.dev and Cloudflare DNS.
- Asks through the server: the CISA list of exploited vulnerabilities, shown in Security News.

## Layout

```
server/        API, database, billing, backups, network checks
shared/        Plans and prices, used by the server and the pages
src/lib/       API client and security engines
src/pages/     Public pages, dashboard/ and tools/
src/data/      Tool registry, courses, audits, docs, blog posts
public/        OpenAPI files, also used to draw the API reference page
test/          Tests
```

## Not included

Single sign-on, background monitoring, and running on more than one server.
