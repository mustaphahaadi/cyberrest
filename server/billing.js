import crypto from "node:crypto"

export const PRICES = {
  premium: { monthly: 999, annually: 799 * 12 },
  business: { monthly: 1999, annually: 1699 * 12 },
}

export function verifyStripeSignature(payload, header, secret, now) {
  const parts = String(header || "").split(",").map((part) => part.split("="))
  const ts = parts.find(([k]) => k === "t")?.[1]
  if (!ts || Math.abs(now / 1000 - Number(ts)) > 300) return false
  const expected = crypto.createHmac("sha256", secret).update(`${ts}.${payload}`).digest()
  return parts.some(([k, v]) => {
    if (k !== "v1") return false
    const given = Buffer.from(v || "", "hex")
    return given.length === expected.length && crypto.timingSafeEqual(given, expected)
  })
}

export async function stripe(secret, path, params) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: params ? "POST" : "GET",
    headers: { authorization: `Bearer ${secret}` },
    body: params ? new URLSearchParams(params) : undefined,
    signal: AbortSignal.timeout(15000),
  })
  const data = await res.json()
  if (!res.ok) throw Object.assign(new Error(data.error?.message || "Stripe request failed"), { status: 502 })
  return data
}

export function checkoutParams({ plan, cycle, email, origin }) {
  const name = plan[0].toUpperCase() + plan.slice(1)
  return {
    mode: "subscription",
    customer_email: email,
    success_url: `${origin}/dashboard/subscription?checkout=success`,
    cancel_url: `${origin}/dashboard/subscription?checkout=cancelled`,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(PRICES[plan][cycle]),
    "line_items[0][price_data][recurring][interval]": cycle === "annually" ? "year" : "month",
    "line_items[0][price_data][product_data][name]": `CyberRest ${name}`,
    "metadata[plan]": plan,
    "metadata[cycle]": cycle,
  }
}

/** Applies a verified Stripe event to the workspace's billing row. */
export function applyStripeEvent(db, event) {
  const obj = event.data?.object || {}
  if (event.type === "checkout.session.completed" && PRICES[obj.metadata?.plan]) {
    db.run("UPDATE billing SET plan = ?, cycle = ?, status = 'active', customer = ?, subscription = ?, started = ?, cancelling = 0 WHERE id = 1",
      obj.metadata.plan, obj.metadata.cycle === "annually" ? "annually" : "monthly", obj.customer, obj.subscription, event.created * 1000)
    db.audit("stripe", "billing.plan_changed", obj.metadata.plan)
    return
  }
  const current = db.get("SELECT * FROM billing WHERE id = 1")
  if (!current.subscription || obj.id !== current.subscription) return
  if (event.type === "customer.subscription.updated") {
    const renews = obj.current_period_end ?? obj.items?.data?.[0]?.current_period_end
    db.run("UPDATE billing SET status = ?, renews = ?, cancelling = ? WHERE id = 1",
      obj.status, renews ? renews * 1000 : null, obj.cancel_at_period_end ? 1 : 0)
  } else if (event.type === "customer.subscription.deleted") {
    db.run("UPDATE billing SET plan = 'free', status = 'active', subscription = NULL, renews = NULL, cancelling = 0 WHERE id = 1")
    db.audit("stripe", "billing.plan_changed", "free")
  }
}
