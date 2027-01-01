import { useState } from "react"
import { Download, Trash2 } from "lucide-react"
import { CodeBlock, CopyButton, Empty, ErrorNote, Notice, Select, SeverityBadge, ToolHeader } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { recordRun, usePref } from "@/lib/api"
import { downloadFile } from "@/lib/format"
import { exportRules, isBroad, validateRule } from "@/lib/security/firewall"

const BLANK = { name: "", direction: "inbound", action: "allow", protocol: "tcp", port: "", source: "" }
const INITIAL = { inbound: "block", outbound: "allow", rules: [{ id: "ssh", ...BLANK, name: "SSH from local network", port: "22", source: "192.168.0.0/16", enabled: true }] }
const FILES = { nftables: "cyberrest.nft", iptables: "rules.v4", ufw: "ufw-rules.sh" }

export default function FirewallTool() {
  const [config, save, saveError] = usePref("firewall", INITIAL)
  const [draft, setDraft] = useState(BLANK)
  const [error, setError] = useState("")
  const [format, setFormat] = useState("nftables")
  if (!config) return <ErrorNote>{saveError}</ErrorNote>
  const output = exportRules(format, config.rules, config)
  const change = (id, next) => save({ ...config, rules: config.rules.map((r) => (r.id === id ? { ...r, ...next } : r)) })
  const add = (e) => {
    e.preventDefault()
    const problem = validateRule(draft)
    setError(problem || "")
    if (problem) return
    save({ ...config, rules: [...config.rules, { ...draft, name: draft.name.trim(), port: draft.protocol === "icmp" ? "" : draft.port, id: crypto.randomUUID(), enabled: true }] })
    setDraft(BLANK)
  }
  const pick = (key, label, options) => (
    <div className="space-y-2">
      <Label htmlFor={`fw-${key}`}>{label}</Label>
      <Select id={`fw-${key}`} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
    </div>
  )
  return (
    <div className="space-y-6">
      <ToolHeader title="Firewall Builder">Design Linux firewall rules and export them. CyberRest does not change any firewall itself: you apply the file on your own machine.</ToolHeader>
      <ErrorNote>{saveError}</ErrorNote>
      <Card>
        <CardHeader><CardTitle className="text-lg">Rules</CardTitle><CardDescription>Checked from top to bottom. Replies and local traffic are always allowed.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {[["inbound", "Other incoming traffic"], ["outbound", "Other outgoing traffic"]].map(([key, label]) => (
              <div key={key} className="space-y-2">
                <Label htmlFor={key}>{label}</Label>
                <Select id={key} value={config[key]} onChange={(e) => save({ ...config, [key]: e.target.value })}><option value="block">Block</option><option value="allow">Allow</option></Select>
              </div>
            ))}
          </div>
          {config.rules.length === 0 ? <Empty>No rules yet.</Empty> : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {config.rules.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <Switch checked={r.enabled} aria-label={`Enable ${r.name}`} onCheckedChange={(enabled) => change(r.id, { enabled })} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{r.name}</div>
                    <div className="text-xs text-muted-foreground">{r.direction}, {r.protocol.toUpperCase()} {r.port && `port ${r.port}`}, {r.direction === "inbound" ? "from" : "to"} {r.source || "anywhere"}</div>
                    {isBroad(r) && <div className="text-xs text-warning">Open to the whole internet. Limit it to addresses you trust.</div>}
                  </div>
                  <SeverityBadge level={r.action === "allow" ? "pass" : "fail"}>{r.action}</SeverityBadge>
                  <Button size="icon" variant="ghost" aria-label={`Delete ${r.name}`} onClick={() => save({ ...config, rules: config.rules.filter((x) => x.id !== r.id) })}><Trash2 className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-lg">Add a rule</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={add} className="space-y-4">
            <ErrorNote>{error}</ErrorNote>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2"><Label htmlFor="fw-name">Name</Label><Input id="fw-name" required maxLength={60} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
              {pick("direction", "Direction", [["inbound", "Incoming"], ["outbound", "Outgoing"]])}
              {pick("action", "Action", [["allow", "Allow"], ["block", "Block"]])}
              {pick("protocol", "Protocol", [["tcp", "TCP"], ["udp", "UDP"], ["icmp", "ICMP (ping)"]])}
              <div className="space-y-2"><Label htmlFor="fw-port">Port or range</Label><Input id="fw-port" placeholder="443" disabled={draft.protocol === "icmp"} value={draft.port} onChange={(e) => setDraft({ ...draft, port: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="fw-source">{draft.direction === "inbound" ? "From" : "To"} (empty for anywhere)</Label><Input id="fw-source" placeholder="192.168.1.0/24" value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })} /></div>
            </div>
            <Button type="submit">Add rule</Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-lg">Export</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Select aria-label="Format" className="h-9 w-36" value={format} onChange={(e) => setFormat(e.target.value)}>{Object.keys(FILES).map((f) => <option key={f}>{f}</option>)}</Select>
            <CopyButton text={output} />
            <Button size="sm" className="gap-1.5" onClick={() => { downloadFile(FILES[format], output); recordRun("firewall-tool", `Exported ${config.rules.length} firewall rules for ${format}`) }}><Download className="h-3.5 w-3.5" /> Download</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Notice tone="warning">On a remote server, make sure a rule allows your own SSH connection before you apply this, or you will lock yourself out.</Notice>
          <CodeBlock>{output}</CodeBlock>
        </CardContent>
      </Card>
    </div>
  )
}
