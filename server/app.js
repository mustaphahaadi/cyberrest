import crypto from "node:crypto"
import path from "node:path"
import { applyStripeEvent, checkoutParams, PRICES, stripe, verifyStripeSignature } from "./billing.js"
import { base32Encode, createSealer, hashPassword, randomToken, sha256, verifyPassword, verifyTotp } from "./crypto.js"
import { openDb } from "./db.js"
import { checkWebhookUrl, isPrivateIPv4, postJson, probePort, SCAN_PORTS } from "./net.js"

const DAY = 86400000
const SESSION_MAX = 14 * DAY
const IDLE_MAX = 15 * 60000
const KEY_MAX = 90 * DAY
const ROLES = ["viewer", "analyst", "admin"]
const SEVERITIES = ["info", "low", "medium", "high", "critical"]
const COOKIE = "cyberrest_session"
const KEV_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"

const fail = (status, message, extra) => Object.assign(new Error(message), { status, expose: true, extra })
const isEmail = (v) => typeof v === "string" && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

function text(value, label, max, { min = 1 } = {}) {
  const clean = typeof value === "string" ? value.trim() : ""
  if (clean.length < min) throw fail(400, `${label} is required`)
  if (clean.length > max) throw fail(400, `${label} must be ${max} characters or fewer`)
  return clean
}
function oneOf(value, options, label) {
  if (!options.includes(value)) throw fail(400, `${label} is not valid`)
  return value
}
function email(value) {
  if (!isEmail(value)) throw fail(400, "Enter a valid email address")
  return value.trim().toLowerCase()
}
function newPassword(value) {
  if (typeof value !== "string" || value.length < 8) throw fail(400, "Password must be at least 8 characters")
  if (value.length > 256) throw fail(400, "Password must be 256 characters or fewer")
  return value
}

function ipMatches(ip, list) {
  return list.split(/[\s,]+/).filter(Boolean).some((entry) => {
    const [base, bits = "32"] = entry.split("/")
    if (base === ip) return true
    const num = (v) => v.split(".").reduce((acc, part) => acc * 256 + Number(part), 0)
    if (![base, ip].every((v) => /^\d+\.\d+\.\d+\.\d+$/.test(v))) return false
    const size = 2 ** (32 - Number(bits))
    return Math.floor(num(base) / size) === Math.floor(num(ip) / size)
  })
}

