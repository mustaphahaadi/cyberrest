import crypto from "node:crypto"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import zlib from "node:zlib"
import { fileURLToPath } from "node:url"
import { createReporter } from "./alerts.js"
import { createApp } from "./app.js"
import { scheduleBackups } from "./backup.js"

process.env.NODE_ENV ??= "production"
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const dist = path.join(root, "dist")
const indexFile = path.join(dist, "index.html")
if (!fs.existsSync(indexFile)) {
  console.error("dist/ is missing. Run `npm run build` first.")
  process.exit(1)
}

// Without a fixed address, links in emails would use whatever host name the request claims.
if (process.env.NODE_ENV === "production" && !process.env.PUBLIC_URL && (process.env.RESEND_API_KEY || process.env.STRIPE_SECRET_KEY)) {
  console.error("Set PUBLIC_URL (for example https://app.example.com) before turning on email or payments.")
  process.exit(1)
}
if (Boolean(process.env.STRIPE_SECRET_KEY) !== Boolean(process.env.STRIPE_WEBHOOK_SECRET))
  console.warn("Payments stay off until both STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET are set.")
if (Boolean(process.env.RESEND_API_KEY) !== Boolean(process.env.MAIL_FROM))
  console.warn("Email stays off until both RESEND_API_KEY and MAIL_FROM are set.")

const dataDir = process.env.DATA_DIR || path.join(root, "server", "data")
const onError = createReporter(process.env.ERROR_WEBHOOK_URL)
const { handler, db, close } = await createApp({ dataDir, onError })
const stopBackups = process.env.BACKUPS === "0" ? () => {} : scheduleBackups(db.raw, {
  dir: process.env.BACKUP_DIR || path.join(dataDir, "backups"),
  keep: Math.max(1, Number(process.env.BACKUP_KEEP) || 14),
  log: console.log,
  onError: (err) => { console.error("Backup failed:", err); onError(err, "Daily backup") },
})
const html = fs.readFileSync(indexFile)
// index.html has one small inline script (theme before first paint); allow exactly that script by hash.
const inline = [...html.toString().matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(([, code]) => `'sha256-${crypto.createHash("sha256").update(code).digest("base64")}'`).join(" ")
const HEADERS = {
  "content-security-policy": [
    "default-src 'self'", `script-src 'self' ${inline}`, "style-src 'self' 'unsafe-inline'",
    "font-src 'self'", "img-src 'self' data: blob: https:",
    "connect-src 'self' https://api.pwnedpasswords.com https://haveibeenpwned.com https://api.osv.dev https://cloudflare-dns.com",
    "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
  ].join("; "),
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
}
if (process.env.PUBLIC_URL?.startsWith("https:")) HEADERS["strict-transport-security"] = "max-age=31536000"
const TYPES = {
  ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".yaml": "application/yaml", ".ico": "image/x-icon",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain",
}

const zipped = new Map()
/** Sends a file from dist/, compressed when the browser accepts it. Files there never change while running. */
function send(req, res, headers, key, read) {
  const small = /text|json|yaml|svg/.test(headers["content-type"]) && /\bgzip\b/.test(req.headers["accept-encoding"] || "")
  if (small && !zipped.has(key)) zipped.set(key, zlib.gzipSync(read()))
  const body = small ? zipped.get(key) : read()
  res.writeHead(200, { ...headers, "content-length": body.length, vary: "accept-encoding", ...(small && { "content-encoding": "gzip" }) })
  res.end(req.method === "HEAD" ? undefined : body)
}

const server = http.createServer((req, res) => {
  for (const [name, value] of Object.entries(HEADERS)) res.setHeader(name, value)
  handler(req, res, () => {
    if (req.method !== "GET" && req.method !== "HEAD") return res.writeHead(405).end()
    let pathname
    try {
      pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname)
    } catch {
      return res.writeHead(400).end()
    }
    const file = path.join(dist, path.normalize(pathname))
    const type = TYPES[path.extname(file)]
    if (type && file.startsWith(dist + path.sep) && fs.existsSync(file)) {
      return send(req, res, { "content-type": type, "cache-control": pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache" }, file, () => fs.readFileSync(file))
    }
    if (type) return res.writeHead(404).end()
    send(req, res, { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" }, indexFile, () => html)
  })
})
const port = Number(process.env.PORT || 3000)
server.listen(port, process.env.HOST || "127.0.0.1", () => console.log(`CyberRest is running on http://localhost:${port}`))

// Finish requests in progress before stopping, so a deploy does not cut anyone off.
let stopping = false
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => {
  if (stopping) process.exit(1)
  stopping = true
  stopBackups()
  server.close(() => { close(); process.exit(0) })
  server.closeIdleConnections()
  setTimeout(() => process.exit(1), 10000).unref()
})
process.on("unhandledRejection", (err) => { console.error("Unhandled rejection:", err); onError(err, "Background work") })
process.on("uncaughtException", async (err) => {
  console.error("Uncaught exception:", err)
  await onError(err, "Server crash")
  process.exit(1)
})
