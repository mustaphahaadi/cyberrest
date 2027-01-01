import assert from "node:assert/strict"
import crypto from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { after, test } from "node:test"
import { runBackup } from "../server/backup.js"
import { openDb } from "../server/db.js"
import { closeAll, invited, join, setup } from "./helpers.js"

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cyberrest-test-"))
after(() => { closeAll(); fs.rmSync(tmp, { recursive: true }) })

test("two customers cannot see or touch each other's data", async () => {
  const { client, base, app } = await setup({ DEMO_ACCOUNT: "0" })
  const [root, a, b, staffA] = [client(), client(), client(), client()]
  await join(root, "root")
  assert.equal((await join(a, "alice", { workspace: "Alpha" })).data.workspace.name, "Alpha")
  const bob = (await join(b, "bob", { workspace: "Beta" })).data
  assert.equal(bob.user.role, "admin")
  assert.equal(bob.user.operator, false)
  const ann = (await invited(a, staffA, "ann", "analyst")).data
  assert.equal(ann.workspace.name, "Alpha")

  await staffA("POST", "/events", { tool: "secret-tool", severity: "low", summary: "alpha-secret" })
  await a("POST", "/webhooks", { name: "alpha-hook", kind: "generic", url: "https://hooks.example.com/x" })
  const key = (await staffA("POST", "/keys", { label: "alpha-key" })).data.token
  const ticket = (await staffA("POST", "/tickets", { subject: "alpha-ticket", category: "general", priority: "low", audience: "platform" })).data.id
  await a("POST", "/admin/invites", { email: "pending@alpha.io", role: "viewer" })
  const inviteId = (await a("GET", "/admin/overview")).data.invites[0].id
  const hookId = (await a("GET", "/webhooks")).data[0].id
  const annId = ann.user.id

  // Nothing Beta can read mentions Alpha.
  for (const url of ["/me", "/events", "/stats", "/tickets", "/keys", "/webhooks", "/admin/overview", "/billing", "/me/export", "/workspace/export", "/me/sessions"]) {
    const res = await b("GET", url)
    assert.equal(res.status, 200, url)
    assert.ok(!/alpha|alice|ann@|pending/i.test(JSON.stringify(res.data)), `${url} leaks: ${JSON.stringify(res.data)}`)
  }
  // Nothing Beta can change reaches Alpha, and the answers do not confirm that the ids exist.
  for (const [method, url, body] of [
    ["PATCH", `/admin/users/${annId}`, { role: "viewer" }], ["PATCH", `/admin/users/${annId}`, { status: "suspended" }],
    ["DELETE", `/admin/users/${annId}`], ["POST", `/admin/users/${annId}/reset`, {}], ["DELETE", `/admin/invites/${inviteId}`],
    ["PATCH", `/webhooks/${hookId}`, { enabled: false }], ["DELETE", `/webhooks/${hookId}`], ["POST", `/webhooks/${hookId}/test`, {}],
    ["POST", `/tickets/${ticket}/messages`, { body: "x" }], ["PATCH", `/tickets/${ticket}`, { status: "resolved" }], ["DELETE", `/keys/1`],
    ["GET", "/platform"], ["PATCH", "/platform/settings", { openSignup: false }], ["PATCH", "/platform/workspaces/1", { status: "suspended" }],
  ]) assert.equal((await b(method, url, body)).status, 404, `${method} ${url}`)

  // Policies, logs and events stay in their own workspace.
  await b("PATCH", "/admin/policies/idle-timeout", { enabled: true })
  assert.equal((await a("GET", "/admin/overview")).data.policies.find((p) => p.id === "idle-timeout").enabled, false)
  assert.equal((await a("GET", "/stats")).data.total, 1)
  assert.equal((await b("GET", "/stats")).data.total, 0)
  const v1 = await (await fetch(`${base}/api/v1/events`, { headers: { authorization: `Bearer ${key}` } })).json()
  assert.deepEqual(v1.map((e) => e.summary), ["alpha-secret"])
  for (const id of [1, 2, 3]) assert.equal(app.db.auditIntact(id), true)
})