export async function createApp({ dataDir, dbFile, env = process.env, now = Date.now, log = console.log } = {}) {
  const production = env.NODE_ENV === "production"
  const db = openDb(dbFile || path.join(dataDir, "cyberrest.db"), now)
  const sealer = createSealer({ secret: env.APP_SECRET, keyFile: dataDir && path.join(dataDir, "secret.key") })
  const demoEnabled = env.DEMO_ACCOUNT ? env.DEMO_ACCOUNT === "1" : !production
  const lanScan = env.ENABLE_LAN_SCAN ? env.ENABLE_LAN_SCAN === "1" : !production
  const mailReady = Boolean(env.RESEND_API_KEY && env.MAIL_FROM)
  const dummyHash = await hashPassword(randomToken())

  if (demoEnabled && !db.get("SELECT 1 FROM users WHERE is_demo = 1")) {
    db.run("INSERT INTO users (name, email, password, role, is_demo, created) VALUES (?,?,?,?,1,?)",
      "Demo User", "demo@example.com", await hashPassword("password"), "admin", now())
  }

  // ---- helpers ----
  const attempts = new Map()
  function throttle(key, limit, windowMs) {
    const t = now()
    if (attempts.size > 5000) for (const [k, v] of attempts) if (v.until < t) attempts.delete(k)
    let entry = attempts.get(key)
    if (!entry || entry.until < t) attempts.set(key, (entry = { count: 0, until: t + windowMs }))
    if (++entry.count > limit) throw fail(429, "Too many attempts. Wait a few minutes and try again.")
  }

  async function sendMail(to, subject, body) {
    if (!mailReady) {
      if (!production) log(`\n[mail not configured] To: ${to}\n${subject}\n${body}\n`)
      return production ? "unavailable" : "console"
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: env.MAIL_FROM, to, subject, text: body }),
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) throw new Error(`Mail provider answered ${res.status}`)
    return "email"
  }
  const mailQuietly = (...args) => sendMail(...args).catch((err) => log("Mail failed:", err.message))

  const pref = (userId, key, fallback) => {
    const row = db.get("SELECT value FROM prefs WHERE user_id = ? AND key = ?", userId, key)
    return row ? JSON.parse(row.value) : fallback
  }
  const mfaBlocked = (user) => Boolean(db.policy("require-mfa").enabled) && !user.mfa_enabled
  const publicUser = (u) => ({
    id: u.id, name: u.name, email: u.email, role: u.role, status: u.status, company: u.company, phone: u.phone,
    mfa: Boolean(u.mfa_enabled), created: u.created, lastSeen: u.last_seen, mustEnrollMfa: mfaBlocked(u),
  })
  const originOf = (ctx) => env.PUBLIC_URL?.replace(/\/$/, "") || `${ctx.secure ? "https" : "http"}://${ctx.req.headers.host}`
  const plan = () => db.get("SELECT * FROM billing WHERE id = 1")

  function startSession(ctx, user) {
    const token = randomToken()
    const agent = String(ctx.req.headers["user-agent"] || "").slice(0, 300)
    const known = db.get("SELECT 1 FROM sessions WHERE user_id = ? AND agent = ?", user.id, agent)
    db.run("INSERT INTO sessions (token, user_id, ip, agent, created, last_seen) VALUES (?,?,?,?,?,?)",
      sha256(token), user.id, ctx.ip, agent, now(), now())
    db.run("UPDATE users SET last_seen = ? WHERE id = ?", now(), user.id)
    setCookie(ctx, token, SESSION_MAX / 1000)
    if (!known && user.last_seen && pref(user.id, "notifications", {}).loginAlerts)
      mailQuietly(user.email, "New sign-in to CyberRest", `A new device signed in from ${ctx.ip}.\n${agent}`)
  }
  function setCookie(ctx, value, maxAge) {
    ctx.res.setHeader("set-cookie", `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${ctx.secure ? "; Secure" : ""}`)
  }
  function useSecondFactor(user, code) {
    const clean = String(code || "").replace(/[\s-]/g, "").toLowerCase()
    if (/^\d{6}$/.test(clean)) {
      const step = verifyTotp(sealer.open(user.mfa_secret), clean, now(), user.mfa_last_step)
      if (!step) return false
      db.run("UPDATE users SET mfa_last_step = ? WHERE id = ?", step, user.id)
      return true
    }
    const codes = JSON.parse(user.recovery)
    const index = codes.indexOf(sha256(clean))
    if (index < 0) return false
    codes.splice(index, 1)
    db.run("UPDATE users SET recovery = ? WHERE id = ?", JSON.stringify(codes), user.id)
    db.audit(user.email, "mfa.recovery_code_used", user.email, "warning")
    return true
  }
  function guardLastAdmin(target) {
    const admins = db.get("SELECT COUNT(*) n FROM users WHERE role = 'admin' AND status = 'active'").n
    if (target.role === "admin" && target.status === "active" && admins <= 1)
      throw fail(400, "The workspace needs at least one active admin")
  }
  const findUser = (id) => db.get("SELECT * FROM users WHERE id = ?", Number(id)) || (() => { throw fail(404, "User not found") })()

  async function deliver(hook, payload) {
    const line = `[${payload.severity}] ${payload.tool}: ${payload.summary}`
    const body = JSON.stringify(hook.kind === "slack" ? { text: line } : hook.kind === "discord" ? { content: line, allowed_mentions: { parse: [] } } : payload)
    const signature = crypto.createHmac("sha256", sealer.open(hook.secret)).update(body).digest("hex")
    let status
    try {
      status = `HTTP ${await postJson(hook.url, body, { "x-cyberrest-signature": `sha256=${signature}` })}`
    } catch (err) {
      status = err.message
    }
    db.run("UPDATE webhooks SET last_status = ?, last_ts = ? WHERE id = ?", status, now(), hook.id)
    return status
  }
  function recordEvent(user, body) {
    const event = {
      tool: text(body.tool, "Tool", 60),
      severity: oneOf(body.severity ?? "info", SEVERITIES, "Severity"),
      summary: text(body.summary, "Summary", 300),
      score: Number.isFinite(body.score) ? Math.max(0, Math.min(100, Math.round(body.score))) : null,
    }
    const { lastInsertRowid } = db.run("INSERT INTO events (ts, user_id, tool, severity, summary, score) VALUES (?,?,?,?,?,?)",
      now(), user.id, event.tool, event.severity, event.summary, event.score)
    if (event.severity === "high" || event.severity === "critical") {
      const payload = { type: "event", id: Number(lastInsertRowid), ts: now(), user: user.email, ...event }
      for (const hook of db.all("SELECT * FROM webhooks WHERE enabled = 1")) deliver(hook, payload)
      if (pref(user.id, "notifications", {}).criticalAlerts)
        mailQuietly(user.email, `CyberRest ${event.severity} finding: ${event.tool}`, event.summary)
    }
    return { id: Number(lastInsertRowid) }
  }
  const eventScope = (user) => (user.role === "admin" ? ["1 = 1", []] : ["user_id = ?", [user.id]])
  function listEvents(user, limit) {
    const [where, args] = eventScope(user)
    return db.all(`SELECT e.id, e.ts, e.tool, e.severity, e.summary, e.score, u.email user FROM events e JOIN users u ON u.id = e.user_id
      WHERE ${where} ORDER BY e.id DESC LIMIT ?`, ...args, Math.max(1, Math.min(200, Number(limit) || 50)))
  }
  function stats(user, daysParam) {
    const days = Math.max(1, Math.min(365, Number(daysParam) || 30))
    const since = now() - days * DAY
    const [where, args] = eventScope(user)
    const q = (sql) => db.all(sql.replace("$W", `ts >= ? AND ${where}`), since, ...args)
    return {
      days,
      scope: user.role === "admin" ? "workspace" : "personal",
      total: q("SELECT COUNT(*) n FROM events WHERE $W")[0].n,
      byDay: q("SELECT date(ts / 1000, 'unixepoch') day, COUNT(*) n FROM events WHERE $W GROUP BY day ORDER BY day"),
      byTool: q("SELECT tool, COUNT(*) n FROM events WHERE $W GROUP BY tool ORDER BY n DESC"),
      bySeverity: q("SELECT severity, COUNT(*) n FROM events WHERE $W GROUP BY severity"),
      auditScores: q("SELECT ts, score FROM events WHERE $W AND tool = 'security-audit' AND score IS NOT NULL ORDER BY ts"),
      activeUsers: q("SELECT COUNT(DISTINCT user_id) n FROM events WHERE $W")[0].n,
      // Lifetime for the signed-in user; drives the onboarding checklist.
      toolsUsed: db.all("SELECT DISTINCT tool FROM events WHERE user_id = ?", user.id).map((row) => row.tool),
    }
  }

  let kev = null
  async function news() {
    if (!kev || now() - kev.fetched > 3600000) {
      try {
        const res = await fetch(KEV_URL, { signal: AbortSignal.timeout(20000) })
        if (!res.ok) throw new Error(`CISA answered ${res.status}`)
        const data = await res.json()
        const items = data.vulnerabilities
          .sort((a, b) => b.dateAdded.localeCompare(a.dateAdded))
          .slice(0, 150)
          .map((v) => ({
            id: v.cveID, title: v.vulnerabilityName, vendor: v.vendorProject, product: v.product, added: v.dateAdded,
            due: v.dueDate, summary: v.shortDescription, action: v.requiredAction, ransomware: v.knownRansomwareCampaignUse === "Known",
          }))
        kev = { fetched: now(), items }
      } catch (err) {
        log("KEV feed:", err.message)
        if (!kev) throw fail(502, "The CISA feed could not be reached. Try again shortly.")
      }
    }
    return kev
  }

  // ---- routes: [method, path, access, handler]; access is public | session (MFA setup allowed) | viewer | analyst | admin | key ----
  const routes = []
  const on = (method, pattern, access, handler) =>
    routes.push([method, new RegExp(`^/api${pattern.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`), access, handler])

  on("GET", "/health", "public", async () => {
    const started = performance.now()
    db.get("SELECT 1")
    return {
      status: "operational", time: now(),
      components: [
        { name: "API", status: "operational", detail: `Up ${Math.floor(process.uptime() / 60)} min` },
        { name: "Database", status: "operational", detail: `${(performance.now() - started).toFixed(2)} ms` },
        { name: "Email delivery", status: mailReady ? "operational" : "not configured" },
        { name: "Billing", status: env.STRIPE_SECRET_KEY ? "operational" : "not configured" },
        { name: "Email breach lookup", status: env.HIBP_API_KEY ? "operational" : "not configured" },
      ],
    }
  })
  on("GET", "/config", "public", () => ({
    demo: demoEnabled, openSignup: Boolean(db.policy("open-signup").enabled), lanScan,
    billing: Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET), emailBreach: Boolean(env.HIBP_API_KEY), mail: mailReady,
  }))

  on("POST", "/auth/register", "public", async (ctx) => {
    throttle(`register:${ctx.ip}`, 20, 3600000)
    const { body } = ctx
    const name = text(body.name, "Name", 100)
    const address = email(body.email)
    newPassword(body.password)
    let role = "viewer"
    let invite = null
    if (body.invite) {
      invite = db.get("SELECT * FROM invites WHERE token = ? AND expires > ?", sha256(String(body.invite)), now())
      if (!invite) throw fail(400, "This invitation has expired or was cancelled")
      if (invite.email.toLowerCase() !== address) throw fail(400, `This invitation is for ${invite.email}`)
      role = invite.role
    }
    const password = await hashPassword(body.password)
    // Checked after the await so two simultaneous sign-ups cannot both become the first admin.
    // An invitation always keeps the role it was given.
    if (!invite && !db.get("SELECT 1 FROM users WHERE is_demo = 0")) role = "admin"
    else if (!invite && !db.policy("open-signup").enabled) throw fail(403, "Sign-up is by invitation only. Ask an admin for a link.")
    if (db.get("SELECT 1 FROM users WHERE email = ?", address)) throw fail(409, "An account with that email already exists")
    const { lastInsertRowid } = db.run("INSERT INTO users (name, email, password, role, created) VALUES (?,?,?,?,?)", name, address, password, role, now())
    if (invite) db.run("DELETE FROM invites WHERE id = ?", invite.id)
    db.audit(address, "user.registered", `${address} as ${role}`)
    const user = findUser(lastInsertRowid)
    startSession(ctx, user)
    return { user: publicUser(user) }
  })
  on("POST", "/auth/login", "public", async (ctx) => {
    const address = String(ctx.body.email || "").trim().toLowerCase().slice(0, 254)
    throttle(`login:${ctx.ip}`, 50, 900000)
    throttle(`login:${ctx.ip}:${address}`, 10, 900000)
    const user = db.get("SELECT * FROM users WHERE email = ?", address)
    const valid = await verifyPassword(String(ctx.body.password || "").slice(0, 256), user?.password || dummyHash)
    if (!user || !valid || (user.is_demo && !demoEnabled)) {
      if (user) db.audit(address, "auth.login_failed", address, "warning")
      throw fail(401, "Invalid email or password")
    }
    if (user.status !== "active") throw fail(403, "This account is suspended. Contact an admin.")
    if (user.mfa_enabled) {
      if (!ctx.body.code) throw fail(401, "Enter your verification code", { mfaRequired: true })
      if (!useSecondFactor(findUser(user.id), ctx.body.code)) {
        db.audit(address, "auth.mfa_failed", address, "warning")
        throw fail(401, "That verification code is not valid", { mfaRequired: true })
      }
    }
    attempts.delete(`login:${ctx.ip}:${address}`)
    startSession(ctx, user)
    db.audit(address, "auth.login", ctx.ip)
    return { user: publicUser(user) }
  })
  on("POST", "/auth/logout", "session", (ctx) => {
    db.run("DELETE FROM sessions WHERE id = ?", ctx.session.id)
    setCookie(ctx, "", 0)
    return {}
  })
  const createReset = (ctx, user) => {
    const token = randomToken()
    db.run("DELETE FROM resets WHERE user_id = ?", user.id)
    db.run("INSERT INTO resets VALUES (?,?,?)", sha256(token), user.id, now() + 30 * 60000)
    return `${originOf(ctx)}/forgot-password?token=${token}`
  }
  on("POST", "/auth/forgot", "public", (ctx) => {
    throttle(`forgot:${ctx.ip}`, 10, 3600000)
    const user = db.get("SELECT * FROM users WHERE email = ? AND status = 'active'", email(ctx.body.email))
    // Not awaited, and the answer never depends on the account, so this cannot be used to find accounts.
    if (user && (mailReady || !production))
      mailQuietly(user.email, "Reset your CyberRest password", `This link works for 30 minutes:\n${createReset(ctx, user)}`)
    return { delivery: mailReady ? "email" : production ? "unavailable" : "console" }
  })
  on("POST", "/auth/reset", "public", async (ctx) => {
    throttle(`reset:${ctx.ip}`, 20, 3600000)
    const password = await hashPassword(newPassword(ctx.body.password))
    const token = sha256(String(ctx.body.token || ""))
    const reset = db.get("SELECT * FROM resets WHERE token = ? AND expires > ?", token, now())
    if (!reset) throw fail(400, "This reset link has expired. Request a new one.")
    db.run("DELETE FROM resets WHERE user_id = ?", reset.user_id)
    db.run("UPDATE users SET password = ? WHERE id = ?", password, reset.user_id)
    db.run("DELETE FROM sessions WHERE user_id = ?", reset.user_id)
    const user = findUser(reset.user_id)
    db.audit(user.email, "auth.password_reset", user.email)
    return {}
  })
  on("GET", "/invite/:token", "public", (ctx) => {
    const invite = db.get("SELECT email, role FROM invites WHERE token = ? AND expires > ?", sha256(ctx.params.token), now())
    if (!invite) throw fail(404, "This invitation has expired or was cancelled")
    return invite
  })

  on("GET", "/me", "session", (ctx) => ({ user: publicUser(ctx.user), plan: plan().plan }))
  on("PATCH", "/me", "viewer", async (ctx) => {
    const { body, user } = ctx
    const next = {
      name: text(body.name ?? user.name, "Name", 100), email: email(body.email ?? user.email),
      company: text(body.company ?? user.company, "Company", 100, { min: 0 }), phone: text(body.phone ?? user.phone, "Phone", 40, { min: 0 }),
    }
    if (next.email !== user.email.toLowerCase()) {
      if (user.is_demo) throw fail(400, "The demo account's email cannot be changed")
      if (!(await verifyPassword(String(body.password || ""), user.password))) throw fail(400, "Enter your current password to change your email")
      if (db.get("SELECT 1 FROM users WHERE email = ? AND id != ?", next.email, user.id)) throw fail(409, "That email is already in use")
      db.audit(user.email, "user.email_changed", next.email)
    }
    db.run("UPDATE users SET name = ?, email = ?, company = ?, phone = ? WHERE id = ?", next.name, next.email, next.company, next.phone, user.id)
    return { user: publicUser(findUser(user.id)) }
  })
  on("POST", "/me/password", "session", async (ctx) => {
    throttle(`password:${ctx.user.id}`, 10, 900000)
    if (ctx.user.is_demo) throw fail(400, "The demo account's password cannot be changed")
    if (!(await verifyPassword(String(ctx.body.current || ""), ctx.user.password))) throw fail(400, "Current password is incorrect")
    db.run("UPDATE users SET password = ? WHERE id = ?", await hashPassword(newPassword(ctx.body.password)), ctx.user.id)
    db.run("DELETE FROM sessions WHERE user_id = ? AND id != ?", ctx.user.id, ctx.session.id)
    db.audit(ctx.user.email, "auth.password_changed", ctx.user.email)
    return {}
  })
  on("POST", "/me/mfa/setup", "session", (ctx) => {
    if (ctx.user.mfa_enabled) throw fail(400, "Two-factor authentication is already on")
    const secret = base32Encode(crypto.randomBytes(20))
    db.run("UPDATE users SET mfa_secret = ? WHERE id = ?", sealer.seal(secret), ctx.user.id)
    return { secret, uri: `otpauth://totp/CyberRest:${encodeURIComponent(ctx.user.email)}?secret=${secret}&issuer=CyberRest` }
  })
  on("POST", "/me/mfa/enable", "session", (ctx) => {
    throttle(`mfa:${ctx.user.id}`, 10, 900000)
    if (ctx.user.mfa_enabled || !ctx.user.mfa_secret) throw fail(400, "Start setup again")
    const step = verifyTotp(sealer.open(ctx.user.mfa_secret), String(ctx.body.code || "").replace(/\s/g, ""), now())
    if (!step) throw fail(400, "That code does not match. Check your device's clock and try again.")
    const codes = Array.from({ length: 8 }, () => crypto.randomBytes(5).toString("hex"))
    db.run("UPDATE users SET mfa_enabled = 1, mfa_last_step = ?, recovery = ? WHERE id = ?", step, JSON.stringify(codes.map(sha256)), ctx.user.id)
    db.audit(ctx.user.email, "mfa.enabled", ctx.user.email)
    return { recoveryCodes: codes.map((c) => `${c.slice(0, 5)}-${c.slice(5)}`) }
  })
  on("POST", "/me/mfa/disable", "session", async (ctx) => {
    throttle(`mfa:${ctx.user.id}`, 10, 900000)
    if (!(await verifyPassword(String(ctx.body.password || ""), ctx.user.password))) throw fail(400, "Password is incorrect")
    db.run("UPDATE users SET mfa_enabled = 0, mfa_secret = NULL, recovery = '[]' WHERE id = ?", ctx.user.id)
    db.audit(ctx.user.email, "mfa.disabled", ctx.user.email, "warning")
    return {}
  })
  on("GET", "/me/sessions", "viewer", (ctx) =>
    db.all("SELECT id, ip, agent, created, last_seen lastSeen FROM sessions WHERE user_id = ? ORDER BY last_seen DESC", ctx.user.id)
      .map((s) => ({ ...s, current: s.id === ctx.session.id })))
  on("DELETE", "/me/sessions/:id", "viewer", (ctx) => {
    db.run("DELETE FROM sessions WHERE id = ? AND user_id = ?", Number(ctx.params.id), ctx.user.id)
    return {}
  })

  on("GET", "/prefs/:key", "viewer", (ctx) => ({ value: pref(ctx.user.id, ctx.params.key, null) }))
  on("PUT", "/prefs/:key", "viewer", (ctx) => {
    if (!/^[a-z-]{1,40}$/.test(ctx.params.key)) throw fail(400, "Invalid key")
    db.run("INSERT INTO prefs VALUES (?,?,?) ON CONFLICT DO UPDATE SET value = excluded.value", ctx.user.id, ctx.params.key, JSON.stringify(ctx.body.value ?? null))
    return {}
  })

  on("POST", "/events", "viewer", (ctx) => recordEvent(ctx.user, ctx.body))
  on("GET", "/events", "viewer", (ctx) => listEvents(ctx.user, ctx.query.get("limit")))
  on("GET", "/stats", "viewer", (ctx) => stats(ctx.user, ctx.query.get("days")))

  on("GET", "/keys", "viewer", (ctx) =>
    db.all("SELECT id, label, prefix, created, last_used lastUsed FROM api_keys WHERE user_id = ? ORDER BY id DESC", ctx.user.id)
      .map((k) => ({ ...k, expired: Boolean(db.policy("key-rotation").enabled) && now() - k.created > KEY_MAX })))
  on("POST", "/keys", "analyst", (ctx) => {
    const label = text(ctx.body.label, "Label", 60)
    const token = `cr_${randomToken(24)}`
    db.run("INSERT INTO api_keys (user_id, label, token, prefix, created) VALUES (?,?,?,?,?)", ctx.user.id, label, sha256(token), token.slice(0, 8), now())
    db.audit(ctx.user.email, "apikey.created", label)
    return { token }
  })
  on("DELETE", "/keys/:id", "viewer", (ctx) => {
    const key = db.get("SELECT * FROM api_keys WHERE id = ? AND user_id = ?", Number(ctx.params.id), ctx.user.id)
    if (!key) throw fail(404, "Key not found")
    db.run("DELETE FROM api_keys WHERE id = ?", key.id)
    db.audit(ctx.user.email, "apikey.revoked", key.label)
    return {}
  })

  // ---- support ----
  on("GET", "/tickets", "viewer", (ctx) => {
    const [where, args] = eventScope(ctx.user)
    return db.all(`SELECT t.*, u.email requester FROM tickets t JOIN users u ON u.id = t.user_id WHERE ${where} ORDER BY t.id DESC`, ...args)
      .map((t) => ({ ...t, messages: db.all("SELECT author, body, ts FROM ticket_messages WHERE ticket_id = ? ORDER BY id", t.id) }))
  })
  on("POST", "/tickets", "viewer", (ctx) => {
    throttle(`ticket:${ctx.user.id}`, 30, 3600000)
    const { body } = ctx
    const { lastInsertRowid } = db.run("INSERT INTO tickets (user_id, subject, category, priority, created) VALUES (?,?,?,?,?)",
      ctx.user.id, text(body.subject, "Subject", 150), oneOf(body.category, ["general", "security", "billing", "api"], "Category"),
      oneOf(body.priority, ["low", "medium", "high"], "Priority"), now())
    if (String(body.description || "").trim())
      db.run("INSERT INTO ticket_messages (ticket_id, author, body, ts) VALUES (?,?,?,?)", lastInsertRowid, ctx.user.email, text(body.description, "Description", 5000), now())
    return { id: Number(lastInsertRowid) }
  })
  const findTicket = (ctx) => {
    const ticket = db.get("SELECT * FROM tickets WHERE id = ?", Number(ctx.params.id))
    if (!ticket || (ticket.user_id !== ctx.user.id && ctx.user.role !== "admin")) throw fail(404, "Ticket not found")
    return ticket
  }
  on("POST", "/tickets/:id/messages", "viewer", (ctx) => {
    db.run("INSERT INTO ticket_messages (ticket_id, author, body, ts) VALUES (?,?,?,?)", findTicket(ctx).id, ctx.user.email, text(ctx.body.body, "Reply", 5000), now())
    return {}
  })
  on("PATCH", "/tickets/:id", "viewer", (ctx) => {
    db.run("UPDATE tickets SET status = ? WHERE id = ?", oneOf(ctx.body.status, ["open", "resolved"], "Status"), findTicket(ctx).id)
    return {}
  })
  on("POST", "/contact", "public", (ctx) => {
    throttle(`contact:${ctx.ip}`, 10, 3600000)
    const kind = oneOf(ctx.body.kind, ["contact", "newsletter"], "Kind")
    const address = email(ctx.body.email)
    if (kind === "newsletter") {
      if (!db.get("SELECT 1 FROM inbox WHERE kind = 'newsletter' AND email = ?", address))
        db.run("INSERT INTO inbox (kind, name, email, body, ts) VALUES ('newsletter', '', ?, '', ?)", address, now())
    } else {
      db.run("INSERT INTO inbox (kind, name, email, body, ts) VALUES ('contact', ?, ?, ?, ?)",
        text(ctx.body.name, "Name", 100), address, text(ctx.body.message, "Message", 5000), now())
    }
    return {}
  })

  // ---- admin ----
  on("GET", "/admin/overview", "admin", (ctx) => ({
    users: db.all("SELECT * FROM users ORDER BY id").map(publicUser),
    invites: db.all("SELECT id, email, role, created, expires FROM invites WHERE expires > ? ORDER BY id DESC", now()),
    policies: db.all("SELECT * FROM policies").map((p) => ({ ...p, enabled: Boolean(p.enabled) })),
    audit: db.all("SELECT id, ts, actor, action, target, result FROM audit ORDER BY id DESC LIMIT 500"),
    auditIntact: db.auditIntact(),
    inbox: db.all("SELECT * FROM inbox ORDER BY id DESC LIMIT 200"),
    ip: ctx.ip,
  }))
  on("PATCH", "/admin/users/:id", "admin", (ctx) => {
    const target = findUser(ctx.params.id)
    if (ctx.body.role && ctx.body.role !== target.role) {
      oneOf(ctx.body.role, ROLES, "Role")
      guardLastAdmin(target)
      db.run("UPDATE users SET role = ? WHERE id = ?", ctx.body.role, target.id)
      db.audit(ctx.user.email, "user.role_updated", `${target.email} → ${ctx.body.role}`)
    }
    if (ctx.body.status && ctx.body.status !== target.status) {
      oneOf(ctx.body.status, ["active", "suspended"], "Status")
      if (target.id === ctx.user.id) throw fail(400, "You cannot suspend yourself")
      guardLastAdmin(target)
      db.run("UPDATE users SET status = ? WHERE id = ?", ctx.body.status, target.id)
      if (ctx.body.status === "suspended") db.run("DELETE FROM sessions WHERE user_id = ?", target.id)
      db.audit(ctx.user.email, ctx.body.status === "suspended" ? "user.suspended" : "user.restored", target.email)
    }
    return {}
  })
  on("DELETE", "/admin/users/:id", "admin", (ctx) => {
    const target = findUser(ctx.params.id)
    if (target.id === ctx.user.id) throw fail(400, "You cannot remove yourself")
    if (target.is_demo) throw fail(400, "Turn the demo account off with DEMO_ACCOUNT=0 instead")
    guardLastAdmin(target)
    db.run("DELETE FROM users WHERE id = ?", target.id)
    db.audit(ctx.user.email, "user.removed", target.email)
    return {}
  })
  on("POST", "/admin/users/:id/reset", "admin", (ctx) => {
    const target = findUser(ctx.params.id)
    if (target.is_demo) throw fail(400, "The demo account's password cannot be changed")
    db.audit(ctx.user.email, "user.reset_link_created", target.email)
    return { link: createReset(ctx, target) }
  })
  on("POST", "/admin/invites", "admin", async (ctx) => {
    const address = email(ctx.body.email)
    const role = oneOf(ctx.body.role, ROLES, "Role")
    if (db.get("SELECT 1 FROM users WHERE email = ?", address)) throw fail(409, "That person already has an account")
    const token = randomToken()
    db.run("DELETE FROM invites WHERE email = ?", address)
    db.run("INSERT INTO invites (token, email, role, created, expires) VALUES (?,?,?,?,?)", sha256(token), address, role, now(), now() + 7 * DAY)
    db.audit(ctx.user.email, "invite.created", `${address} as ${role}`)
    const link = `${originOf(ctx)}/signup?invite=${token}`
    let emailed = false
    if (mailReady) {
      try {
        await sendMail(address, "You're invited to CyberRest", `${ctx.user.name} invited you. This link works for 7 days:\n${link}`)
        emailed = true
      } catch (err) {
        log("Mail failed:", err.message)
      }
    }
    return { link, emailed }
  })
  on("DELETE", "/admin/invites/:id", "admin", (ctx) => {
    const invite = db.get("SELECT * FROM invites WHERE id = ?", Number(ctx.params.id))
    if (!invite) throw fail(404, "Invitation not found")
    db.run("DELETE FROM invites WHERE id = ?", invite.id)
    db.audit(ctx.user.email, "invite.cancelled", invite.email)
    return {}
  })
  on("PATCH", "/admin/policies/:id", "admin", (ctx) => {
    const policy = db.policy(ctx.params.id)
    if (!policy) throw fail(404, "Policy not found")
    const enabled = Boolean(ctx.body.enabled ?? policy.enabled)
    const value = text(ctx.body.value ?? policy.value, "Value", 500, { min: 0 })
    if (policy.id === "ip-allowlist" && enabled && !ipMatches(ctx.ip, value))
      throw fail(400, `Add your own address (${ctx.ip}) to the list first, or you would lock yourself out`)
    if (policy.id === "require-mfa" && enabled && !ctx.user.mfa_enabled)
      throw fail(400, "Turn on two-factor authentication for your own account first")
    db.run("UPDATE policies SET enabled = ?, value = ? WHERE id = ?", enabled ? 1 : 0, value, policy.id)
    db.audit(ctx.user.email, enabled ? "policy.enabled" : "policy.disabled", policy.id, enabled ? "success" : "warning")
    return {}
  })

  on("GET", "/webhooks", "admin", () =>
    db.all("SELECT id, name, kind, url, enabled, last_status lastStatus, last_ts lastTs FROM webhooks ORDER BY id DESC")
      // Slack and Discord URLs are credentials, so only the host is ever sent back.
      .map((h) => ({ ...h, url: new URL(h.url).host, enabled: Boolean(h.enabled) })))
  on("POST", "/webhooks", "admin", (ctx) => {
    const url = text(ctx.body.url, "URL", 500)
    const problem = checkWebhookUrl(url)
    if (problem) throw fail(400, problem)
    const secret = randomToken(24)
    const name = text(ctx.body.name, "Name", 60)
    db.run("INSERT INTO webhooks (name, kind, url, secret, created) VALUES (?,?,?,?,?)", name,
      oneOf(ctx.body.kind, ["slack", "discord", "generic"], "Type"), url, sealer.seal(secret), now())
    db.audit(ctx.user.email, "webhook.created", name)
    return { secret }
  })
  const findHook = (ctx) => db.get("SELECT * FROM webhooks WHERE id = ?", Number(ctx.params.id)) || (() => { throw fail(404, "Webhook not found") })()
  on("PATCH", "/webhooks/:id", "admin", (ctx) => {
    db.run("UPDATE webhooks SET enabled = ? WHERE id = ?", ctx.body.enabled ? 1 : 0, findHook(ctx).id)
    return {}
  })
  on("DELETE", "/webhooks/:id", "admin", (ctx) => {
    const hook = findHook(ctx)
    db.run("DELETE FROM webhooks WHERE id = ?", hook.id)
    db.audit(ctx.user.email, "webhook.deleted", hook.name)
    return {}
  })
  on("POST", "/webhooks/:id/test", "admin", async (ctx) => {
    throttle(`hooktest:${ctx.user.id}`, 20, 600000)
    return { status: await deliver(findHook(ctx), { type: "test", ts: now(), user: ctx.user.email, tool: "api-integrations", severity: "info", summary: "Test message from CyberRest" }) }
  })

  // ---- tools that need a server ----
  on("GET", "/news", "viewer", () => news())
  on("GET", "/breach/email", "viewer", async (ctx) => {
    if (!env.HIBP_API_KEY) throw fail(501, "Email lookups need a Have I Been Pwned API key (HIBP_API_KEY) on the server")
    throttle(`hibp:${ctx.user.id}`, 10, 60000)
    const res = await fetch(`https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(email(ctx.query.get("email")))}?truncateResponse=false`, {
      headers: { "hibp-api-key": env.HIBP_API_KEY, "user-agent": "CyberRest" }, signal: AbortSignal.timeout(15000),
    })
    if (res.status === 404) return []
    if (!res.ok) throw fail(502, `Have I Been Pwned answered ${res.status}`)
    return res.json()
  })
  on("POST", "/scan/ports", "analyst", async (ctx) => {
    if (!lanScan) throw fail(403, "Port scanning is turned off on this server (ENABLE_LAN_SCAN)")
    throttle(`scan:${ctx.user.id}`, 20, 60000)
    const host = ctx.body.host === "localhost" ? "127.0.0.1" : String(ctx.body.host || "").trim()
    if (!isPrivateIPv4(host)) throw fail(400, "Only private addresses (10.x, 172.16–31.x, 192.168.x, 127.x) can be scanned")
    db.audit(ctx.user.email, "scan.ports", host)
    return { host, ports: await Promise.all(SCAN_PORTS.map(async ([port, service]) => ({ port, service, state: await probePort(host, port) }))) }
  })

  // ---- billing ----
  on("GET", "/billing", "viewer", async (ctx) => {
    const { customer, subscription, ...row } = plan()
    let invoices = []
    if (customer && env.STRIPE_SECRET_KEY && ctx.user.role === "admin") {
      const list = await stripe(env.STRIPE_SECRET_KEY, `invoices?customer=${encodeURIComponent(customer)}&limit=24`)
      invoices = list.data.map((i) => ({ id: i.id, ts: i.created * 1000, amount: i.total / 100, status: i.status, url: i.hosted_invoice_url }))
    }
    return { ...row, invoices, canCancel: Boolean(subscription) }
  })
  on("POST", "/billing/checkout", "admin", async (ctx) => {
    if (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) throw fail(501, "Payments are not set up on this server yet (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET)")
    if (plan().subscription) throw fail(400, "Cancel the current subscription before starting another")
    const chosen = oneOf(ctx.body.plan, Object.keys(PRICES), "Plan")
    const cycle = oneOf(ctx.body.cycle, ["monthly", "annually"], "Billing cycle")
    const session = await stripe(env.STRIPE_SECRET_KEY, "checkout/sessions", checkoutParams({ plan: chosen, cycle, email: ctx.user.email, origin: originOf(ctx) }))
    return { url: session.url }
  })
  on("POST", "/billing/cancel", "admin", async (ctx) => {
    const { subscription } = plan()
    if (!subscription) throw fail(400, "There is no subscription to cancel")
    await stripe(env.STRIPE_SECRET_KEY, `subscriptions/${encodeURIComponent(subscription)}`, { cancel_at_period_end: "true" })
    db.run("UPDATE billing SET cancelling = 1 WHERE id = 1")
    db.audit(ctx.user.email, "billing.cancelled", plan().plan, "warning")
    return {}
  })
  on("POST", "/billing/webhook", "stripe", (ctx) => {
    if (!env.STRIPE_WEBHOOK_SECRET || !verifyStripeSignature(ctx.raw, ctx.req.headers["stripe-signature"], env.STRIPE_WEBHOOK_SECRET, now()))
      throw fail(400, "Invalid signature")
    applyStripeEvent(db, ctx.body)
    return {}
  })

  // ---- public API (Bearer key) ----
  on("GET", "/v1/me", "key", (ctx) => publicUser(ctx.user))
  on("GET", "/v1/events", "key", (ctx) => listEvents(ctx.user, ctx.query.get("limit")))
  on("POST", "/v1/events", "key", (ctx) => recordEvent(ctx.user, ctx.body))
  on("GET", "/v1/stats", "key", (ctx) => stats(ctx.user, ctx.query.get("days")))

  // ---- request pipeline ----
  function authenticate(ctx, access) {
    if (access === "key") {
      const token = /^Bearer (.+)$/.exec(ctx.req.headers.authorization || "")?.[1]
      const key = token && db.get("SELECT * FROM api_keys WHERE token = ?", sha256(token))
      if (!key) throw fail(401, "Missing or invalid API key")
      if (db.policy("key-rotation").enabled && now() - key.created > KEY_MAX) throw fail(401, "This API key is over 90 days old. Create a new one.")
      ctx.user = findUser(key.user_id)
      if (ctx.user.status !== "active" || (ctx.user.is_demo && !demoEnabled)) throw fail(401, "Missing or invalid API key")
      throttle(`key:${key.id}`, 120, 60000)
      db.run("UPDATE api_keys SET last_used = ? WHERE id = ?", now(), key.id)
      return
    }
    const token = (ctx.req.headers.cookie || "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)
    const session = token && db.get("SELECT * FROM sessions WHERE token = ?", sha256(token))
    if (!session) throw fail(401, "Sign in to continue")
    const idle = Boolean(db.policy("idle-timeout").enabled) && now() - session.last_seen > IDLE_MAX
    const user = db.get("SELECT * FROM users WHERE id = ?", session.user_id)
    if (idle || now() - session.created > SESSION_MAX || user.status !== "active" || (user.is_demo && !demoEnabled)) {
      db.run("DELETE FROM sessions WHERE id = ?", session.id)
      throw fail(401, idle ? "You were signed out after 15 minutes of inactivity" : "Your session has ended. Sign in again.")
    }
    db.run("UPDATE sessions SET last_seen = ? WHERE id = ?", now(), session.id)
    db.run("UPDATE users SET last_seen = ? WHERE id = ?", now(), user.id)
    Object.assign(ctx, { session, user })
    if (access === "session") return
    if (mfaBlocked(user)) throw fail(403, "Set up two-factor authentication to continue", { mustEnrollMfa: true })
    if (ROLES.indexOf(user.role) < ROLES.indexOf(access)) throw fail(403, `This needs the ${access} role`)
    const allow = db.policy("ip-allowlist")
    if (access === "admin" && allow.enabled && !ipMatches(ctx.ip, allow.value)) throw fail(403, "Admin access is not allowed from this address")
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = []
      let size = 0
      req.on("data", (chunk) => {
        size += chunk.length
        if (size > 256 * 1024) {
          reject(fail(413, "Request is too large"))
          req.removeAllListeners("data")
          req.resume()
        } else chunks.push(chunk)
      })
      req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")))
      req.on("error", reject)
    })
  }

  async function handler(req, res, next) {
    const url = new URL(req.url, "http://localhost")
    if (!url.pathname.startsWith("/api/")) return next()
    const proxied = env.TRUST_PROXY === "1"
    const forwarded = proxied && req.headers["x-forwarded-for"]?.split(",").at(-1).trim()
    const ctx = {
      req, res, query: url.searchParams, body: {},
      ip: (forwarded || req.socket.remoteAddress || "").replace(/^::ffff:/, "").replace(/^::1$/, "127.0.0.1"),
      secure: Boolean(req.socket.encrypted) || (proxied && req.headers["x-forwarded-proto"] === "https"),
    }
    const reply = (status, data) => {
      res.statusCode = status
      res.setHeader("content-type", "application/json; charset=utf-8")
      res.setHeader("cache-control", "no-store")
      res.end(JSON.stringify(data))
    }
    try {
      const matching = routes.filter(([, re]) => re.test(url.pathname))
      const route = matching.find(([method]) => method === req.method)
      if (!route) throw fail(matching.length ? 405 : 404, matching.length ? "Method not allowed" : "Not found")
      const [, re, access, run] = route
      try {
        ctx.params = Object.fromEntries(Object.entries(re.exec(url.pathname).groups || {}).map(([k, v]) => [k, decodeURIComponent(v)]))
      } catch {
        throw fail(400, "Malformed URL")
      }
      if (req.method !== "GET") {
        // Cookie-authenticated writes must be same-origin JSON; a cross-site form can send neither.
        if (access !== "key" && access !== "stripe") {
          const origin = req.headers.origin
          const allowed = [req.headers.host, env.PUBLIC_URL && new URL(env.PUBLIC_URL).host]
          let host = null
          try {
            host = origin && new URL(origin).host
          } catch { /* "null" or malformed origins are refused below */ }
          if (origin && !allowed.includes(host)) throw fail(403, "Cross-site request refused")
        }
        ctx.raw = await readBody(req)
        if (ctx.raw || req.method !== "DELETE") {
          if (!/^application\/json/.test(req.headers["content-type"] || "")) throw fail(415, "Send JSON")
          try {
            ctx.body = JSON.parse(ctx.raw || "{}")
          } catch {
            throw fail(400, "Malformed JSON")
          }
          if (!ctx.body || typeof ctx.body !== "object" || Array.isArray(ctx.body)) throw fail(400, "Send a JSON object")
        }
      }
      if (access !== "public" && access !== "stripe") authenticate(ctx, access)
      reply(200, await run(ctx))
    } catch (err) {
      if (!err.expose) log(`${req.method} ${url.pathname}:`, err)
      reply(err.status || 500, { error: err.expose || err.status ? err.message : "Something went wrong on the server", ...err.extra })
    }
  }

  return { handler, db, close: () => db.raw.close() }
}
