import { useState } from "react"
import { Empty, ErrorNote, Notice, Select, ToolHeader, useAction } from "../../components/tool-kit"
import { Badge } from "../../components/ui/badge"
import { Button } from "../../components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs"
import { Textarea } from "../../components/ui/textarea"
import { useAuth } from "../../contexts/AuthContext"
import { patch, post, useApi } from "../../lib/api"
import { formatDateTime } from "../../lib/format"

const BLANK = { subject: "", priority: "medium", category: "general", audience: "workspace", description: "" }
const FAQ = [
  ["How do I reset my password?", "Choose Forgot password on the sign-in page. If the server cannot send email, an admin can create a reset link for you in the admin console."],
  ["What leaves my device?", "Encryption, password generation, file hashing, file scanning and phishing checks stay in your browser. Breach, domain and package checks ask public services, and each tool says what it sends."],
  ["I forgot my vault passphrase. Can you reset it?", "No. The server only holds the encrypted copy, so nobody can open it without the passphrase."],
  ["How do I change someone's role?", "Admins can do it in the admin console under People."],
]

export function Ticket({ ticket, reload, showRequester }) {
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState("")
  const send = useAction(async (e) => {
    e.preventDefault()
    await post(`/tickets/${ticket.id}/messages`, { body: reply })
    setReply("")
    await reload()
  })
  const setStatus = useAction(async (status) => {
    await patch(`/tickets/${ticket.id}`, { status })
    await reload()
  })
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full flex-col justify-between gap-3 px-(--card-pad) py-4 text-left hover:bg-accent/40 sm:flex-row sm:items-center">
        <span><span className="mr-2 font-mono text-xs text-primary">#{ticket.id}</span><span className="text-sm font-medium">{ticket.subject}</span><span className="block text-xs text-muted-foreground">{formatDateTime(ticket.created)}{showRequester && ` · ${ticket.requester}`}{ticket.workspace && ` · ${ticket.workspace}`}{!ticket.workspace && ticket.audience === "platform" && " · to CyberRest support"}</span></span>
        <span className="flex gap-2"><Badge variant={ticket.priority === "high" ? "destructive" : ticket.priority === "medium" ? "warning" : "outline"} className="capitalize">{ticket.priority}</Badge><Badge variant={ticket.status === "open" ? "info" : "success"} className="capitalize">{ticket.status}</Badge></span>
      </button>
      {open && (
        <div className="space-y-4 px-(--card-pad) pb-5">
          {ticket.messages.map((m) => <div key={`${m.ts}-${m.author}`} className="rounded-md border border-border bg-muted/40 p-3"><div className="mb-1 text-xs text-muted-foreground">{m.author} · {formatDateTime(m.ts)}</div><p className="whitespace-pre-wrap break-words text-sm">{m.body}</p></div>)}
          <ErrorNote>{send.error || setStatus.error}</ErrorNote>
          <form onSubmit={send.run} className="space-y-2">
            <Textarea aria-label="Reply" required rows={2} placeholder="Write a reply" value={reply} onChange={(e) => setReply(e.target.value)} />
            <div className="flex gap-2"><Button type="submit" size="sm" disabled={send.busy}>Send reply</Button><Button type="button" size="sm" variant="outline" onClick={() => setStatus.run(ticket.status === "open" ? "resolved" : "open")}>{ticket.status === "open" ? "Mark resolved" : "Reopen"}</Button></div>
          </form>
        </div>
      )}
    </li>
  )
}

export default function Support() {
  const { isAdmin } = useAuth()
  const { data: tickets, error, reload } = useApi("/tickets")
  const [tab, setTab] = useState("tickets")
  const [form, setForm] = useState(BLANK)
  const [created, setCreated] = useState(null)
  const submit = useAction(async (e) => {
    e.preventDefault()
    setCreated((await post("/tickets", form)).id)
    setForm(BLANK)
    await reload()
    setTab("tickets")
  })
  const pick = (key, label, options) => <div className="space-y-2"><Label htmlFor={`t-${key}`}>{label}</Label><Select id={`t-${key}`} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></div>
  return (
    <div className="space-y-6">
      <ToolHeader title="Support Desk">{isAdmin ? "Answer requests from people in your workspace, or ask CyberRest for help." : "Ask your workspace admins or CyberRest for help."}</ToolHeader>
      {created && <Notice>Ticket #{created} was created. Replies appear here.</Notice>}
      <ErrorNote>{error}</ErrorNote>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-fit"><TabsTrigger value="tickets">Tickets ({tickets?.length ?? 0})</TabsTrigger><TabsTrigger value="new">New ticket</TabsTrigger><TabsTrigger value="faq">FAQ</TabsTrigger></TabsList>
        <TabsContent value="tickets"><Card>{tickets?.length === 0 ? <Empty>No tickets yet.</Empty> : <ul className="divide-y divide-border">{(tickets || []).map((t) => <Ticket key={t.id} ticket={t} reload={reload} showRequester={isAdmin} />)}</ul>}</Card></TabsContent>
        <TabsContent value="new">
          <Card>
            <CardHeader><CardTitle className="text-lg">New ticket</CardTitle><CardDescription>Do not include passwords or keys.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={submit.run} className="max-w-xl space-y-4">
                <ErrorNote>{submit.error}</ErrorNote>
                <div className="space-y-2"><Label htmlFor="t-subject">Subject</Label><Input id="t-subject" required maxLength={150} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
                {pick("audience", "Who should answer?", [["workspace", "My workspace admins"], ["platform", "CyberRest support (your admins can see it too)"]])}
                <div className="grid gap-4 sm:grid-cols-2">{pick("priority", "Priority", [["low", "Low"], ["medium", "Medium"], ["high", "High"]])}{pick("category", "Category", [["general", "General"], ["security", "Security incident"], ["billing", "Billing"], ["api", "API and integrations"]])}</div>
                <div className="space-y-2"><Label htmlFor="t-desc">What happened?</Label><Textarea id="t-desc" rows={5} maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
                <Button type="submit" disabled={submit.busy}>Create ticket</Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="faq"><div className="grid gap-4 md:grid-cols-2">{FAQ.map(([q, a]) => <Card key={q} className="space-y-2 p-5"><h3 className="font-display text-sm font-semibold">{q}</h3><p className="text-sm leading-relaxed text-muted-foreground">{a}</p></Card>)}</div></TabsContent>
      </Tabs>
    </div>
  )
}
