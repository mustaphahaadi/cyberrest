import assert from "node:assert/strict"
import crypto from "node:crypto"
import http from "node:http"
import { after, test } from "node:test"
import { createApp } from "../server/app.js"
import { base32Decode, base32Encode, totp } from "../server/crypto.js"
import { checkWebhookUrl, isPrivateIPv4, isPublicAddress } from "../server/net.js"

const servers = []
after(() => servers.forEach((s) => s.close()))

async function setup(env = {}) {
  const clock = { t: Date.parse("2026-06-01T12:00:00Z") }
  const logs = []
  const app = await createApp({ dbFile: ":memory:", env, now: () => clock.t, log: (...a) => logs.push(a.join(" ")) })
  const server = http.createServer((req, res) => app.handler(req, res, () => res.writeHead(404).end()))
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  servers.push(server)
  const base = `http://127.0.0.1:${server.address().port}`
  const client = () => {
    let cookie = ""
    return async (method, path, body, headers = {}) => {
      const res = await fetch(base + "/api" + path, {
        method, headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }), ...headers },
        body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
      })
      const set = res.headers.get("set-cookie")
      if (set) cookie = set.split(";")[0]
      return { status: res.status, data: await res.json(), set }
    }
  }
  return { app, base, client, clock, logs }
}
const join = async (call, name, extra = {}) => call("POST", "/auth/register", { name, email: `${name}@x.io`, password: "correct horse", ...extra })

test("TOTP matches the RFC 6238 vector", () => {
  const secret = base32Encode(Buffer.from("12345678901234567890"))
  assert.equal(base32Decode(secret).toString(), "12345678901234567890")
  assert.equal(totp(secret, Math.floor(59 / 30)), "287082")
  assert.equal(totp(secret, Math.floor(1111111109 / 30)), "081804")
})

test("address rules", () => {
  assert.ok(isPrivateIPv4("192.168.1.1") && isPrivateIPv4("172.31.0.1"))
  assert.ok(!isPrivateIPv4("8.8.8.8") && !isPrivateIPv4("172.32.0.1") && !isPrivateIPv4("example.com"))
  for (const ip of ["127.0.0.1", "169.254.169.254", "10.0.0.1", "::1", "::ffff:127.0.0.1", "fd00::1", "fe80::1", "64:ff9b::7f00:1"]) assert.ok(!isPublicAddress(ip), ip)
  assert.ok(isPublicAddress("1.1.1.1") && isPublicAddress("2606:4700::1111"))
  assert.ok(checkWebhookUrl("http://example.com") && checkWebhookUrl("https://127.0.0.1/x") && checkWebhookUrl("https://[::1]/") && checkWebhookUrl("https://2130706433/"))
  assert.equal(checkWebhookUrl("https://hooks.slack.com/x"), null)
})

test("first account is admin, later ones are viewers; sessions and roles are enforced", async () => {
  const { client } = await setup({ NODE_ENV: "production" })
  const [admin, viewer, anon] = [client(), client(), client()]
  const first = await join(admin, "ada")
  assert.equal(first.data.user.role, "admin")
  assert.match(first.set, /HttpOnly; SameSite=Lax/)
  assert.equal((await join(viewer, "vic")).data.user.role, "viewer")
  assert.equal((await join(client(), "vic")).status, 409)
  assert.equal((await anon("GET", "/me")).status, 401)
  assert.equal((await viewer("GET", "/admin/overview")).status, 403)
  assert.equal((await viewer("PATCH", "/admin/users/2", { role: "admin" })).status, 403)
  assert.equal((await viewer("POST", "/keys", { label: "x" })).status, 403)
  assert.equal((await admin("GET", "/admin/overview")).status, 200)
  assert.equal((await admin("PATCH", "/admin/users/1", { role: "viewer" })).status, 400, "last admin is protected")
  await admin("PATCH", "/admin/users/2", { status: "suspended" })
  assert.equal((await viewer("GET", "/me")).status, 401, "suspension ends live sessions")
  assert.equal((await viewer("POST", "/auth/login", { email: "vic@x.io", password: "correct horse" })).status, 403)
  assert.equal((await admin("POST", "/auth/login", { email: "demo@example.com", password: "password" })).status, 401, "no demo account in production")
})

test("cross-site and non-JSON writes are refused", async () => {
  const { client } = await setup()
  const c = client()
  await join(c, "ada")
  assert.equal((await c("POST", "/events", { tool: "t", summary: "s" }, { origin: "https://evil.example" })).status, 403)
  assert.equal((await c("POST", "/events", { tool: "t", summary: "s" }, { origin: "null" })).status, 403)
  assert.equal((await c("POST", "/events", "tool=t", { "content-type": "text/plain" })).status, 415)
  assert.equal((await c("POST", "/events", "{", {})).status, 400)
  assert.equal((await c("POST", "/events", { tool: "t", summary: "s" })).status, 200)
})

