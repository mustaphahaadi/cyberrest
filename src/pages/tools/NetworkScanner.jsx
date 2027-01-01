import { useState } from "react"
import { ErrorNote, Finding, Findings, Notice, SeverityBadge, Stat, ToolHeader, scoreTone, useAction } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/contexts/AuthContext"
import { post, recordRun, useApi } from "@/lib/api"
import { auditDomain, cleanDomain } from "@/lib/security/dns"

const RISKY = {
  21: "FTP sends passwords in plain text. Use SFTP.", 23: "Telnet is not encrypted. Use SSH.", 139: "File sharing should not be reachable from other networks.",
  445: "File sharing is a common ransomware route. Limit who can reach it.", 3389: "Remote Desktop is attacked constantly. Put it behind a VPN.", 5900: "VNC often has weak passwords. Put it behind a VPN.",
  6379: "Redis has no password by default.", 9200: "Elasticsearch may be open without a password.", 27017: "MongoDB may be open without a password.",
  1433: "Databases should only accept local connections.", 3306: "Databases should only accept local connections.", 5432: "Databases should only accept local connections.",
}

function DomainAudit() {
  const [value, setValue] = useState("")
  const [result, setResult] = useState(null)
  const scan = useAction(async (e) => {
    e.preventDefault()
    setResult(null)
    const domain = cleanDomain(value)
    if (!domain) throw new Error("Enter a domain such as example.com")
    const next = await auditDomain(domain)
    setResult({ domain, ...next })
    recordRun("network-scanner", `${domain}: DNS and email security ${next.score}/100`, { severity: next.score < 50 ? "medium" : "info" })
  })
  return (
    <div className="space-y-4">
      <form onSubmit={scan.run} className="flex flex-col gap-2 sm:flex-row">
        <Input aria-label="Domain" placeholder="example.com" required value={value} onChange={(e) => setValue(e.target.value)} />
        <Button type="submit" disabled={scan.busy}>{scan.busy ? "Checking..." : "Check domain"}</Button>
      </form>
      <ErrorNote>{scan.error}</ErrorNote>
      {result && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Score" value={`${result.score}/100`} tone={scoreTone(result.score)} />
            <Stat label="Addresses" value={result.addresses.length} meta={result.addresses.slice(0, 2).join(", ") || "None"} />
            <Stat label="Mail servers" value={result.mail.length} meta={result.mail.length ? "Receives email" : "Does not receive email"} />
          </div>
          <Card>
            <CardHeader><CardTitle className="text-lg">{result.domain}</CardTitle><CardDescription>Whether others can forge your email or your DNS answers.</CardDescription></CardHeader>
            <CardContent><Findings>{result.findings.map((f) => <Finding key={f.title} tone={f.status} title={f.title}>{f.detail}</Finding>)}</Findings></CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

function PortScan() {
  const { user, workspace } = useAuth()
  const { data: config } = useApi("/config")
  const [host, setHost] = useState("127.0.0.1")
  const [result, setResult] = useState(null)
  const scan = useAction(async (e) => {
    e.preventDefault()
    setResult(null)
    const next = await post("/scan/ports", { host: host.trim() })
    setResult(next)
    const open = next.ports.filter((p) => p.state === "open")
    recordRun("network-scanner", `${next.host}: ${open.length} open ports`, { severity: open.some((p) => RISKY[p.port]) ? "medium" : "info" })
  })
  if (config && !config.lanScan) return <Notice tone="info">Port scanning is off on this server. An operator can turn it on with <code>ENABLE_LAN_SCAN=1</code>.</Notice>
  if (workspace && !workspace.canScan) return <Notice tone="info">Port scans run from the CyberRest server, so only the team that runs it can use them. The other checks on this page work for everyone.</Notice>
  if (user.role === "viewer") return <Notice tone="info">Port scanning needs the analyst role. Ask a workspace admin.</Notice>
  const open = result?.ports.filter((p) => p.state === "open") || []
  const blocked = result?.ports.filter((p) => p.state === "filtered").length || 0
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Tests common ports from the computer running CyberRest. Only private addresses are allowed. Scan only devices you own or manage.</p>
      <form onSubmit={scan.run} className="flex flex-col gap-2 sm:flex-row">
        <Input aria-label="Private IP address" placeholder="192.168.1.1" required value={host} onChange={(e) => setHost(e.target.value)} />
        <Button type="submit" disabled={scan.busy}>{scan.busy ? "Scanning..." : "Scan ports"}</Button>
      </form>
      <ErrorNote>{scan.error}</ErrorNote>
      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">{result.host} <SeverityBadge level={open.some((p) => RISKY[p.port]) ? "medium" : "clean"}>{open.length} open</SeverityBadge></CardTitle>
            <CardDescription>{result.ports.length} ports tested{blocked ? `. ${blocked} did not answer, so they may be blocked or the device may be off.` : ""}</CardDescription>
          </CardHeader>
          <CardContent>
            {open.length ? <Findings>{open.map((p) => <Finding key={p.port} tone={RISKY[p.port] ? "warn" : "info"} title={`${p.port} · ${p.service}`}>{RISKY[p.port] || "Open. Close it if you do not use this service."}</Finding>)}</Findings> : <Notice>No open ports among those tested.</Notice>}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default function NetworkScanner() {
  return (
    <div className="space-y-6">
      <ToolHeader title="Network Scanner" privacy="Domain checks ask Cloudflare's public DNS. Port scans stay inside your network.">See what your domain and devices expose.</ToolHeader>
      <Tabs defaultValue="domain">
        <TabsList className="w-fit"><TabsTrigger value="domain">Domain</TabsTrigger><TabsTrigger value="ports">Local ports</TabsTrigger></TabsList>
        <TabsContent value="domain"><DomainAudit /></TabsContent>
        <TabsContent value="ports"><PortScan /></TabsContent>
      </Tabs>
    </div>
  )
}