test("an admin's events never reach another workspace's webhooks", async () => {
  const { client, app } = await setup({ DEMO_ACCOUNT: "0" })
  const [a, b] = [client(), client()]
  await join(a, "alice"); await join(b, "bob")
  await a("POST", "/webhooks", { name: "h", kind: "generic", url: "https://nonexistent.invalid/x" })
  await b("POST", "/events", { tool: "t", severity: "critical", summary: "beta" })
  await new Promise((r) => setTimeout(r, 100))
  assert.equal(app.db.get("SELECT last_ts FROM webhooks").last_ts, null)
})

test("the operator runs the platform without seeing customers' findings", async () => {
  const { client } = await setup({ DEMO_ACCOUNT: "0" })
  const [root, a, staff] = [client(), client(), client()]
  assert.equal((await join(root, "root")).data.user.operator, true)
  await join(a, "alice", { workspace: "Alpha" })
  await a("POST", "/events", { tool: "t", severity: "low", summary: "private finding" })
  await a("POST", "/tickets", { subject: "internal", category: "general", priority: "low" })
  const { id } = (await a("POST", "/tickets", { subject: "need help", category: "billing", priority: "low", audience: "platform" })).data
  const view = await root("GET", "/platform")
  assert.equal(view.data.workspaces.length, 2)
  assert.ok(!/private finding|internal/.test(JSON.stringify(view.data)))
  assert.deepEqual(view.data.tickets.map((t) => t.subject), ["need help"])
  assert.equal((await root("POST", `/tickets/${id}/messages`, { body: "Hello" })).status, 200)
  assert.equal((await a("GET", "/tickets")).data[0].messages[0].author, "CyberRest support")
  const alpha = view.data.workspaces.find((w) => w.name === "Alpha").id
  assert.equal((await root("PATCH", `/platform/workspaces/${alpha}`, { plan: "business" })).status, 200)
  assert.equal((await a("GET", "/me")).data.plan, "business")
  await root("PATCH", `/platform/workspaces/${alpha}`, { status: "suspended" })
  assert.equal((await a("GET", "/me")).status, 401)
  assert.equal((await a("POST", "/auth/login", { email: "alice@x.io", password: "correct horse" })).status, 403)
  assert.equal((await root("PATCH", "/platform/workspaces/1", { status: "suspended" })).status, 400)
  // A fellow admin must not be able to take the operator's account over.
  await invited(root, staff, "sam", "admin")
  const rootId = view.data.workspaces.length && (await root("GET", "/me")).data.user.id
  assert.equal((await staff("POST", `/admin/users/${rootId}/reset`, {})).status, 403)
  assert.equal((await staff("DELETE", `/admin/users/${rootId}`)).status, 403)
  assert.equal((await staff("GET", "/platform")).status, 404)
})

test("demo account does not run a production server", async () => {
  const { client } = await setup({ NODE_ENV: "production", DEMO_ACCOUNT: "1" })
  const demo = client()
  await demo("POST", "/auth/login", { email: "demo@example.com", password: "password" })
  assert.equal((await demo("GET", "/platform")).status, 404)
  assert.equal((await demo("POST", "/workspace/delete", { name: "Demo workspace", password: "password" })).status, 400)
  const real = client()
  assert.equal((await join(real, "ada")).data.user.operator, true)
})

