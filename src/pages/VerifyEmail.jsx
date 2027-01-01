import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { LogoMark } from "../components/Logo"
import { ErrorNote, Notice, useAction } from "../components/tool-kit"
import { Button } from "../components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card"
import { useAuth } from "../contexts/AuthContext"
import { post } from "../lib/api"

// Waits for a click, because mail filters open links by themselves and would use the link up.
export default function VerifyEmail() {
  const { user, refresh } = useAuth()
  const [params] = useSearchParams()
  const [done, setDone] = useState(false)
  const confirm = useAction(async () => {
    await post("/auth/verify", { token: params.get("token") })
    setDone(true)
    await refresh()
  })
  return (
    <div className="obsidian-surface flex min-h-screen items-center justify-center p-5">
      <div className="w-full max-w-md space-y-8">
        <Link to="/" className="flex items-center justify-center gap-2"><LogoMark /><span className="font-display text-2xl font-bold">CyberRest</span></Link>
        <Card>
          <CardHeader><CardTitle as="h1">Confirm your email</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <ErrorNote>{confirm.error}</ErrorNote>
            {done ? (
              <><Notice>Your email address is confirmed.</Notice><Button asChild className="w-full"><Link to={user ? "/dashboard" : "/login"}>{user ? "Go to dashboard" : "Sign in"}</Link></Button></>
            ) : (
              <Button className="w-full" disabled={confirm.busy || !params.get("token")} onClick={() => confirm.run()}>Confirm my address</Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
