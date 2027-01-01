import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { CheckCircle2 } from "lucide-react"
import { ErrorNote, Notice, Select, ToolHeader, useAction } from "../../components/tool-kit"
import { Badge } from "../../components/ui/badge"
import { Button } from "../../components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card"
import { useAuth } from "../../contexts/AuthContext"
import { post, useApi } from "../../lib/api"
import { formatDate } from "../../lib/format"

// Prices must match PRICES in server/billing.js, which is what Stripe charges.
const PLANS = [
  { id: "free", name: "Free", about: "For individuals", monthly: 0, annually: 0 },
  { id: "premium", name: "Premium", about: "For small teams", monthly: 9.99, annually: 7.99 },
  { id: "business", name: "Business", about: "For companies", monthly: 19.99, annually: 16.99 },
]

export default function Subscription() {
  const { isAdmin, refresh } = useAuth()
  const { data: billing, error, reload } = useApi("/billing")
  const { data: config } = useApi("/config")
  const [params] = useSearchParams()
  const [cycle, setCycle] = useState("monthly")
  const checkout = useAction(async (plan) => {
    window.location.assign((await post("/billing/checkout", { plan, cycle })).url)
  })
  const cancel = useAction(async () => {
    await post("/billing/cancel")
    await reload()
  })
  const returned = params.get("checkout")
  // Stripe confirms by webhook, usually a moment after the browser comes back.
  useEffect(() => {
    if (returned !== "success") return
    const timer = setTimeout(() => { reload(); refresh() }, 3000)
    return () => clearTimeout(timer)
  }, [returned, reload, refresh])

  return (
    <div className="space-y-6">
      <ToolHeader title="Billing & Plans">Every tool is available on every plan today.</ToolHeader>
      {returned === "success" && <Notice>Thank you. Your plan updates as soon as Stripe confirms the payment.</Notice>}
      {returned === "cancelled" && <Notice tone="info">Checkout was cancelled. Nothing was charged.</Notice>}
      <ErrorNote>{error || checkout.error || cancel.error}</ErrorNote>
      {config && !config.billing && <Notice tone="info">Payments are not set up on this server, so plans cannot be changed yet.</Notice>}
      {!isAdmin && <Notice tone="info">Only workspace admins can change the plan.</Notice>}
      {billing && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
            <div><CardTitle className="text-lg capitalize">{billing.plan} plan</CardTitle><CardDescription>{billing.plan === "free" ? "No charge" : billing.cancelling ? `Ends ${formatDate(billing.renews)}` : `Billed ${billing.cycle}${billing.renews ? `, renews ${formatDate(billing.renews)}` : ""}`}</CardDescription></div>
            <Badge variant={billing.status === "active" ? "success" : "warning"} className="capitalize">{billing.cancelling ? "Cancelling" : billing.status.replace("_", " ")}</Badge>
          </CardHeader>
          {isAdmin && billing.canCancel && !billing.cancelling && <CardContent><Button variant="outline" disabled={cancel.busy} onClick={() => window.confirm("Cancel the subscription? It stays active until the end of the paid period.") && cancel.run()}>Cancel subscription</Button></CardContent>}
        </Card>
      )}
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-semibold">Plans</h3>
        <Select aria-label="Billing cycle" className="h-9 w-44" value={cycle} onChange={(e) => setCycle(e.target.value)}><option value="monthly">Pay monthly</option><option value="annually">Pay yearly</option></Select>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => (
          <Card key={p.id} className={billing?.plan === p.id ? "border-primary" : ""}>
            <CardHeader><CardTitle className="text-lg">{p.name}</CardTitle><CardDescription>{p.about}</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div><span className="font-display text-3xl font-bold">${p[cycle].toFixed(2)}</span>{p.id !== "free" && <span className="text-sm text-muted-foreground"> a month{cycle === "annually" && `, $${(p.annually * 12).toFixed(2)} a year`}</span>}</div>
              {billing?.plan === p.id ? <p className="flex items-center gap-1.5 text-sm text-primary"><CheckCircle2 className="h-4 w-4" /> Current plan</p>
                : p.id !== "free" && <Button className="w-full" disabled={!isAdmin || !config?.billing || checkout.busy || billing?.canCancel} onClick={() => checkout.run(p.id)}>Choose {p.name}</Button>}
            </CardContent>
          </Card>
        ))}
      </div>
      {billing?.invoices.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-lg">Invoices</CardTitle></CardHeader>
          <CardContent><ul className="divide-y divide-border">{billing.invoices.map((i) => <li key={i.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span>{formatDate(i.ts)}</span><span className="tabular-nums">${i.amount.toFixed(2)}</span><Badge variant="outline" className="capitalize">{i.status}</Badge>{i.url && <a className="text-primary underline" href={i.url} target="_blank" rel="noopener noreferrer">View</a>}</li>)}</ul></CardContent>
        </Card>
      )}
    </div>
  )
}