test("login is throttled", async () => {
  const { client, clock } = await setup()
  const c = client()
  for (let i = 0; i < 10; i++) assert.equal((await c("POST", "/auth/login", { email: "demo@example.com", password: "nope" })).status, 401)
  assert.equal((await c("POST", "/auth/login", { email: "demo@example.com", password: "password" })).status, 429)
  clock.t += 16 * 60000
  assert.equal((await c("POST", "/auth/login", { email: "demo@example.com", password: "password" })).status, 200)
})

test("MFA: enrol, sign in, no code reuse, recovery codes work once, policy blocks the rest", async () => {
  const { client, clock } = await setup()
  const [admin, other] = [client(), client()]
  await join(admin, "ada")
  await join(other, "vic")
  assert.equal((await admin("PATCH", "/admin/policies/require-mfa", { enabled: true })).status, 400, "own MFA first")
  const { secret } = (await admin("POST", "/me/mfa/setup", {})).data
  const code = () => totp(secret, Math.floor(clock.t / 30000))
  assert.equal((await admin("POST", "/me/mfa/enable", { code: "000000" })).status, 400)
  const { recoveryCodes } = (await admin("POST", "/me/mfa/enable", { code: code() })).data
  assert.equal(recoveryCodes.length, 8)
  const creds = { email: "ada@x.io", password: "correct horse" }
  const again = client()
  assert.equal((await again("POST", "/auth/login", creds)).data.mfaRequired, true)
  assert.equal((await again("POST", "/auth/login", { ...creds, code: code() })).status, 401, "enrolment code is spent")
  clock.t += 30000
  assert.equal((await again("POST", "/auth/login", { ...creds, code: code() })).status, 200)
  assert.equal((await again("POST", "/auth/login", { ...creds, code: recoveryCodes[0] })).status, 200)
  assert.equal((await again("POST", "/auth/login", { ...creds, code: recoveryCodes[0] })).status, 401)
  assert.equal((await admin("PATCH", "/admin/policies/require-mfa", { enabled: true })).status, 200)
  assert.equal((await other("GET", "/stats")).data.mustEnrollMfa, true)
  assert.equal((await other("POST", "/me/mfa/setup", {})).status, 200)
})

test("password reset works once, ends sessions, and does not reveal accounts", async () => {
  const { client, logs, clock } = await setup()
  const c = client()
  await join(c, "ada")
  const known = await client()("POST", "/auth/forgot", { email: "ada@x.io" })
  const unknown = await client()("POST", "/auth/forgot", { email: "nobody@x.io" })
  assert.deepEqual(known.data, unknown.data)
  const token = /token=(\S+)/.exec(logs.join("\n"))[1]
  assert.equal((await client()("POST", "/auth/reset", { token, password: "short" })).status, 400)
  assert.equal((await client()("POST", "/auth/reset", { token, password: "another pass" })).status, 200)
  assert.equal((await client()("POST", "/auth/reset", { token, password: "another pass" })).status, 400)
  assert.equal((await c("GET", "/me")).status, 401)
  assert.equal((await c("POST", "/auth/login", { email: "ada@x.io", password: "another pass" })).status, 200)
  await client()("POST", "/auth/forgot", { email: "ada@x.io" })
  const late = [...logs.join("\n").matchAll(/token=(\S+)/g)].at(-1)[1]
  clock.t += 31 * 60000
  assert.equal((await client()("POST", "/auth/reset", { token: late, password: "another pass" })).status, 400)
})

test("invites set the role, are bound to the email, and work when sign-up is closed", async () => {
  const { client } = await setup()
  const admin = client()
  await join(admin, "ada")
  await admin("PATCH", "/admin/policies/open-signup", { enabled: false })
  assert.equal((await join(client(), "eve")).status, 403)
  const { link } = (await admin("POST", "/admin/invites", { email: "ann@x.io", role: "analyst" })).data
  const invite = new URL(link).searchParams.get("invite")
  assert.equal((await join(client(), "eve", { invite })).status, 400)
  assert.equal((await join(client(), "ann", { invite })).data.user.role, "analyst")
  assert.equal((await join(client(), "bob", { invite })).status, 400)
})

test("someone invited by the demo account keeps the invited role, even as the first real person", async () => {
  const { client } = await setup({ DEMO_ACCOUNT: "1" })
  const demo = client()
  assert.equal((await demo("POST", "/auth/login", { email: "demo@example.com", password: "password" })).status, 200)
  const { link } = (await demo("POST", "/admin/invites", { email: "ann@x.io", role: "analyst" })).data
  const invite = new URL(link).searchParams.get("invite")
  assert.equal((await join(client(), "ann", { invite })).data.user.role, "analyst")
})

