import { useMemo, useState } from "react"
import { Activity, CheckCircle2, Download, Inbox, Lock, Search, Server, Users, XCircle } from "lucide-react"
import { CopyButton, Empty, ErrorNote, Notice, Select, Stat, ToolHeader, useAction } from "../../components/tool-kit"
import { Badge } from "../../components/ui/badge"
import { Button } from "../../components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card"
import { Input } from "../../components/ui/input"
import { Switch } from "../../components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs"
import { useAuth } from "../../contexts/AuthContext"
import { patch, post, useApi } from "../../lib/api"
import { downloadFile, formatDateTime, timeAgo, toCsv } from "../../lib/format"

const POLICIES = [
  ["require-mfa", "Require two-factor sign-in", "People without it can only open the page that sets it up."],
  ["idle-timeout", "Sign out after 15 minutes of inactivity", "Applies to every session in the workspace."],
  ["key-rotation", "Expire API keys after 90 days", "Older keys stop working until they are replaced."],
  ["open-signup", "Let anyone sign up", "New accounts start as viewers. When off, only invited people can join."],
  ["ip-allowlist", "Limit admin actions by IP address", "Admin pages work only from the addresses below."],
]

function SearchBox(props) {
  return (
    <div className="relative">
      <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" className="h-9 w-full pl-8 sm:w-56" {...props} />
    </div>
  )
}

