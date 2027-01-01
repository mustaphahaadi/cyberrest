import { useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Bell, Key, Monitor, Shield, Trash2, User } from "lucide-react"
import MfaSetup from "../../components/MfaSetup"
import { CopyButton, Empty, ErrorNote, Notice, ToolHeader, useAction } from "../../components/tool-kit"
import { Badge } from "../../components/ui/badge"
import { Button } from "../../components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { Switch } from "../../components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs"
import { useAuth } from "../../contexts/AuthContext"
import { del, patch, post, useApi, usePref } from "../../lib/api"
import { describeAgent, formatDate, timeAgo } from "../../lib/format"

const Section = ({ title, description, children }) => (
  <Card><CardHeader><CardTitle className="text-lg">{title}</CardTitle>{description && <CardDescription>{description}</CardDescription>}</CardHeader><CardContent>{children}</CardContent></Card>
)

function Account() {
  const { user, setUser } = useAuth()
  const [form, setForm] = useState({ name: user.name, email: user.email, company: user.company, phone: user.phone, password: "" })
  const [saved, setSaved] = useState(false)
  const newEmail = form.email.trim().toLowerCase() !== user.email.toLowerCase()
  const save = useAction(async (e) => {
    e.preventDefault()
    setSaved(false)
    setUser((await patch("/me", form)).user)
    setForm((prev) => ({ ...prev, password: "" }))
    setSaved(true)
  })
  const field = (id, label, props) => <div className="space-y-2"><Label htmlFor={`acc-${id}`}>{label}</Label><Input id={`acc-${id}`} value={form[id]} onChange={(e) => { setSaved(false); setForm({ ...form, [id]: e.target.value }) }} {...props} /></div>
  return (
    <Section title="Your details">
      <form onSubmit={save.run} className="max-w-lg space-y-4">
        <ErrorNote>{save.error}</ErrorNote>
        {saved && <Notice>Saved.</Notice>}
        {field("name", "Name", { required: true, autoComplete: "name" })}
        {field("email", "Email", { type: "email", required: true, autoComplete: "email" })}
        {newEmail && field("password", "Current password, to confirm the new email", { type: "password", required: true, autoComplete: "current-password" })}
        {field("company", "Company (optional)", { autoComplete: "organization" })}
        {field("phone", "Phone (optional)", { type: "tel", autoComplete: "tel" })}
        <Button type="submit" disabled={save.busy}>Save changes</Button>
      </form>
    </Section>
  )
}

function Password() {
  const [form, setForm] = useState({ current: "", password: "", confirm: "" })
  const [saved, setSaved] = useState(false)
  const save = useAction(async (e) => {
    e.preventDefault()
    setSaved(false)
    if (form.password !== form.confirm) throw new Error("New passwords do not match")
    await post("/me/password", form)
    setForm({ current: "", password: "", confirm: "" })
    setSaved(true)
  })
  return (
    <Section title="Password" description="Changing it signs out your other devices.">
      <form onSubmit={save.run} className="max-w-lg space-y-4">
        <ErrorNote>{save.error}</ErrorNote>
        {saved && <Notice>Password changed.</Notice>}
        {[["current", "Current password", "current-password"], ["password", "New password", "new-password"], ["confirm", "Repeat new password", "new-password"]].map(([key, label, auto]) => (
          <div key={key} className="space-y-2"><Label htmlFor={`pw-${key}`}>{label}</Label><Input id={`pw-${key}`} type="password" autoComplete={auto} minLength={key === "current" ? undefined : 8} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></div>
        ))}
        <Button type="submit" disabled={save.busy}>Change password</Button>
      </form>
    </Section>
  )
}

