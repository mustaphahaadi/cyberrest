import { useState } from "react"
import { Link } from "react-router-dom"
import { Empty, ErrorNote, Finding, Findings, Notice, ToolHeader, useAction } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api, recordRun, useApi } from "@/lib/api"
import { breachesForDomain, countPasswordLeaks } from "@/lib/security/breaches"
import { cleanDomain } from "@/lib/security/dns"

export function BreachList({ breaches }) {
  return (
    <Findings>
      {breaches.map((b) => (
        <Finding key={b.Name} tone={b.DataClasses.includes("Passwords") ? "high" : "medium"} title={`${b.Title} · ${b.BreachDate}`}>
          {b.PwnCount.toLocaleString()} accounts. Exposed: {b.DataClasses.join(", ").toLowerCase()}.
        </Finding>
      ))}
    </Findings>
  )
}

function PasswordCheck() {
  const [password, setPassword] = useState("")
  const [count, setCount] = useState(null)
  const check = useAction(async (e) => {
    e.preventDefault()
    setCount(null)
    const found = await countPasswordLeaks(password)
    setCount(found)
    recordRun("data-breach-scanner", found ? "A checked password appears in known breaches" : "A checked password was not found in breaches", { severity: found ? "high" : "info" })
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Has this password leaked?</CardTitle>
        <CardDescription>Only the first 5 characters of a hash are sent, so your password stays on this device.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={check.run} className="flex flex-col gap-2 sm:flex-row">
          <Input type="password" aria-label="Password" autoComplete="off" required value={password} onChange={(e) => { setPassword(e.target.value); setCount(null) }} />
          <Button type="submit" disabled={check.busy}>{check.busy ? "Checking..." : "Check password"}</Button>
        </form>
        <ErrorNote>{check.error}</ErrorNote>
        {count > 0 && (
          <ErrorNote>
            This password appears {count.toLocaleString()} {count === 1 ? "time" : "times"} in known breaches. Stop using it everywhere and{" "}
            <Link className="text-primary underline" to="/dashboard/tools/password-generator">generate a new one</Link>.
          </ErrorNote>
        )}
        {count === 0 && <Notice>Not found in any known breach. That does not make a short or guessable password safe.</Notice>}
      </CardContent>
    </Card>
  )
}

function DomainCheck() {
  const [value, setValue] = useState("")
  const [result, setResult] = useState(null)
  const check = useAction(async (e) => {
    e.preventDefault()
    setResult(null)
    const domain = cleanDomain(value)
    if (!domain) throw new Error("Enter a domain such as example.com")
    const breaches = await breachesForDomain(domain)
    setResult({ domain, breaches })
    recordRun("data-breach-scanner", `${domain}: ${breaches.length} known breaches`, { severity: breaches.length ? "medium" : "info" })
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Has this service been breached?</CardTitle>
        <CardDescription>Look up a website you have an account with.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={check.run} className="flex flex-col gap-2 sm:flex-row">
          <Input aria-label="Domain" placeholder="adobe.com" required value={value} onChange={(e) => setValue(e.target.value)} />
          <Button type="submit" disabled={check.busy}>{check.busy ? "Checking..." : "Check service"}</Button>
        </form>
        <ErrorNote>{check.error}</ErrorNote>
        {result && (result.breaches.length ? <BreachList breaches={result.breaches} /> : <Notice>No public breaches are recorded for {result.domain}.</Notice>)}
      </CardContent>
    </Card>
  )
}

function EmailCheck() {
  const { data: config } = useApi("/config")
  const [email, setEmail] = useState("")
  const [breaches, setBreaches] = useState(null)
  const check = useAction(async (e) => {
    e.preventDefault()
    setBreaches(null)
    const found = await api(`/breach/email?email=${encodeURIComponent(email)}`)
    setBreaches(found)
    recordRun("data-breach-scanner", `An email address was found in ${found.length} breaches`, { severity: found.length ? "high" : "info" })
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Which breaches include this email?</CardTitle>
        <CardDescription>The address is sent to Have I Been Pwned.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {config && !config.emailBreach ? (
          <Notice tone="info">
            This lookup needs a paid API key on the server (<code>HIBP_API_KEY</code>). Until then you can check an address free at{" "}
            <a className="text-primary underline" href="https://haveibeenpwned.com" target="_blank" rel="noopener noreferrer">haveibeenpwned.com</a>.
          </Notice>
        ) : (
          <form onSubmit={check.run} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label htmlFor="breach-email">Email address</Label>
              <Input id="breach-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <Button type="submit" disabled={check.busy}>{check.busy ? "Checking..." : "Check email"}</Button>
          </form>
        )}
        <ErrorNote>{check.error}</ErrorNote>
        {breaches && (breaches.length ? <BreachList breaches={breaches} /> : <Empty>No breaches found for that address.</Empty>)}
      </CardContent>
    </Card>
  )
}

export default function DataBreachScanner() {
  return (
    <div className="space-y-6">
      <ToolHeader title="Data Breach Scanner">Check passwords, services and email addresses against Have I Been Pwned.</ToolHeader>
      <Tabs defaultValue="password">
        <TabsList className="w-fit max-w-full">
          <TabsTrigger value="password">Password</TabsTrigger>
          <TabsTrigger value="domain">Service</TabsTrigger>
          <TabsTrigger value="email">Email</TabsTrigger>
        </TabsList>
        <TabsContent value="password"><PasswordCheck /></TabsContent>
        <TabsContent value="domain"><DomainCheck /></TabsContent>
        <TabsContent value="email"><EmailCheck /></TabsContent>
      </Tabs>
    </div>
  )
}