function UsersTab({ users, self, act }) {
  const [query, setQuery] = useState("")
  const [role, setRole] = useState("all")
  const [reset, setReset] = useState(null)
  const q = query.trim().toLowerCase()
  const shown = users.filter((u) => (role === "all" || u.role === role) && (!q || `${u.name} ${u.email}`.toLowerCase().includes(q)))
  return (
    <Card>
      <CardHeader className="gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
        <div><CardTitle className="text-lg">Accounts</CardTitle><CardDescription>Suspending someone signs them out at once.</CardDescription></div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchBox aria-label="Search people" placeholder="Search people" value={query} onChange={(e) => setQuery(e.target.value)} />
          <Select aria-label="Filter by role" className="h-9 sm:w-32" value={role} onChange={(e) => setRole(e.target.value)}><option value="all">All roles</option><option value="admin">Admin</option><option value="analyst">Analyst</option><option value="viewer">Viewer</option></Select>
        </div>
      </CardHeader>
      {reset && (
        <CardContent>
          <Notice>Send this one-time link to {reset.email}. It works for 30 minutes.<div className="mt-2 flex items-center gap-2"><Input readOnly aria-label="Reset link" value={reset.link} /><CopyButton text={reset.link} /></div></Notice>
        </CardContent>
      )}
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-y border-border bg-muted/40 text-left text-xs text-muted-foreground"><tr>{["User", "Role", "Two-factor", "Status", "Last active", "Actions"].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-border">
            {shown.map((u) => (
              <tr key={u.id}>
                <td className="px-5 py-3.5"><div className="font-medium">{u.name}</div><div className="text-xs text-muted-foreground">{u.email}</div></td>
                <td className="px-5 py-3.5"><Select aria-label={`Role for ${u.name}`} className="h-8 w-28 text-xs" value={u.role} onChange={(e) => act.run(() => patch(`/admin/users/${u.id}`, { role: e.target.value }))}><option value="admin">Admin</option><option value="analyst">Analyst</option><option value="viewer">Viewer</option></Select></td>
                <td className="px-5 py-3.5"><Badge variant={u.mfa ? "success" : "warning"} className="gap-1">{u.mfa ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}{u.mfa ? "On" : "Off"}</Badge></td>
                <td className="px-5 py-3.5"><Badge variant={u.status === "active" ? "success" : "destructive"} className="capitalize">{u.status}</Badge></td>
                <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted-foreground">{timeAgo(u.lastSeen)}</td>
                <td className="px-5 py-3.5">
                  {u.id !== self && (
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => act.run(() => patch(`/admin/users/${u.id}`, { status: u.status === "active" ? "suspended" : "active" }))}>{u.status === "active" ? "Suspend" : "Restore"}</Button>
                      <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => act.run(async () => setReset({ email: u.email, ...(await post(`/admin/users/${u.id}/reset`)) }))}>Reset password</Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <Empty>Nobody matches.</Empty>}
      </CardContent>
    </Card>
  )
}

function PoliciesTab({ policies, ip, act }) {
  const [list, setList] = useState(policies.find((p) => p.id === "ip-allowlist").value)
  const byId = Object.fromEntries(policies.map((p) => [p.id, p]))
  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">Security policies</CardTitle><CardDescription>The server enforces these as soon as you change them.</CardDescription></CardHeader>
      <CardContent className="divide-y divide-border p-0">
        {POLICIES.map(([id, title, detail]) => (
          <div key={id} className="space-y-3 px-(--card-pad) py-4">
            <div className="flex items-center justify-between gap-4">
              <div><div className="text-sm font-medium">{title}</div><p className="text-xs text-muted-foreground">{detail}</p></div>
              <Switch checked={byId[id].enabled} aria-label={title} onCheckedChange={(enabled) => act.run(() => patch(`/admin/policies/${id}`, { enabled, ...(id === "ip-allowlist" && { value: list }) }))} />
            </div>
            {id === "ip-allowlist" && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input aria-label="Allowed addresses" className="h-9 font-mono text-xs" placeholder={`${ip}, 203.0.113.0/24`} value={list} onChange={(e) => setList(e.target.value)} />
                <Button size="sm" variant="outline" disabled={list === byId[id].value} onClick={() => act.run(() => patch(`/admin/policies/${id}`, { value: list }))}>Save addresses</Button>
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function AuditTab({ audit, intact }) {
  const [query, setQuery] = useState("")
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return audit.filter((l) => !q || `${l.actor} ${l.action} ${l.target}`.toLowerCase().includes(q))
  }, [audit, query])
  return (
    <Card>
      <CardHeader className="gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
        <div><CardTitle className="text-lg">Audit log</CardTitle><CardDescription>Newest 500 entries. Entries cannot be edited or deleted.</CardDescription></div>
        <SearchBox aria-label="Filter events" placeholder="Filter events" value={query} onChange={(e) => setQuery(e.target.value)} />
      </CardHeader>
      <CardContent>{intact ? <Notice>Every entry matches its fingerprint. The log has not been altered.</Notice> : <ErrorNote>The entries no longer match their fingerprints. The database may have been edited outside CyberRest.</ErrorNote>}</CardContent>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-y border-border bg-muted/40 text-left text-xs text-muted-foreground"><tr>{["Time", "Who", "Action", "Target", "Result"].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-border">
            {rows.map((l) => (
              <tr key={l.id}><td className="whitespace-nowrap px-5 py-3 text-xs text-muted-foreground">{formatDateTime(l.ts)}</td><td className="px-5 py-3 text-xs">{l.actor}</td><td className="px-5 py-3 font-mono text-xs text-primary">{l.action}</td><td className="px-5 py-3 text-xs break-all">{l.target}</td><td className="px-5 py-3"><Badge variant={l.result === "success" ? "success" : "warning"}>{l.result}</Badge></td></tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <Empty>No events match.</Empty>}
      </CardContent>
    </Card>
  )
}

function HealthTab() {
  const { data, error } = useApi("/health")
  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">System health</CardTitle><CardDescription>Measured just now. Optional services are turned on with settings on the server.</CardDescription></CardHeader>
      <CardContent>
        <ErrorNote>{error}</ErrorNote>
        <ul className="divide-y divide-border">
          {(data?.components || []).map((c) => (
            <li key={c.name} className="flex items-center justify-between gap-3 py-3 text-sm"><span>{c.name}{c.detail && <span className="ml-2 text-xs text-muted-foreground">{c.detail}</span>}</span><Badge variant={c.status === "operational" ? "success" : "outline"} className="capitalize">{c.status}</Badge></li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

export default function AdminPanel() {
  const { user, isAdmin, refresh } = useAuth()
  const { data, error, reload } = useApi(isAdmin ? "/admin/overview" : null)
  const act = useAction(async (fn) => {
    await fn()
    await Promise.all([reload(), refresh()])
  })
  if (!isAdmin) return <div className="space-y-6"><ToolHeader title="Admin Console">Manage people, policies and logs.</ToolHeader><Notice tone="warning">You need the admin role to open this page. Your role is {user.role}.</Notice></div>
  const active = data?.users.filter((u) => u.status === "active") || []
  return (
    <div className="space-y-6">
      <ToolHeader title="Admin Console" action={data && <Button variant="outline" size="sm" className="gap-2 rounded-full px-4" onClick={() => downloadFile("cyberrest-audit-log.csv", toCsv([["Time", "Actor", "Action", "Target", "Result"], ...data.audit.map((l) => [new Date(l.ts).toISOString(), l.actor, l.action, l.target, l.result])]), "text/csv")}><Download className="h-3.5 w-3.5" /> Export audit log</Button>}>Manage people, policies and logs.</ToolHeader>
      <ErrorNote>{error || act.error}</ErrorNote>
      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Active accounts" value={`${active.length}/${data.users.length}`} />
            <Stat label="Admins" value={active.filter((u) => u.role === "admin").length} />
            <Stat label="Without two-factor" value={active.filter((u) => !u.mfa).length} tone={active.some((u) => !u.mfa) ? "text-warning" : "text-success"} />
            <Stat label="Messages" value={data.inbox.filter((m) => m.kind === "contact").length} />
          </div>
          <Tabs defaultValue="users">
            <TabsList className="h-auto flex-wrap">
              {[["users", "People", Users], ["policies", "Policies", Lock], ["audit", "Audit log", Activity], ["inbox", "Messages", Inbox], ["health", "Health", Server]].map(([v, l, Icon]) => <TabsTrigger key={v} value={v} className="gap-1.5"><Icon className="h-3.5 w-3.5" /> {l}</TabsTrigger>)}
            </TabsList>
            <TabsContent value="users"><UsersTab users={data.users} self={user.id} act={act} /></TabsContent>
            <TabsContent value="policies"><PoliciesTab policies={data.policies} ip={data.ip} act={act} /></TabsContent>
            <TabsContent value="audit"><AuditTab audit={data.audit} intact={data.auditIntact} /></TabsContent>
            <TabsContent value="inbox">
              <Card>
                <CardHeader><CardTitle className="text-lg">Messages</CardTitle><CardDescription>From the public contact form, plus newsletter sign-ups.</CardDescription></CardHeader>
                {data.inbox.length === 0 ? <Empty>No messages yet.</Empty> : (
                  <ul className="divide-y divide-border border-t border-border">
                    {data.inbox.map((m) => (
                      <li key={m.id} className="space-y-1 px-(--card-pad) py-4">
                        <div className="flex flex-wrap items-center gap-2 text-sm"><Badge variant="outline">{m.kind === "contact" ? "Message" : "Newsletter"}</Badge><span className="font-medium">{m.name}</span><a className="text-primary underline" href={`mailto:${m.email}`}>{m.email}</a><span className="ml-auto text-xs text-muted-foreground">{formatDateTime(m.ts)}</span></div>
                        {m.body && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{m.body}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </TabsContent>
            <TabsContent value="health"><HealthTab /></TabsContent>
          </Tabs>
        </>
      )}
    </div>
  )
}