test("plan limits are enforced and lift on upgrade", async () => {
  const { client, app, clock } = await setup({ DEMO_ACCOUNT: "0" })
  const a = client()
  await join(a, "alice")
  assert.equal((await a("POST", "/admin/invites", { email: "b@x.io", role: "viewer" })).status, 200)
  assert.equal((await a("POST", "/admin/invites", { email: "c@x.io", role: "viewer" })).status, 200)
  const over = await a("POST", "/admin/invites", { email: "d@x.io", role: "viewer" })
  assert.equal(over.status, 402)
  assert.equal(over.data.upgrade, true)
  assert.equal((await a("POST", "/admin/invites", { email: "c@x.io", role: "analyst" })).status, 200, "re-inviting replaces")
  assert.equal((await a("POST", "/admin/invites", { email: "d@x.io", role: "viewer" })).status, 402)
  assert.equal((await a("GET", "/admin/overview")).data.invites.length, 2, "a refused invite changes nothing")
  assert.equal((await a("POST", "/keys", { label: "1" })).status, 200)
  assert.equal((await a("POST", "/keys", { label: "2" })).status, 402)
  const hook = { name: "h", kind: "generic", url: "https://hooks.example.com/x" }
  assert.equal((await a("POST", "/webhooks", hook)).status, 200)
  assert.equal((await a("POST", "/webhooks", hook)).status, 402)
  await a("POST", "/events", { tool: "t", severity: "low", summary: "old" })
  clock.t += 31 * 86400000
  await a("POST", "/auth/login", { email: "alice@x.io", password: "correct horse" })
  assert.equal((await a("GET", "/events")).data.length, 0, "free history is 30 days")
  app.db.run("UPDATE workspaces SET plan = 'business'")
  assert.equal((await a("GET", "/events")).data.length, 1, "nothing was deleted")
  assert.equal((await a("POST", "/keys", { label: "2" })).status, 200)
  app.db.run("UPDATE workspaces SET billing_status = 'unpaid'")
  assert.equal((await a("POST", "/keys", { label: "3" })).status, 402)
})

test("email confirmation guards shared features once mail works", async () => {
  const { client, app, clock } = await setup({ DEMO_ACCOUNT: "0", RESEND_API_KEY: "x", MAIL_FROM: "a@b.c" })
  const sent = []
  const real = globalThis.fetch
  globalThis.fetch = (url, opts) => (String(url).startsWith("https://api.resend.com") ? (sent.push(JSON.parse(opts.body)), Promise.resolve(new Response("{}"))) : real(url, opts))
  try {
    const a = client()
    assert.equal((await join(a, "alice")).data.user.mustVerifyEmail, true)
    assert.equal((await a("GET", "/stats")).status, 200, "the tools still work")
    assert.equal((await a("POST", "/keys", { label: "k" })).data.mustVerifyEmail, true)
    assert.equal((await a("POST", "/admin/invites", { email: "b@x.io", role: "viewer" })).status, 403)
    const tokenOf = (mail) => /token=(\S+)/.exec(mail.text)[1]
    const stale = tokenOf(sent.at(-1))
    await a("POST", "/me/verification", {})
    assert.equal((await client()("POST", "/auth/verify", { token: stale })).status, 400, "only the newest link works")
    const fresh = tokenOf(sent.at(-1))
    assert.equal((await client()("POST", "/auth/verify", { token: fresh })).status, 200)
    assert.equal((await client()("POST", "/auth/verify", { token: fresh })).status, 400)
    assert.equal((await a("POST", "/keys", { label: "k" })).status, 200)
    // Changing address needs a new confirmation, tells the old one, and kills links sent there.
    await client()("POST", "/auth/forgot", { email: "alice@x.io" })
    const reset = tokenOf(sent.at(-1))
    const moved = await a("PATCH", "/me", { email: "new@x.io", password: "correct horse" })
    assert.equal(moved.data.user.mustVerifyEmail, true)
    assert.deepEqual(sent.slice(-2).map((m) => m.to).sort(), ["alice@x.io", "new@x.io"])
    assert.equal((await client()("POST", "/auth/reset", { token: reset, password: "another pass" })).status, 400)
    clock.t += 25 * 3600000
    assert.equal((await client()("POST", "/auth/verify", { token: tokenOf(sent.at(-1)) })).status, 400, "links expire")
    assert.ok(app)
  } finally {
    globalThis.fetch = real
  }
})

