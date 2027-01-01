import crypto from "node:crypto"
import { planById, PLANS } from "../shared/plans.js"

export const PAID = PLANS.filter((p) => p.monthly > 0).map((p) => p.id)
const CYCLES = ["monthly", "annually"]
/** Stripe statuses in which the customer still has what they paid for. past_due is being retried. */
const LIVE = ["active", "trialing", "past_due"]

/** The plan whose limits apply now. */
export const effectivePlan = (workspace) => planById(LIVE.includes(workspace.billing_status) ? workspace.plan : "free")

export function verifyStripeSignature(payload, header, secret, now) {
  const parts = String(header || "").split(",").map((part) => part.split("="))
  const ts = parts.find(([k]) => k === "t")?.[1]
  if (!ts || !(Math.abs(now / 1000 - Number(ts)) <= 300)) return false
  const expected = crypto.createHmac("sha256", secret).update(`${ts}.${payload}`).digest()
  return parts.some(([k, v]) => {
    if (k !== "v1") return false
    const given = Buffer.from(v || "", "hex")
    return given.length === expected.length && crypto.timingSafeEqual(given, expected)
  })
}

export async function stripe(secret, path, params, method = params ? "POST" : "GET") {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { authorization: `Bearer ${secret}` },
    body: params ? new URLSearchParams(params) : undefined,
    signal: AbortSignal.timeout(15000),
  })
  const data = await res.json()
  if (!res.ok) throw Object.assign(new Error(data.error?.message || "Stripe request failed"), { status: 502, code: data.error?.code })
  return data
}

export function checkoutParams({ workspace, plan, cycle, email, origin }) {
  const chosen = planById(plan)
  const metadata = { workspace: String(workspace.id), plan, cycle }
  return {
    mode: "subscription",
    ...(workspace.customer ? { customer: workspace.customer } : { customer_email: email }),
    client_reference_id: String(workspace.id),
    success_url: `${origin}/dashboard/subscription?checkout=success`,
    cancel_url: `${origin}/dashboard/subscription?checkout=cancelled`,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(cycle === "annually" ? chosen.annually * 12 : chosen.monthly),
    "line_items[0][price_data][recurring][interval]": cycle === "annually" ? "year" : "month",
    "line_items[0][price_data][product_data][name]": `CyberRest ${chosen.name}`,
    ...Object.fromEntries(Object.entries(metadata).flatMap(([k, v]) => [[`metadata[${k}]`, v], [`subscription_data[metadata][${k}]`, v]])),
  }
}

/**
 * Applies a verified Stripe event to the workspace it belongs to. Stripe may repeat events or send them
 * out of order, so older ones are ignored. Returns the id of a replaced subscription that must be cancelled, if any.
 */
export function applyStripeEvent(db, event) {
  const obj = event.data?.object || {}
  const meta = obj.metadata || {}
  const byId = (id) => db.get("SELECT * FROM workspaces WHERE id = ?", Number(id) || 0)
  const activate = (workspace, subscription) => {
    db.run("UPDATE workspaces SET plan = ?, cycle = ?, customer = ?, subscription = ?, started = COALESCE(started, ?) WHERE id = ?",
      meta.plan, CYCLES.includes(meta.cycle) ? meta.cycle : "monthly", obj.customer, subscription, event.created * 1000, workspace.id)
    if (workspace.plan !== meta.plan) db.audit(workspace.id, "stripe", "billing.plan_changed", meta.plan)
  }
  const stamp = (workspace) => db.run("UPDATE workspaces SET stripe_ts = MAX(stripe_ts, ?) WHERE id = ?", event.created, workspace.id)

  if (event.type === "checkout.session.completed") {
    const workspace = byId(meta.workspace)
    if (!workspace || !PAID.includes(meta.plan) || !obj.subscription) return null
    if (workspace.subscription === obj.subscription) return null
    // A late copy of a checkout whose subscription has since ended must not bring the plan back.
    if (event.created < workspace.stripe_ts) return null
    activate(workspace, obj.subscription)
    db.run("UPDATE workspaces SET billing_status = 'active', cancelling = 0 WHERE id = ?", workspace.id)
    stamp(workspace)
    return workspace.subscription || null
  }

  if (!["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"].includes(event.type)) return null
  let workspace = db.get("SELECT * FROM workspaces WHERE subscription = ?", String(obj.id))
  const claimed = Boolean(workspace)
  if (!claimed) workspace = byId(meta.workspace)
  if (!workspace || (!claimed && workspace.subscription) || event.created < workspace.stripe_ts) return null
  if (event.type === "customer.subscription.deleted") {
    if (claimed) {
      db.run("UPDATE workspaces SET plan = 'free', billing_status = 'active', subscription = NULL, started = NULL, renews = NULL, cancelling = 0 WHERE id = ?", workspace.id)
      db.audit(workspace.id, "stripe", "billing.plan_changed", "free")
    }
    stamp(workspace)
    return null
  }
  if (!claimed) {
    if (!LIVE.includes(obj.status) || !PAID.includes(meta.plan)) return null
    activate(workspace, obj.id)
  }
  const renews = obj.current_period_end ?? obj.items?.data?.[0]?.current_period_end
  db.run("UPDATE workspaces SET billing_status = ?, renews = ?, cancelling = ? WHERE id = ?",
    String(obj.status), renews ? renews * 1000 : null, obj.cancel_at_period_end ? 1 : 0, workspace.id)
  stamp(workspace)
  return null
}
