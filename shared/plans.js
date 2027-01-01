/**
 * The one place for prices and limits. The server charges and enforces these, and the
 * pricing and billing pages show them. Prices are US cents per month; null means no limit.
 */
export const PLANS = [
  { id: "free", name: "Free", about: "For trying it out", monthly: 0, annually: 0, limits: { members: 3, apiKeys: 1, webhooks: 1, historyDays: 30 } },
  { id: "premium", name: "Premium", about: "For small teams", monthly: 999, annually: 799, limits: { members: 15, apiKeys: 10, webhooks: 5, historyDays: 365 } },
  { id: "business", name: "Business", about: "For companies", monthly: 1999, annually: 1699, limits: { members: null, apiKeys: null, webhooks: null, historyDays: null } },
]
export const planById = (id) => PLANS.find((p) => p.id === id) || PLANS[0]

export const LIMIT_LABELS = {
  members: (n) => (n === null ? "Unlimited members" : `${n} members`),
  apiKeys: (n) => (n === null ? "Unlimited API keys" : `${n} API key${n === 1 ? "" : "s"}`),
  webhooks: (n) => (n === null ? "Unlimited integrations" : `${n} integration${n === 1 ? "" : "s"}`),
  historyDays: (n) => (n === null ? "Full activity history" : n === 365 ? "1 year of activity history" : `${n} days of activity history`),
}
