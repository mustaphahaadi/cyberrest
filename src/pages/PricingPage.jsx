import { useState } from "react"
import { Link } from "react-router-dom"
import { Check } from "lucide-react"
import Footer from "../components/Footer"
import Navbar from "../components/Navbar"
import { Button } from "../components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../components/ui/card"
import { Label } from "../components/ui/label"
import { Switch } from "../components/ui/switch"
import { LIMIT_LABELS, PLANS } from "../../shared/plans"

const dollars = (cents) => `$${(cents / 100).toFixed(2).replace(".00", "")}`
const saving = Math.max(...PLANS.filter((p) => p.monthly).map((p) => Math.round((1 - p.annually / p.monthly) * 100)))
const FAQ = [
  ["What do I need to get started?", "Only an email address. New workspaces start on the Free plan, which has no end date and needs no card."],
  ["Is the price per person?", "No. One price covers the whole workspace, up to the number of members in the plan."],
  ["Are any tools left out of the Free plan?", "No. Every plan includes every tool. Port scanning is the one exception: it runs from the server, so only the team that hosts CyberRest can use it."],
  ["Can I cancel?", "Yes, at any time from the billing page. The plan stays active until the end of the period you paid for, then the workspace moves to Free."],
  ["What happens to my data if I move to a smaller plan?", "Nothing is deleted. You keep your members, keys and integrations but cannot add more, and older activity is hidden until you upgrade again."],
  ["How do I change between paid plans?", "Cancel the current plan. When it ends, choose the new one. Contact us if you need to switch sooner."],
]

export default function PricingPage() {
  const [yearly, setYearly] = useState(true)
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="shell space-y-16 py-16">
        <div className="text-center">
          <h1 className="text-4xl font-bold">Pricing</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">Every plan includes every tool. Pay for more people, keys, integrations and history.</p>
          <div className="mt-8 flex items-center justify-center gap-3">
            <Switch id="yearly" checked={yearly} onCheckedChange={setYearly} />
            <Label htmlFor="yearly">Pay yearly and save up to {saving}%</Label>
          </div>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {PLANS.map((p) => (
            <Card key={p.id} className="flex flex-col">
              <CardHeader>
                <CardTitle>{p.name}</CardTitle>
                <CardDescription>{p.about}</CardDescription>
                <div className="pt-4"><span className="font-display text-4xl font-bold">{dollars(yearly ? p.annually : p.monthly)}</span><span className="text-muted-foreground"> a month</span></div>
                <p className="min-h-5 text-sm text-muted-foreground">{p.monthly > 0 && (yearly ? `${dollars(p.annually * 12)} billed once a year` : "Billed monthly")}</p>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-2 text-sm">{["Every security tool", ...Object.entries(LIMIT_LABELS).map(([key, label]) => label(p.limits[key]))].map((line) => <li key={line} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />{line}</li>)}</ul>
              </CardContent>
              <CardFooter><Button asChild className="w-full" variant={p.monthly ? "default" : "outline"}><Link to="/signup">{p.monthly ? "Start free, then upgrade" : "Create a free account"}</Link></Button></CardFooter>
            </Card>
          ))}
        </div>
        <section>
          <h2 className="text-2xl font-bold">Common questions</h2>
          <div className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">{FAQ.map(([q, a]) => <div key={q}><h3 className="font-medium">{q}</h3><p className="mt-2 text-muted-foreground">{a}</p></div>)}</div>
          <p className="mt-10 text-muted-foreground">Something else? <Link to="/contact?subject=Pricing" className="text-primary underline">Ask us</Link>.</p>
        </section>
      </main>
      <Footer />
    </div>
  )
}