function Sessions() {
  const { data, error, reload } = useApi("/me/sessions")
  const act = useAction(async (id) => {
    await del(`/me/sessions/${id}`)
    await reload()
  })
  return (
    <Section title="Signed-in devices" description="Sign out anything you do not recognise, then change your password.">
      <ErrorNote>{error || act.error}</ErrorNote>
      <ul className="divide-y divide-border">
        {(data || []).map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-3">
            <Monitor className="h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1"><div className="text-sm font-medium">{describeAgent(s.agent)}</div><div className="text-xs text-muted-foreground">{s.ip} · active {timeAgo(s.lastSeen).toLowerCase()}</div></div>
            {s.current ? <Badge variant="success">This device</Badge> : <Button size="sm" variant="outline" onClick={() => act.run(s.id)}>Sign out</Button>}
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Notifications() {
  const [value, save, error] = usePref("notifications", {})
  const { data: config } = useApi("/config")
  return (
    <Section title="Email alerts">
      <ErrorNote>{error}</ErrorNote>
      {config && !config.mail && <Notice tone="info" className="mb-3">This server cannot send email yet. Your choices are saved and take effect once the operator sets it up.</Notice>}
      <div className="divide-y divide-border">
        {[["criticalAlerts", "High and critical findings", "When a tool you run finds something serious."], ["loginAlerts", "New sign-ins", "When your account is used from a browser it has not seen."]].map(([key, title, detail]) => (
          <div key={key} className="flex items-center justify-between gap-4 py-4">
            <div><div className="text-sm font-medium">{title}</div><div className="text-xs text-muted-foreground">{detail}</div></div>
            <Switch aria-label={title} disabled={!value} checked={Boolean(value?.[key])} onCheckedChange={(on) => save({ ...value, [key]: on })} />
          </div>
        ))}
      </div>
    </Section>
  )
}

function ApiKeys() {
  const { user } = useAuth()
  const { data: keys, error, reload } = useApi("/keys")
  const [label, setLabel] = useState("")
  const [token, setToken] = useState("")
  const create = useAction(async (e) => {
    e.preventDefault()
    setToken((await post("/keys", { label })).token)
    setLabel("")
    await reload()
  })
  const revoke = useAction(async (key) => {
    await del(`/keys/${key.id}`)
    await reload()
  })
  return (
    <Section title="API keys" description="For scripts and other systems. A key can do what your account can do through the API.">
      <div className="space-y-4">
        <ErrorNote>{error || create.error || revoke.error}</ErrorNote>
        {user.role === "viewer" ? <Notice tone="info">Creating keys needs the analyst role.</Notice> : (
          <form onSubmit={create.run} className="flex max-w-lg flex-col gap-2 sm:flex-row"><Input aria-label="Key name" required maxLength={60} placeholder="What is it for?" value={label} onChange={(e) => setLabel(e.target.value)} /><Button type="submit" disabled={create.busy}>Create key</Button></form>
        )}
        {token && <Notice tone="warning">Copy this key now. It is not shown again.<div className="mt-2 flex items-center gap-2"><code className="break-all" data-testid="api-key">{token}</code><CopyButton text={token} /></div></Notice>}
        {keys?.length === 0 && <Empty>No keys yet.</Empty>}
        <ul className="divide-y divide-border">
          {(keys || []).map((k) => (
            <li key={k.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1"><div className="flex items-center gap-2 text-sm font-medium">{k.label}{k.expired && <Badge variant="destructive">Expired</Badge>}</div><div className="text-xs text-muted-foreground"><code>{k.prefix}…</code> · created {formatDate(k.created)} · last used {timeAgo(k.lastUsed).toLowerCase()}</div></div>
              <Button variant="ghost" size="icon" aria-label={`Revoke ${k.label}`} onClick={() => window.confirm(`Revoke "${k.label}"? Anything using it stops working.`) && revoke.run(k)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  )
}

export default function Settings() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  if (user.mustEnrollMfa) return (
    <div className="space-y-6">
      <ToolHeader title="Set up two-factor sign-in">Your workspace requires it. Everything else opens once this is done.</ToolHeader>
      <Section title="Two-factor sign-in"><MfaSetup /></Section>
    </div>
  )
  return (
    <div className="space-y-6">
      <ToolHeader title="Settings">Your account, security, alerts and API keys.</ToolHeader>
      <Tabs value={params.get("tab") || "account"} onValueChange={(tab) => setParams({ tab }, { replace: true })}>
        <TabsList className="h-auto w-fit max-w-full flex-wrap">
          {[["account", "Account", User], ["security", "Security", Shield], ["notifications", "Alerts", Bell], ["api-keys", "API keys", Key]].map(([v, l, Icon]) => <TabsTrigger key={v} value={v} className="gap-1.5"><Icon className="h-3.5 w-3.5" /> {l}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="account"><Account /></TabsContent>
        <TabsContent value="security" className="space-y-6"><Section title="Two-factor sign-in"><MfaSetup /></Section><Password /><Sessions /></TabsContent>
        <TabsContent value="notifications"><Notifications /></TabsContent>
        <TabsContent value="api-keys"><ApiKeys /></TabsContent>
      </Tabs>
    </div>
  )
}
