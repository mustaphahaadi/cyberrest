import { useState } from "react"
import { Link } from "react-router-dom"
import { Mail, Trash2, UserPlus } from "lucide-react"
import { CopyButton, Empty, ErrorNote, Notice, Select, ToolHeader, useAction } from "../../components/tool-kit"
import { Badge } from "../../components/ui/badge"
import { Button } from "../../components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs"
import { useAuth } from "../../contexts/AuthContext"
import { del, post, useApi } from "../../lib/api"
import { formatDate, timeAgo } from "../../lib/format"

const ROLES = { admin: "Everything, including people and policies", analyst: "All tools, port scans and API keys", viewer: "All tools except port scans and API keys" }

export default function TeamManagement() {
  const { user, isAdmin, limits } = useAuth()
  const { data, error, reload } = useApi(isAdmin ? "/admin/overview" : null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ email: "", role: "analyst" })
  const [invited, setInvited] = useState(null)
  const invite = useAction(async (e) => {
    e.preventDefault()
    setInvited({ ...(await post("/admin/invites", form)), email: form.email })
    setForm({ email: "", role: "analyst" })
    await reload()
  })
  const act = useAction(async (fn) => {
    await fn()
    await reload()
  })
  if (!isAdmin) return <div className="space-y-6"><ToolHeader title="Team">Your role is {user.role}. {ROLES[user.role]}.</ToolHeader><Notice tone="info">The team is managed by workspace admins.</Notice></div>
  return (
    <div className="space-y-6">
      <ToolHeader title="Team" action={<Button className="gap-2 rounded-full px-5" onClick={() => { setInvited(null); setOpen(true) }}><UserPlus className="h-4 w-4" /> Invite</Button>}>Invite people and remove access. Change roles in the admin console.</ToolHeader>
      <ErrorNote>{error || act.error}</ErrorNote>
      {data && limits && limits.members !== null && (
        <p className="text-sm text-muted-foreground">{data.users.length + data.invites.length} of {limits.members} places used, counting open invitations. <Link to="/dashboard/subscription" className="text-primary underline">See plans</Link></p>
      )}
      <Tabs defaultValue="members">
        <TabsList className="w-fit"><TabsTrigger value="members">Members ({data?.users.length ?? 0})</TabsTrigger><TabsTrigger value="invites">Invitations ({data?.invites.length ?? 0})</TabsTrigger></TabsList>
        <TabsContent value="members">
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/40 text-left text-xs text-muted-foreground"><tr>{["Member", "Role", "Status", "Joined", "Last active", ""].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-border">
                  {(data?.users || []).map((m) => (
                    <tr key={m.id}>
                      <td className="px-5 py-3.5"><div className="font-medium">{m.name}{m.id === user.id && " (you)"}</div><div className="text-xs text-muted-foreground">{m.email}</div></td>
                      <td className="px-5 py-3.5"><Badge variant={m.role === "admin" ? "default" : "outline"} className="capitalize">{m.role}</Badge></td>
                      <td className="px-5 py-3.5"><Badge variant={m.status === "active" ? "success" : "destructive"} className="capitalize">{m.status}</Badge></td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted-foreground">{formatDate(m.created)}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted-foreground">{timeAgo(m.lastSeen)}</td>
                      <td className="px-5 py-3.5 text-right">{m.id !== user.id && !m.operator && <Button variant="ghost" size="icon" aria-label={`Remove ${m.name}`} onClick={() => window.confirm(`Remove ${m.name}? This deletes their account and everything they saved.`) && act.run(() => del(`/admin/users/${m.id}`))}><Trash2 className="h-4 w-4 text-destructive" /></Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="invites">
          <Card>
            <CardHeader><CardTitle className="text-lg">Waiting to join</CardTitle><CardDescription>Links work for 7 days. To send a new link, invite the same address again.</CardDescription></CardHeader>
            {data?.invites.length === 0 ? <Empty>No open invitations.</Empty> : (
              <ul className="divide-y divide-border border-t border-border">
                {(data?.invites || []).map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 px-(--card-pad) py-4">
                    <Mail className="h-4 w-4 text-primary" />
                    <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{i.email}</div><div className="text-xs text-muted-foreground">Expires {formatDate(i.expires)}</div></div>
                    <Badge variant="outline" className="capitalize">{i.role}</Badge>
                    <Button variant="outline" size="sm" onClick={() => act.run(() => del(`/admin/invites/${i.id}`))}>Cancel</Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>
      </Tabs>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Invite someone</DialogTitle><DialogDescription>They choose their own password when they join.</DialogDescription></DialogHeader>
          {invited ? (
            <div className="space-y-4">
              <Notice>{invited.emailed ? `An invitation was emailed to ${invited.email}. You can also share this link.` : `Send this link to ${invited.email} yourself. It is not shown again.`}</Notice>
              <div className="flex items-center gap-2"><Input readOnly aria-label="Invitation link" value={invited.link} onFocus={(e) => e.target.select()} /><CopyButton text={invited.link} /></div>
              <DialogFooter><Button onClick={() => setOpen(false)}>Done</Button></DialogFooter>
            </div>
          ) : (
            <form onSubmit={invite.run} className="space-y-4">
              <ErrorNote>{invite.error}</ErrorNote>
              <div className="space-y-2"><Label htmlFor="invite-email">Email</Label><Input id="invite-email" type="email" required placeholder="teammate@company.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="invite-role">Role</Label><Select id="invite-role" className="capitalize" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{Object.keys(ROLES).map((r) => <option key={r} value={r}>{r}</option>)}</Select><p className="text-xs text-muted-foreground">{ROLES[form.role]}.</p></div>
              <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={invite.busy}>Create invitation</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
