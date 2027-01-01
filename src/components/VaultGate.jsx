import { useEffect, useState } from "react"
import { LockKeyhole } from "lucide-react"
import { usePref } from "../lib/api"
import { createVault, openVault, sealVault } from "../lib/security/vault"
import { ErrorNote, useAction } from "./tool-kit"
import { Button } from "./ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"
import { Input } from "./ui/input"
import { Label } from "./ui/label"

const LOCK_AFTER = 5 * 60000

/**
 * Asks for a passphrase, then renders children({ items, setItems, lock }).
 * The account only ever stores ciphertext, so a forgotten passphrase cannot be recovered.
 */
export default function VaultGate({ name, noun, children }) {
  const [sealed, saveSealed, loadError] = usePref(name, false)
  const [session, setSession] = useState(null)
  const [form, setForm] = useState({ pass: "", confirm: "" })
  const isNew = sealed === false

  const unlock = useAction(async (e) => {
    e.preventDefault()
    if (isNew) {
      if (form.pass.length < 10) throw new Error("Use at least 10 characters")
      if (form.pass !== form.confirm) throw new Error("Passphrases do not match")
      const { key, sealed: next } = await createVault(form.pass, [])
      saveSealed(next)
      setSession({ key, header: next, items: [] })
    } else {
      const { key, data } = await openVault(form.pass, sealed)
      setSession({ key, header: sealed, items: data })
    }
    setForm({ pass: "", confirm: "" })
  })

  const open = Boolean(session)
  useEffect(() => {
    if (!open) return
    let timer
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(() => setSession(null), LOCK_AFTER)
    }
    reset()
    const events = ["pointerdown", "keydown"]
    events.forEach((name) => window.addEventListener(name, reset))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => window.removeEventListener(name, reset))
    }
  }, [open])

  if (session) {
    const setItems = async (items) => {
      setSession((prev) => ({ ...prev, items }))
      saveSealed(await sealVault(session.key, session.header, items))
    }
    return (
      <>
        <ErrorNote>{loadError}</ErrorNote>
        {children({ items: session.items, setItems, lock: () => setSession(null) })}
      </>
    )
  }
  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg"><LockKeyhole className="h-4 w-4 text-primary" />{isNew ? `Create your ${noun} vault` : `Unlock your ${noun}`}</CardTitle>
        <CardDescription>
          {isNew ? "Choose a passphrase. It never leaves this device, so nobody can reset it for you." : "Enter your vault passphrase. It locks again after 5 minutes without activity."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={unlock.run} className="space-y-4">
          <ErrorNote>{unlock.error || loadError}</ErrorNote>
          <div className="space-y-2">
            <Label htmlFor="vault-pass">Passphrase</Label>
            <Input id="vault-pass" type="password" autoComplete="off" required value={form.pass} onChange={(e) => setForm({ ...form, pass: e.target.value })} />
          </div>
          {isNew && (
            <div className="space-y-2">
              <Label htmlFor="vault-confirm">Repeat passphrase</Label>
              <Input id="vault-confirm" type="password" autoComplete="off" required value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
            </div>
          )}
          <Button type="submit" disabled={unlock.busy || sealed === null}>{unlock.busy ? "Working..." : isNew ? "Create vault" : "Unlock"}</Button>
        </form>
      </CardContent>
    </Card>
  )
}
