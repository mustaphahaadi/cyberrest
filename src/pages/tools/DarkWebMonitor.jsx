import { useState } from "react"
import { RefreshCw, Trash2 } from "lucide-react"
import { Empty, ErrorNote, Notice, SeverityBadge, ToolHeader, useAction } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { recordRun, usePref } from "@/lib/api"
import { timeAgo } from "@/lib/format"
import { breachesForDomain } from "@/lib/security/breaches"
import { cleanDomain } from "@/lib/security/dns"
import { BreachList } from "./DataBreachScanner"

export default function DarkWebMonitor() {
  const [watch, save, saveError] = usePref("breach-watch", [])
  const [value, setValue] = useState("")
  const items = watch || []

  const check = async (item) => ({ ...item, breaches: await breachesForDomain(item.domain), checked: Date.now() })
  const unseen = (item) => (item.breaches || []).filter((b) => !item.seen.includes(b.Name))

  const add = useAction(async (e) => {
    e.preventDefault()
    const domain = cleanDomain(value)
    if (!domain) throw new Error("Enter a domain such as example.com")
    if (items.some((i) => i.domain === domain)) throw new Error("You are already watching that domain")
    if (items.length >= 50) throw new Error("You can watch up to 50 domains")
    const item = await check({ domain, seen: [] })
    save([item, ...items])
    setValue("")
    recordRun("dark-web-monitor", `Started watching ${domain}: ${item.breaches.length} known breaches`, { severity: item.breaches.length ? "medium" : "info" })
  })
  const refresh = useAction(async () => {
    const next = []
    for (const item of items) next.push(await check(item))
    save(next)
    const fresh = next.reduce((n, item) => n + unseen(item).length, 0)
    recordRun("dark-web-monitor", `Checked ${next.length} domains: ${fresh} unreviewed breaches`, { severity: fresh ? "medium" : "info" })
  })

  return (
    <div className="space-y-6">
      <ToolHeader title="Dark Web Monitor" privacy="Domains you watch are sent to Have I Been Pwned, which tracks stolen data that has surfaced publicly or been traded."
        action={items.length > 0 && <Button variant="outline" className="gap-1.5" disabled={refresh.busy} onClick={refresh.run}><RefreshCw className={`h-4 w-4 ${refresh.busy ? "animate-spin" : ""}`} /> Check all now</Button>}>
        Keep a watchlist of services you rely on and see when their data turns up in a breach. Checks run when you press the button, not in the background.
      </ToolHeader>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Watch a domain</CardTitle>
          <CardDescription>Your own company, or a service where you hold an account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={add.run} className="flex flex-col gap-2 sm:flex-row">
            <Input aria-label="Domain" placeholder="linkedin.com" required value={value} onChange={(e) => setValue(e.target.value)} />
            <Button type="submit" disabled={add.busy || !watch}>{add.busy ? "Checking..." : "Watch"}</Button>
          </form>
          <ErrorNote>{add.error || refresh.error || saveError}</ErrorNote>
        </CardContent>
      </Card>
      {watch && items.length === 0 && <Card><Empty>You are not watching any domains yet.</Empty></Card>}
      {items.map((item) => {
        const fresh = unseen(item)
        return (
          <Card key={item.domain}>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">{item.domain} <SeverityBadge level={fresh.length ? "high" : "clean"}>{fresh.length ? `${fresh.length} to review` : "Nothing new"}</SeverityBadge></CardTitle>
                <CardDescription>Checked {timeAgo(item.checked).toLowerCase()}</CardDescription>
              </div>
              <div className="flex gap-2">
                {fresh.length > 0 && <Button size="sm" variant="outline" onClick={() => save(items.map((i) => (i === item ? { ...i, seen: i.breaches.map((b) => b.Name) } : i)))}>Mark reviewed</Button>}
                <Button size="icon" variant="ghost" className="h-9 w-9" aria-label={`Stop watching ${item.domain}`} onClick={() => save(items.filter((i) => i !== item))}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </CardHeader>
            <CardContent>{item.breaches.length ? <BreachList breaches={fresh.length ? fresh : item.breaches} /> : <Notice>No public breaches recorded.</Notice>}</CardContent>
          </Card>
        )
      })}
    </div>
  )
}
