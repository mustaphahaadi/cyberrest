# CyberRest

Security tools, training and team administration in one web app. React front end, Node API, SQLite storage.

## Run it

Needs Node 22.13 or newer.

```bash
npm install
npm run dev        # http://localhost:3000, API included
```

In development you can sign in with `demo@example.com` / `password`. The first real account to sign up becomes the admin.

```bash
npm run build
NODE_ENV=production npm start   # serves dist/ and the API on port 3000
npm test                        # API and security engine tests
npm run lint
```

The demo account is off in production. Put the server behind HTTPS.

## Settings

All are optional environment variables.

| Variable | What it does |
| --- | --- |
| `PORT`, `HOST` | Where the server listens |
| `DATA_DIR` | Where the database lives (default `server/data`). Back this up |
| `APP_SECRET` | Encrypts two-factor secrets. Without it, one is generated in `DATA_DIR` |
| `PUBLIC_URL` | Public address, used in links and origin checks |
| `TRUST_PROXY` | Set to `1` behind a reverse proxy so client addresses are right |
| `DEMO_ACCOUNT` | `1` or `0` to force the demo account on or off |
| `ENABLE_LAN_SCAN` | `1` allows local port scans in production |
| `RESEND_API_KEY`, `MAIL_FROM` | Send email: resets, invitations and alerts |
| `HIBP_API_KEY` | Look up breaches by email address |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Take payments. Point the Stripe webhook at `/api/billing/webhook` |

## What leaves the browser

- Stays on the device: encryption, password tools, file hashing and scanning, phishing checks, VPN keys.
- Encrypted before upload: Secure Notes and Two-Factor Manager. A lost passphrase cannot be recovered.
- Asks public services: Pwned Passwords (first 5 characters of a hash), Have I Been Pwned, OSV.dev and Cloudflare DNS.
- Asks through the server: the CISA list of exploited vulnerabilities, shown in Security News.

## Layout

```
server/        API, database, billing, network checks
src/lib/       API client and security engines
src/pages/     Public pages, dashboard/ and tools/
src/data/      Tool registry, courses, audits, docs, blog posts
public/        OpenAPI files, also used to draw the API reference page
test/          Tests
```

## Not included

Single sign-on, background monitoring, and limits per plan. Every tool is available on every plan.
