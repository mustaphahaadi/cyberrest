import { useState } from "react"
import { Trash2 } from "lucide-react"
import { CodeBlock, CopyButton, Empty, ErrorNote, Notice, Select, ToolHeader, useAction } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useAuth } from "@/contexts/AuthContext"
import { del, patch, post, recordRun, useApi } from "@/lib/api"
import { timeAgo } from "@/lib/format"

const KINDS = { slack: "Slack", discord: "Discord", generic: "Your own server" }
const VERIFY = `import crypto from "node:crypto"

// rawBody must be the exact bytes you received
const expected = "sha256=" + crypto.createHmac("sha256", SECRET).update(rawBody).digest("hex")
const given = req.headers["x-cyberrest-signature"] ?? ""
const ok = given.length === expected.length &&
  crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))`

export default function ApiIntegrations() {
  const { isAdmin } = useAuth()
  const { data: hooks, error, reload } = useApi(isAdmin ? "/webhooks" : null)
  const [form, setForm] = useState({ name: "", kind: "slack", url: "" })
  const [secret, setSecret] = useState("")
  const add = useAction(async (e) => {
    e.preventDefault()
    const { secret: next } = await post("/webhooks", form)
    setSecret(form.kind === "generic" ? next : "")
    setForm({ name: "", kind: form.kind, url: "" })
    recordRun("api-integrations", `Connected ${KINDS[form.kind]}`)
    await reload()
  })
  const act = useAction(async (fn) => {
    await fn()
    await reload()
  })
  return (
    <div className="space-y-6">
      <ToolHeader title="API Integrations">Send high and critical findings to Slack, Discord or your own server as they happen.</ToolHeader>
      {!isAdmin ? <Notice tone="info">Integrations are managed by workspace admins.</Notice> : (
        <>
          <Card>
            <CardHeader><CardTitle className="text-lg">Connect</CardTitle><CardDescription>In Slack or Discord, create an &quot;incoming webhook&quot; and paste its address.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={add.run} className="space-y-4">
                <ErrorNote>{add.error}</ErrorNote>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2"><Label htmlFor="hook-name">Name</Label><Input id="hook-name" required placeholder="#security-alerts" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="space-y-2"><Label htmlFor="hook-kind">Send to</Label><Select id="hook-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
                </div>
                <div className="space-y-2"><Label htmlFor="hook-url">Webhook URL</Label><Input id="hook-url" type="url" required placeholder="https://" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} /></div>
                <Button type="submit" disabled={add.busy}>Connect</Button>
              </form>
            </CardContent>
          </Card>
          {secret && (
            <Notice tone="warning">
              <p className="mb-2">Copy this signing secret now. It is not shown again. Use it to check that messages really come from CyberRest.</p>
              <div className="mb-3 flex items-center gap-2"><code className="break-all">{secret}</code><CopyButton text={secret} /></div>
              <CodeBlock>{VERIFY}</CodeBlock>
            </Notice>
          )}
          <Card>
            <CardHeader><CardTitle className="text-lg">Connected</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <ErrorNote>{error || act.error}</ErrorNote>
              {hooks?.length === 0 && <Empty>Nothing connected yet.</Empty>}
              {hooks?.length > 0 && (
                <ul className="divide-y divide-border">
                  {hooks.map((h) => (
                    <li key={h.id} className="flex flex-wrap items-center gap-3 py-3">
                      <Switch checked={h.enabled} aria-label={`Enable ${h.name}`} onCheckedChange={(enabled) => act.run(() => patch(`/webhooks/${h.id}`, { enabled }))} />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{h.name}</div>
                        <div className="text-xs text-muted-foreground">{KINDS[h.kind]} · {h.url}{h.lastTs ? ` · last sent ${timeAgo(h.lastTs).toLowerCase()}: ${h.lastStatus}` : " · nothing sent yet"}</div>
                      </div>
                      <Button size="sm" variant="outline" disabled={act.busy} onClick={() => act.run(() => post(`/webhooks/${h.id}/test`))}>Send test</Button>
                      <Button size="icon" variant="ghost" aria-label={`Remove ${h.name}`} onClick={() => window.confirm(`Remove ${h.name}?`) && act.run(() => del(`/webhooks/${h.id}`))}><Trash2 className="h-4 w-4" /></Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
