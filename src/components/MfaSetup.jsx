import { useState } from "react"
import { useAuth } from "../contexts/AuthContext"
import { post } from "../lib/api"
import { downloadFile } from "../lib/format"
import { CodeBlock, CopyButton, ErrorNote, Notice, useAction } from "./tool-kit"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Label } from "./ui/label"

export default function MfaSetup() {
  const { user, refresh } = useAuth()
  const [setup, setSetup] = useState(null)
  const [codes, setCodes] = useState(null)
  const [value, setValue] = useState("")
  const start = useAction(async () => setSetup(await post("/me/mfa/setup")))
  const enable = useAction(async (e) => {
    e.preventDefault()
    setCodes((await post("/me/mfa/enable", { code: value })).recoveryCodes)
    setSetup(null)
    setValue("")
  })
  const disable = useAction(async (e) => {
    e.preventDefault()
    await post("/me/mfa/disable", { password: value })
    setValue("")
    await refresh()
  })

  if (codes) return (
    <div className="space-y-4">
      <Notice>Two-factor sign-in is on. Save these recovery codes now, because they are not shown again. Each one signs you in once if you lose your phone.</Notice>
      <CodeBlock>{codes.join("\n")}</CodeBlock>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={codes.join("\n")} />
        <Button size="sm" variant="outline" onClick={() => downloadFile("cyberrest-recovery-codes.txt", codes.join("\n"))}>Download</Button>
        <Button size="sm" onClick={() => { setCodes(null); refresh() }}>I have saved them</Button>
      </div>
    </div>
  )
  if (user.mfa) return (
    <form onSubmit={disable.run} className="space-y-3">
      <Notice>Two-factor sign-in is on.</Notice>
      <ErrorNote>{disable.error}</ErrorNote>
      <Label htmlFor="mfa-password">To turn it off, enter your password</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input id="mfa-password" type="password" autoComplete="current-password" required value={value} onChange={(e) => setValue(e.target.value)} />
        <Button type="submit" variant="outline" disabled={disable.busy}>Turn off</Button>
      </div>
    </form>
  )
  if (!setup) return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Ask for a code from an authenticator app when you sign in, so a stolen password is not enough.</p>
      <ErrorNote>{start.error}</ErrorNote>
      <Button onClick={start.run} disabled={start.busy}>Set up two-factor</Button>
    </div>
  )
  return (
    <form onSubmit={enable.run} className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>In your authenticator app, add an account and choose to enter a key.</li>
        <li>Enter the key below, or <a className="text-primary underline" href={setup.uri}>open it in an app on this device</a>.</li>
        <li>Type the 6-digit code the app shows.</li>
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <code data-testid="mfa-secret" className="break-all rounded-md border border-border bg-muted px-3 py-2 font-mono text-sm">{setup.secret.match(/.{1,4}/g).join(" ")}</code>
        <CopyButton text={setup.secret} label="Copy key" />
      </div>
      <ErrorNote>{enable.error}</ErrorNote>
      <div className="flex gap-2">
        <Input aria-label="6-digit code" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" className="max-w-40" required value={value} onChange={(e) => setValue(e.target.value)} />
        <Button type="submit" disabled={enable.busy}>Turn on</Button>
      </div>
    </form>
  )
}
