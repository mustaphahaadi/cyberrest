import { useState } from "react"
import { Empty, ErrorNote, Notice, Select, Stat, ToolHeader, useAction } from "../../components/tool-kit"
import { Badge } from "../../components/ui/badge"
import { Button } from "../../components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card"
import { Input } from "../../components/ui/input"
import { Switch } from "../../components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs"
import { useAuth } from "../../contexts/AuthContext"
import { patch, useApi } from "../../lib/api"
import { formatDate, formatDateTime, timeAgo } from "../../lib/format"
import { PLANS } from "../../../shared/plans"
import { Ticket } from "./Support"

export default function Platform() {
  const { user, workspace } = useAuth()
  const { data, error, reload } = useApi(user.operator ? "/platform" : null)
  const [query, setQuery] = useState("")
  const act = useAction(async (path, body) => {
    await patch(path, body)
    await reload()
  })
  if (!user.operator) return <div className="space-y-6"><ToolHeader title="Customers">For the people who run this server.</ToolHeader><Notice tone="warning">Your account does not have access to this page.</Notice></div>
  const q = query.trim().toLowerCase()
  const shown = (data?.workspaces || []).filter((w) => !q || `${w.name} ${w.contact}`.toLowerCase().includes(q))
  return (
    <div className="space-y-6">
      <ToolHeader title="Customers">Every workspace on this server. You see accounts and plans, not what customers find with the tools.</ToolHeader>
      <ErrorNote>{error || act.error}</ErrorNote>
      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Workspaces" value={data.workspaces.length} />
            <Stat label="Paying" value={data.workspaces.filter((w) => w.paying).length} />
            <Stat label="People" value={data.workspaces.reduce((n, w) => n + w.members, 0)} />
            <Stat label="Open requests" value={data.tickets.filter((t) => t.status === "open").length} />
          </div>
          <Tabs defaultValue="workspaces">
            <TabsList className="h-auto flex-wrap"><TabsTrigger value="workspaces">Workspaces</TabsTrigger><TabsTrigger value="requests">Requests</TabsTrigger><TabsTrigger value="inbox">Messages</TabsTrigger><TabsTrigger value="settings">Sign-up</TabsTrigger></TabsList>
            <TabsContent value="workspaces">
              <Card>
                <CardHeader className="gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between"><CardTitle className="text-lg">Workspaces</CardTitle><Input type="search" aria-label="Search workspaces" placeholder="Search" className="h-9 sm:w-56" value={query} onChange={(e) => setQuery(e.target.value)} /></CardHeader>
                <CardContent className="overflow-x-auto p-0">
                  <table className="w-full text-sm">
                    <thead className="border-y border-border bg-muted/40 text-left text-xs text-muted-foreground"><tr>{["Workspace", "Plan", "People", "Created", "Last active", "Status"].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-border">
                      {shown.map((w) => (
                        <tr key={w.id}>
                          <td className="px-5 py-3.5"><div className="font-medium">{w.name}</div><div className="text-xs text-muted-foreground">{w.contact}</div></td>
                          <td className="px-5 py-3.5">{w.paying ? <Badge variant="success" className="capitalize">{w.plan}, {w.billingStatus.replace("_", " ")}</Badge> : <Select aria-label={`Plan for ${w.name}`} className="h-8 w-28 text-xs" value={w.plan} onChange={(e) => act.run(`/platform/workspaces/${w.id}`, { plan: e.target.value })}>{PLANS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}</td>
                          <td className="px-5 py-3.5 tabular-nums">{w.members}</td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted-foreground">{formatDate(w.created)}</td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted-foreground">{timeAgo(w.lastSeen)}</td>
                          <td className="px-5 py-3.5"><div className="flex items-center gap-2"><Badge variant={w.status === "active" ? "success" : "destructive"} className="capitalize">{w.status}</Badge>{w.id !== workspace?.id && <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => (w.status !== "active" || window.confirm(`Suspend ${w.name}? Everyone in it is signed out. Billing continues.`)) && act.run(`/platform/workspaces/${w.id}`, { status: w.status === "active" ? "suspended" : "active" })}>{w.status === "active" ? "Suspend" : "Restore"}</Button>}</div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {shown.length === 0 && <Empty>No workspace matches.</Empty>}
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="requests"><Card>{data.tickets.length === 0 ? <Empty>No requests to CyberRest support.</Empty> : <ul className="divide-y divide-border">{data.tickets.map((t) => <Ticket key={t.id} ticket={t} reload={reload} showRequester />)}</ul>}</Card></TabsContent>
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
            <TabsContent value="settings">
              <Card><CardContent className="flex items-center justify-between gap-4 pt-(--card-pad)"><div><div className="text-sm font-medium">Let anyone create a workspace</div><p className="text-xs text-muted-foreground">When off, only people with an invitation can sign up.</p></div><Switch aria-label="Let anyone create a workspace" checked={data.openSignup} onCheckedChange={(openSignup) => act.run("/platform/settings", { openSignup })} /></CardContent></Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  )
}
