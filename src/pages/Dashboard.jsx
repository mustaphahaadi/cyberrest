import { Link } from "react-router-dom"
import { AlertTriangle, ArrowRight, CheckCircle2, Circle, FileCheck2, KeyRound, Lock, ShieldAlert } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card"
import { Badge } from "../components/ui/badge"
import { Button } from "../components/ui/button"
import { Empty, ErrorNote, SeverityBadge, Stat, scoreTone } from "../components/tool-kit"
import { useAuth } from "../contexts/AuthContext"
import ToolsGrid from "../components/ToolsGrid"
import { useApi } from "../lib/api"
import { toolPath, toolTitle } from "../lib/activity"
import { timeAgo } from "../lib/format"

const QUICK = [
  { label: "Generate password", desc: "Random and strong", icon: KeyRound, path: "/dashboard/tools/password-generator" },
  { label: "Encrypt text", desc: "AES-256, on this device", icon: Lock, path: "/dashboard/tools/encryption-tool" },
  { label: "Check a file hash", desc: "SHA-256 or SHA-512", icon: FileCheck2, path: "/dashboard/tools/file-integrity-checker" },
  { label: "Check a link", desc: "Look for phishing signs", icon: ShieldAlert, path: "/dashboard/tools/phishing-detector" },
]

export default function Dashboard() {
  const { user, isAdmin } = useAuth()
  const { data: stats, error } = useApi("/stats?days=30")
  const { data: events } = useApi("/events?limit=60")
  const { data: admin } = useApi(isAdmin ? "/admin/overview" : null)

  const used = new Set(stats?.toolsUsed || [])
  const checklist = [
    { label: "Turn on two-factor sign-in", done: user.mfa, path: "/dashboard/settings?tab=security" },
    { label: "Check a password for breaches", done: used.has("data-breach-scanner"), path: "/dashboard/tools/data-breach-scanner" },
    { label: "Check this device", done: used.has("device-security-scanner"), path: "/dashboard/tools/device-security-scanner" },
    { label: "Check your domain", done: used.has("network-scanner"), path: "/dashboard/tools/network-scanner" },
    { label: "Finish the security audit", done: used.has("security-audit"), path: "/dashboard/tools/security-audit" },
    { label: "Complete a training course", done: used.has("security-training"), path: "/dashboard/tools/security-training" },
  ]
  const complete = checklist.filter((i) => i.done).length
  const audit = stats?.auditScores.at(-1)?.score
  const serious = (stats?.bySeverity || []).filter((s) => ["high", "critical"].includes(s.severity)).reduce((n, s) => n + s.n, 0)
  const noMfa = admin?.users.filter((u) => u.status === "active" && !u.mfa).length || 0

  const alerts = [
    ...(!user.mfa ? [{ id: "mfa", severity: "medium", title: "Your account has no second factor", detail: "A stolen password would be enough to sign in as you.", action: "Set it up", path: "/dashboard/settings?tab=security" }] : []),
    ...(noMfa > (user.mfa ? 0 : 1) ? [{ id: "team-mfa", severity: "medium", title: `${noMfa} active accounts have no second factor`, detail: "You can require it for everyone in the security policies.", action: "Review", path: "/dashboard/admin" }] : []),
    ...(admin && !admin.auditIntact ? [{ id: "audit", severity: "critical", title: "The audit log has been altered", detail: "Its entries no longer match their fingerprints. Someone may have edited the database.", action: "Open log", path: "/dashboard/admin" }] : []),
    ...(events || []).filter((e) => ["high", "critical"].includes(e.severity) && Date.now() - e.ts < 7 * 86400000).slice(0, 4)
      .map((e) => ({ id: e.id, severity: e.severity, title: toolTitle(e.tool), detail: `${e.summary} · ${timeAgo(e.ts)}`, action: "Open tool", path: toolPath(e.tool) })),
  ]

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Welcome, {user.name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{stats?.scope === "workspace" ? "Activity across your workspace" : "Your activity"} in the last 30 days.</p>
      </div>
      <ErrorNote>{error}</ErrorNote>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Audit score" value={audit === undefined ? "—" : `${audit}/100`} tone={audit === undefined ? undefined : scoreTone(audit)} meta={audit === undefined ? "Finish the audit to get one" : "From the latest audit"} />
        <Stat label="Checks run" value={stats?.total ?? "—"} />
        <Stat label="High-risk findings" value={stats ? serious : "—"} tone={serious ? "text-destructive" : undefined} />
        {isAdmin ? <Stat label="Accounts with two-factor" value={admin ? `${admin.users.filter((u) => u.mfa).length}/${admin.users.length}` : "—"} /> : <Stat label="Tools used" value={stats ? used.size : "—"} />}
      </div>

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-2 space-y-0 pb-4">
          <div>
            <CardTitle className="text-lg">Getting protected</CardTitle>
            <CardDescription>Each step ticks itself off once you have done it.</CardDescription>
          </div>
          <Badge variant={complete === checklist.length ? "success" : "default"} className="shrink-0 tabular-nums">{complete} of {checklist.length}</Badge>
        </CardHeader>
        <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {checklist.map((item) => (
            <Link key={item.label} to={item.path} className={`flex items-center gap-2.5 rounded-md border px-3 py-2.5 text-sm transition-colors ${item.done ? "border-primary/40 bg-primary/10" : "border-border hover:border-primary/40"}`}>
              {item.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-label="Done" /> : <Circle className="h-4 w-4 shrink-0 text-muted-foreground" aria-label="To do" />}
              {item.label}
            </Link>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section className="space-y-3">
            <h3 className="font-display text-lg font-semibold">Needs attention</h3>
            {alerts.length === 0 && <Card><Empty>Nothing needs your attention.</Empty></Card>}
            {alerts.map((alert) => (
              <div key={alert.id} className={`flex flex-col gap-4 rounded-md border p-4 sm:flex-row sm:items-center sm:justify-between ${alert.severity === "medium" ? "border-warning/40 bg-warning/10" : "border-destructive/40 bg-destructive/10"}`}>
                <div className="flex items-start gap-3">
                  <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${alert.severity === "medium" ? "text-warning" : "text-destructive"}`} />
                  <div>
                    <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium">{alert.title}</span><SeverityBadge level={alert.severity} /></div>
                    <p className="mt-1 text-xs text-muted-foreground">{alert.detail}</p>
                  </div>
                </div>
                {alert.path && <Button asChild variant="outline" size="sm" className="shrink-0 gap-1 self-start rounded-full px-4 text-xs sm:self-center"><Link to={alert.path}>{alert.action} <ArrowRight className="h-3 w-3" /></Link></Button>}
              </div>
            ))}
          </section>
          <section>
            <h3 className="mb-3 font-display text-lg font-semibold">Quick launch</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {QUICK.map((qa) => (
                <Link key={qa.label} to={qa.path} className="flex items-center gap-3 rounded-md border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent/50">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-primary"><qa.icon className="h-4 w-4" /></span>
                  <span className="min-w-0"><span className="block text-sm font-medium">{qa.label}</span><span className="block text-xs text-muted-foreground">{qa.desc}</span></span>
                </Link>
              ))}
            </div>
          </section>
        </div>
        <section className="lg:col-span-5">
          <h3 className="mb-3 font-display text-lg font-semibold">Recent activity</h3>
          <Card>
            {events?.length === 0 && <Empty>Nothing yet. Run a tool and it will show up here.</Empty>}
            <ul className="divide-y divide-border">
              {(events || []).slice(0, 8).map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{toolTitle(e.tool)}</p>
                    <p className="text-xs text-muted-foreground break-words">{e.summary}{isAdmin && e.user !== user.email ? ` · ${e.user}` : ""}</p>
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{timeAgo(e.ts)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </div>
      <ToolsGrid />
    </div>
  )
}
