import assert from "node:assert/strict"
import crypto from "node:crypto"
import { after, test } from "node:test"
import { closeAll, invited, join, setup } from "./helpers.js"

after(closeAll)
const realFetch = globalThis.fetch
/** Answers for Stripe and Resend, and records what was sent to them. */
function outside(answer = () => ({})) {
  const calls = []
  globalThis.fetch = async (url, opts = {}) => {
    const { host, pathname } = new URL(url)
    if (host !== "api.stripe.com" && host !== "api.resend.com") return realFetch(url, opts)
    const body = host === "api.resend.com" ? JSON.parse(opts.body) : Object.fromEntries(opts.body || [])
    const call = { host, path: pathname.replace("/v1/", ""), method: opts.method || "GET", body }
    calls.push(call)
    const { status = 200, ...data } = answer(call)
    return new Response(JSON.stringify(data), { status })
  }
  return calls
}
after(() => { globalThis.fetch = realFetch })

test("a customer can pay, see invoices, manage, cancel and leave", async () => {
  let fail = false
  const calls = outside((c) => {
    if (fail) return { status: 500, error: { message: "Stripe is down" } }
    if (c.path === "checkout/sessions") return { url: "https://checkout.stripe.com/x" }
    if (c.path === "billing_portal/sessions") return { url: "https://billing.stripe.com/x" }
    if (c.path === "invoices") return { data: [{ id: "in_1", created: 1, total: 999, status: "paid", hosted_invoice_url: "https://invoice.stripe.com/x" }] }
    return {}
  })
  const { client, clock } = await setup({ DEMO_ACCOUNT: "0", STRIPE_SECRET_KEY: "sk", STRIPE_WEBHOOK_SECRET: "whsec", PUBLIC_URL: "https://app.example.com" })
  const [root, a, staff] = [client(), client(), client()]
  await join(root, "root"); await join(a, "alice", { workspace: "Alpha" }); await invited(a, staff, "ann", "analyst")
  assert.equal((await staff("POST", "/billing/checkout", { plan: "premium", cycle: "monthly" })).status, 403)
  assert.equal((await a("POST", "/billing/checkout", { plan: "free", cycle: "monthly" })).status, 400)

  assert.equal((await a("POST", "/billing/checkout", { plan: "premium", cycle: "annually" })).data.url, "https://checkout.stripe.com/x")
  const sent = calls.at(-1).body
  assert.equal(sent["line_items[0][price_data][unit_amount]"], "9588", "the yearly price on the pricing page")
  assert.equal(sent["line_items[0][price_data][recurring][interval]"], "year")
  assert.equal(sent["subscription_data[metadata][workspace]"], "2")
  assert.ok(sent.success_url.startsWith("https://app.example.com/"))
  await a("POST", "/billing/checkout", { plan: "business", cycle: "monthly" })
  assert.equal(calls.at(-1).body["line_items[0][price_data][unit_amount]"], "1999")

  const ts = clock.t / 1000
  const body = JSON.stringify({ type: "checkout.session.completed", created: ts, data: { object: { customer: "cus", subscription: "sub", metadata: { workspace: "2", plan: "premium", cycle: "annually" } } } })
  const v1 = crypto.createHmac("sha256", "whsec").update(`${ts}.${body}`).digest("hex")
  assert.equal((await client()("POST", "/billing/webhook", body, { "stripe-signature": `t=${ts},v1=${v1}` })).status, 200)

  const bill = (await a("GET", "/billing")).data
  assert.equal(bill.plan, "premium")
  assert.equal(bill.limits.members, 15)
  assert.equal(bill.invoices[0].amount, 9.99)
  assert.deepEqual((await staff("GET", "/billing")).data.invoices, [], "only admins see invoices")
  assert.equal((await a("POST", "/billing/checkout", { plan: "business", cycle: "monthly" })).status, 400, "never two subscriptions")
  assert.equal((await a("POST", "/billing/portal", {})).data.url, "https://billing.stripe.com/x")
  assert.equal((await a("POST", "/billing/cancel", {})).status, 200)
  assert.deepEqual([calls.at(-1).path, calls.at(-1).body.cancel_at_period_end], ["subscriptions/sub", "true"])
  assert.equal((await a("GET", "/billing")).data.plan, "premium", "paid time is kept")

  // If Stripe cannot stop the charges, nothing is deleted.
  fail = true
  assert.equal((await a("POST", "/workspace/delete", { name: "Alpha", password: "correct horse" })).status, 502)
  assert.equal((await a("GET", "/me")).status, 200)
  fail = false
  assert.equal((await a("POST", "/workspace/delete", { name: "Alpha", password: "correct horse" })).status, 200)
  assert.deepEqual([calls.at(-1).method, calls.at(-1).path], ["DELETE", "subscriptions/sub"])
})

test("messages and support requests reach the right people by email", async () => {
  const calls = outside()
  const { client, app } = await setup({ DEMO_ACCOUNT: "0", RESEND_API_KEY: "x", MAIL_FROM: "a@b.c", PUBLIC_URL: "https://app.example.com" })
  const [root, a, staff] = [client(), client(), client()]
  const contact = { kind: "contact", name: "Vic", email: "vic@y.io", message: "Hello" }
  const sentTo = () => calls.splice(0).map((c) => c.body).filter((m) => !/Confirm|invited/i.test(m.subject + m.text)).map((m) => [].concat(m.to)[0]).sort()
  await join(root, "root"); await join(a, "alice")
  await client()("POST", "/contact", contact)
  assert.deepEqual(sentTo(), [], "unconfirmed addresses get nothing")
  app.db.run("UPDATE users SET email_verified = 1")
  await invited(a, staff, "ann")
  app.db.run("UPDATE users SET email_verified = 1")
  sentTo()
  await client()("POST", "/contact", contact)
  assert.deepEqual(sentTo(), ["root@x.io"])
  const ask = (audience) => staff("POST", "/tickets", { subject: "Help", category: "general", priority: "low", audience })
  await ask("workspace")
  assert.deepEqual(sentTo(), ["alice@x.io"])
  const { id } = (await ask("platform")).data
  assert.deepEqual(sentTo(), ["root@x.io"])
  await root("POST", `/tickets/${id}/messages`, { body: "Done" })
  assert.deepEqual(sentTo(), ["ann@x.io"])
})
