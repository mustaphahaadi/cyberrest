import { LogoMark } from "../components/Logo"
import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { ErrorNote, Notice, useAction } from "../components/tool-kit"
import { Button } from "../components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card"
import { Input } from "../components/ui/input"
import { Label } from "../components/ui/label"
import { post } from "../lib/api"

const DELIVERY = {
  email: "If that address has an account, a reset link is on its way. It works for 30 minutes.",
  console: "Email is not set up, so if that address has an account, its reset link was printed in the server's terminal.",
  unavailable: "This server cannot send email yet. Ask a workspace admin to create a reset link for you.",
}

function RequestLink() {
  const [email, setEmail] = useState("")
  const [delivery, setDelivery] = useState("")
  const { run, busy, error } = useAction(async (e) => {
    e.preventDefault()
    setDelivery((await post("/auth/forgot", { email })).delivery)
  })
  return (
    <form onSubmit={run} className="space-y-4">
      <ErrorNote>{error}</ErrorNote>
      <Notice tone={delivery === "unavailable" ? "warning" : "success"}>{DELIVERY[delivery]}</Notice>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" required placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <Button type="submit" disabled={busy} className="w-full rounded-full">{busy ? "Sending..." : "Send Reset Link"}</Button>
    </form>
  )
}

function ChoosePassword({ token }) {
  const [form, setForm] = useState({ password: "", confirm: "" })
  const [done, setDone] = useState(false)
  const { run, busy, error } = useAction(async (e) => {
    e.preventDefault()
    if (form.password !== form.confirm) throw new Error("Passwords do not match")
    await post("/auth/reset", { token, password: form.password })
    setDone(true)
  })
  if (done) return <Notice>Your password was changed and all other sessions were signed out. You can sign in now.</Notice>
  return (
    <form onSubmit={run} className="space-y-4">
      <ErrorNote>{error}</ErrorNote>
      {[["password", "New password"], ["confirm", "Confirm new password"]].map(([key, label]) => (
        <div key={key} className="space-y-2">
          <Label htmlFor={key}>{label}</Label>
          <Input id={key} type="password" autoComplete="new-password" minLength={8} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
        </div>
      ))}
      <Button type="submit" disabled={busy} className="w-full rounded-full">{busy ? "Saving..." : "Change Password"}</Button>
    </form>
  )
}

export default function ForgotPassword() {
  const [params] = useSearchParams()
  const token = params.get("token")
  return (
    <div className="obsidian-surface min-h-screen flex items-center justify-center p-5">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-4">
            <LogoMark />
            <span className="font-display text-2xl font-bold text-foreground">CyberRest</span>
          </Link>
          <h1 className="font-display text-2xl font-bold text-foreground">{token ? "Choose a new password" : "Reset your password"}</h1>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{token ? "New Password" : "Forgot Password"}</CardTitle>
            <CardDescription>{token ? "Use at least 8 characters" : "We'll send you a link to choose a new one"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {token ? <ChoosePassword token={token} /> : <RequestLink />}
            <Link to="/login" className="flex items-center justify-center gap-1.5 text-sm text-primary hover:underline">
              <ArrowLeft className="h-4 w-4" /> Back to Sign In
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