test("people can export and delete their data; workspaces delete completely", async () => {
  const { client, app } = await setup({ DEMO_ACCOUNT: "0" })
  const [root, a, staff] = [client(), client(), client()]
  await join(root, "root"); await join(a, "alice", { workspace: "Alpha" }); await invited(a, staff, "ann")
  await staff("PUT", "/prefs/vault-notes", { value: { data: "ciphertext" } })
  await staff("POST", "/events", { tool: "t", severity: "low", summary: "mine" })
  const mine = (await staff("GET", "/me/export")).data
  assert.equal(mine.activity[0].summary, "mine")
  assert.equal(mine.saved["vault-notes"].data, "ciphertext")
  assert.ok(!/scrypt|password|mfa_secret|recovery/.test(JSON.stringify(mine)))
  assert.ok(!/ciphertext/.test(JSON.stringify((await a("GET", "/workspace/export")).data)), "admins do not get personal vaults")
  assert.equal((await staff("GET", "/workspace/export")).status, 403)
  assert.equal((await staff("POST", "/workspace/delete", { name: "Alpha", password: "correct horse" })).status, 403)
  assert.equal((await a("POST", "/me/delete", { password: "correct horse" })).status, 400, "last admin")
  assert.equal((await staff("POST", "/me/delete", { password: "wrong" })).status, 400)
  assert.equal((await staff("POST", "/me/delete", { password: "correct horse" })).status, 200)
  assert.equal((await staff("GET", "/me")).status, 401)
  assert.equal(app.db.get("SELECT COUNT(*) n FROM events").n, 0)
  assert.equal((await root("POST", "/workspace/delete", { name: "root's workspace", password: "correct horse" })).status, 400, "the server needs its operator")
  assert.equal((await a("POST", "/workspace/delete", { name: "alpha", password: "correct horse" })).status, 400)
  assert.equal((await a("POST", "/workspace/delete", { name: "Alpha", password: "correct horse" })).status, 200)
  assert.equal((await a("GET", "/me")).status, 401)
  assert.equal(app.db.get("SELECT COUNT(*) n FROM audit WHERE workspace_id = 2").n, 0)
  assert.equal(app.db.get("SELECT COUNT(*) n FROM users").n, 1)
  assert.equal(app.db.auditIntact(1), true)
  const again = await join(client(), "alice")
  assert.equal(again.status, 200, "the address is free again")
  assert.equal(again.data.workspace.id, 3, "workspace ids are never reused")
})

test("Stripe events reach only the workspace that paid, in any order", async () => {
  const { client, app } = await setup({ STRIPE_WEBHOOK_SECRET: "whsec", DEMO_ACCOUNT: "0" })
  const [a, b] = [client(), client()]
  await join(a, "alice"); await join(b, "bob")
  const t0 = Date.parse("2026-06-01T12:00:00Z") / 1000
  const send = (type, created, object, sig) => {
    const body = JSON.stringify({ type, created, data: { object } })
    const mac = crypto.createHmac("sha256", "whsec").update(`${t0}.${body}`).digest("hex")
    return client()("POST", "/billing/webhook", body, { "stripe-signature": sig || `t=${t0},v1=${mac}` })
  }
  const metadata = { workspace: "2", plan: "premium", cycle: "monthly" }
  const checkout = { customer: "cus", subscription: "sub", metadata }
  const sub = { id: "sub", customer: "cus", status: "active", metadata, items: { data: [{ current_period_end: t0 + 2592000 }] } }
  const planOf = async (c) => (await c("GET", "/billing")).data
  assert.equal((await send("checkout.session.completed", t0, checkout, `t=${t0},v1=00`)).status, 400)
  assert.equal((await send("checkout.session.completed", t0, checkout, "t=x,v1=00")).status, 400)
  // The subscription event may arrive before the checkout event.
  assert.equal((await send("customer.subscription.created", t0, sub)).status, 200)
  await send("checkout.session.completed", t0, checkout)
  assert.equal((await planOf(b)).plan, "premium")
  assert.equal((await planOf(b)).renews, (t0 + 2592000) * 1000)
  assert.equal((await planOf(a)).plan, "free")
  await send("customer.subscription.updated", t0 + 10, { ...sub, status: "unpaid" })
  assert.equal((await planOf(b)).limits.members, 3, "unpaid falls back to free limits")
  await send("customer.subscription.updated", t0 + 5, sub)
  assert.equal((await planOf(b)).status, "unpaid", "older events are ignored")
  await send("customer.subscription.deleted", t0 + 20, sub)
  assert.equal((await planOf(b)).plan, "free")
  await send("checkout.session.completed", t0, checkout)
  await send("customer.subscription.updated", t0 + 15, sub)
  assert.equal((await planOf(b)).plan, "free", "late copies do not bring a plan back")
  await send("customer.subscription.updated", t0 + 30, { ...sub, id: "other", metadata: {} })
  assert.equal(app.db.get("SELECT COUNT(*) n FROM workspaces WHERE plan != 'free'").n, 0)
})

