import { useEffect, useState } from "react"
import { Lock, Trash2 } from "lucide-react"
import { CopyButton, Empty, ErrorNote, ToolHeader, useAction } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import VaultGate from "@/components/VaultGate"
import { recordRun } from "@/lib/api"
import { parseOtp, totpCode } from "@/lib/security/totp"

function Code({ account, now, onDelete }) {
  const [code, setCode] = useState("")
  const step = Math.floor(now / 1000 / account.period)
  const left = account.period - (Math.floor(now / 1000) % account.period)
  useEffect(() => {
    let live = true
    totpCode(account, step * account.period * 1000).then((next) => live && setCode(next))
    return () => {
      live = false
    }
  }, [account, step])
  const half = Math.ceil(code.length / 2)
  return (
    <li className="flex flex-wrap items-center gap-3 px-(--card-pad) py-4">
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{account.name}</div>
        <div className="font-mono text-2xl font-semibold tabular-nums tracking-wider" data-testid="otp">{code.slice(0, half)} {code.slice(half)}</div>
        <div className="mt-1.5 h-1 max-w-40 rounded-full bg-muted">
          <div className={`h-1 rounded-full ${left <= 5 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${(left / account.period) * 100}%` }} />
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">New code in {left}s</span>
      </div>
      <CopyButton text={code} />
      <Button variant="ghost" size="icon" aria-label={`Remove ${account.name}`} onClick={onDelete}><Trash2 className="h-4 w-4" /></Button>
    </li>
  )
}

function Accounts({ items, setItems, lock }) {
  const [now, setNow] = useState(() => Date.now())
  const [form, setForm] = useState({ name: "", key: "" })
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const add = useAction(async (e) => {
    e.preventDefault()
    const account = parseOtp(form.key, form.name)
    await totpCode(account)
    await setItems([...items, { ...account, id: crypto.randomUUID() }])
    setForm({ name: "", key: "" })
    recordRun("two-factor-manager", "Added an authenticator account")
  })
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-lg">Codes</CardTitle>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={lock}><Lock className="h-3.5 w-3.5" /> Lock</Button>
        </CardHeader>
        <CardContent className="p-0">
          {items.length === 0 ? <Empty>No accounts yet. Add one with the setup key from the service&apos;s security page.</Empty> : (
            <ul className="divide-y divide-border border-t border-border">
              {items.map((account) => (
                <Code key={account.id} account={account} now={now} onDelete={() => {
                  if (window.confirm(`Remove ${account.name}? You need another way to sign in to it first.`)) setItems(items.filter((a) => a.id !== account.id))
                }} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card className="self-start lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-lg">Add an account</CardTitle>
          <CardDescription>When a site shows a QR code, choose &quot;enter key manually&quot; and paste the key here.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={add.run} className="space-y-4">
            <ErrorNote>{add.error}</ErrorNote>
            <div className="space-y-2">
              <Label htmlFor="otp-name">Account name</Label>
              <Input id="otp-name" placeholder="GitHub" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="otp-key">Setup key or otpauth:// link</Label>
              <Input id="otp-key" required autoComplete="off" spellCheck={false} className="font-mono" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} />
            </div>
            <Button type="submit" disabled={add.busy}>Add account</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

export default function TwoFactorManager() {
  return (
    <div className="space-y-6">
      <ToolHeader title="Two-Factor Manager" privacy="Setup keys are encrypted on this device with your passphrase. The server stores only the encrypted copy.">
        An authenticator for your sign-in codes, synced to your account.
      </ToolHeader>
      <VaultGate name="vault-otp" noun="authenticator">{(vault) => <Accounts {...vault} />}</VaultGate>
    </div>
  )
}