test("idle timeout, IP allowlist and key rotation policies are enforced", async () => {
  const { client, clock, base } = await setup()
  const admin = client()
  await join(admin, "ada")
  assert.equal((await admin("PATCH", "/admin/policies/ip-allowlist", { enabled: true, value: "10.0.0.0/8" })).status, 400, "lock-out guard")
  assert.equal((await admin("PATCH", "/admin/policies/ip-allowlist", { enabled: true, value: "127.0.0.0/8" })).status, 200)
  assert.equal((await admin("GET", "/admin/overview")).status, 200)
  const { token } = (await admin("POST", "/keys", { label: "ci" })).data
  const v1 = (path, opts = {}) => fetch(`${base}/api/v1${path}`, { ...opts, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" } })
  assert.equal((await v1("/me")).status, 200)
  assert.equal((await v1("/events", { method: "POST", body: JSON.stringify({ tool: "ci", summary: "ok", severity: "low" }) })).status, 200)
  assert.equal((await (await v1("/events")).json())[0].tool, "ci")
  assert.ok(!JSON.stringify((await admin("GET", "/keys")).data).includes(token))
  await admin("PATCH", "/admin/policies/idle-timeout", { enabled: true })
  clock.t += 16 * 60000
  assert.equal((await admin("GET", "/me")).status, 401)
  clock.t += 91 * 86400000
  assert.equal((await v1("/me")).status, 401)
})

test("people only see their own events and tickets; admins see all", async () => {
  const { client } = await setup()
  const [admin, a, b] = [client(), client(), client()]
  await join(admin, "ada"); await join(a, "ann"); await join(b, "bob")
  await a("POST", "/events", { tool: "phishing-detector", severity: "medium", summary: "x" })
  const { id } = (await a("POST", "/tickets", { subject: "Help", category: "general", priority: "low", description: "d" })).data
  assert.equal((await b("GET", "/events")).data.length, 0)
  assert.equal((await b("GET", "/stats")).data.total, 0)
  assert.equal((await b("GET", "/tickets")).data.length, 0)
  assert.equal((await b("POST", `/tickets/${id}/messages`, { body: "hi" })).status, 404)
  assert.equal((await admin("POST", `/tickets/${id}/messages`, { body: "hi" })).status, 200)
  assert.equal((await a("GET", "/tickets")).data[0].messages.length, 2)
  assert.equal((await admin("GET", "/stats")).data.total, 1)
})

test("audit log is append-only and tamper-evident", async () => {
  const { app, client } = await setup()
  await join(client(), "ada")
  assert.equal(app.db.auditIntact(), true)
  assert.throws(() => app.db.raw.exec("UPDATE audit SET actor = 'x'"), /append-only/)
  assert.throws(() => app.db.raw.exec("DELETE FROM audit"), /append-only/)
  app.db.raw.exec("DROP TRIGGER audit_no_update; UPDATE audit SET actor = 'x'")
  assert.equal(app.db.auditIntact(), false)
})

test("port scan refuses public targets and reports a real open port", async () => {
  const { client } = await setup()
  const c = client()
  await c("POST", "/auth/login", { email: "demo@example.com", password: "password" })
  assert.equal((await c("POST", "/scan/ports", { host: "8.8.8.8" })).status, 400)
  assert.equal((await c("POST", "/scan/ports", { host: "example.com" })).status, 400)
  const { data } = await c("POST", "/scan/ports", { host: "localhost" })
  assert.ok(data.ports.length > 10 && data.ports.every((p) => ["open", "closed", "filtered"].includes(p.state)))
})

test("Stripe webhooks need a valid signature and update the plan", async () => {
  const { client } = await setup({ STRIPE_WEBHOOK_SECRET: "whsec", STRIPE_SECRET_KEY: "" })
  const c = client()
  await join(c, "ada")
  const now = Date.parse("2026-06-01T12:00:00Z") / 1000
  const body = JSON.stringify({ type: "checkout.session.completed", created: now, data: { object: { customer: "cus", subscription: "sub", metadata: { plan: "premium", cycle: "monthly" } } } })
  const sig = (t) => `t=${t},v1=${crypto.createHmac("sha256", "whsec").update(`${t}.${body}`).digest("hex")}`
  assert.equal((await c("POST", "/billing/webhook", body, { "stripe-signature": `t=${now},v1=00` })).status, 400)
  assert.equal((await c("POST", "/billing/webhook", body, { "stripe-signature": sig(now - 900) })).status, 400)
  assert.equal((await c("GET", "/billing")).data.plan, "free")
  assert.equal((await c("POST", "/billing/webhook", body, { "stripe-signature": sig(now) })).status, 200)
  assert.equal((await c("GET", "/billing")).data.plan, "premium")
  assert.equal((await c("POST", "/billing/checkout", { plan: "business", cycle: "monthly" })).status, 501)
})