test("a version 1 database moves into workspace 1 with its data, and a copy is kept", () => {
  const file = path.join(tmp, "old.db")
  const old = new DatabaseSync(file)
  old.exec(fs.readFileSync(new URL("./fixtures/v1.sql", import.meta.url), "utf8"))
  old.close()
  const db = openDb(file, () => 5000)
  const people = db.all("SELECT email, role, workspace_id, operator FROM users ORDER BY id").map((u) => ({ ...u }))
  assert.deepEqual(people, [
    { email: "demo@example.com", role: "admin", workspace_id: 2, operator: 1 },
    { email: "ada@x.io", role: "admin", workspace_id: 1, operator: 1 },
    { email: "vic@x.io", role: "viewer", workspace_id: 1, operator: 0 },
  ])
  assert.equal(db.get("SELECT plan FROM workspaces WHERE id = 1").plan, "premium")
  assert.equal(db.get("SELECT name FROM workspaces WHERE id = 1").name, "Ada Ltd")
  assert.equal(db.policy(1, "require-mfa").enabled, 1)
  assert.equal(db.policy(2, "require-mfa").enabled, 0)
  assert.equal(db.setting("open-signup"), "0")
  assert.equal(db.get("SELECT COUNT(*) n FROM events").n, 1)
  assert.equal(db.get("SELECT workspace_id w FROM webhooks").w, 1)
  assert.equal(db.auditIntact(1), true)
  db.audit(1, "ada@x.io", "x", "y")
  assert.equal(db.auditIntact(1), true)
  assert.throws(() => db.raw.exec("DELETE FROM audit"), /append-only/)
  assert.deepEqual(db.all("PRAGMA foreign_key_check"), [])
  db.raw.close()
  assert.equal(new DatabaseSync(`${file}.before-v2`).prepare("SELECT COUNT(*) n FROM users").get().n, 3)
  const again = openDb(file, () => 6000)
  assert.equal(again.get("SELECT COUNT(*) n FROM workspaces").n, 2, "opening again changes nothing")
  again.raw.close()
})

test("backups are complete, private and rotated", async () => {
  const { client, app } = await setup({ DEMO_ACCOUNT: "0" })
  await join(client(), "ada")
  const dir = path.join(tmp, "backups")
  const files = [1, 2, 3].map((day) => runBackup(app.db.raw, { dir, keep: 2, now: Date.UTC(2026, 0, day) }))
  assert.deepEqual(fs.readdirSync(dir), files.slice(1).map((f) => path.basename(f)))
  assert.equal(fs.statSync(files[2]).mode & 0o777, 0o600)
  const copy = openDb(files[2], Date.now)
  assert.equal(copy.get("SELECT email FROM users").email, "ada@x.io")
  assert.equal(copy.auditIntact(1), true)
  copy.raw.close()
})
