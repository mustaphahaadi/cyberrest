import { useState } from "react"
import { Finding, Findings, Notice, Stat, ToolHeader, scoreTone, useAction, ErrorNote } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { recordRun } from "@/lib/api"
import { describeAgent } from "@/lib/format"

async function inspect() {
  const checks = []
  const add = (tone, title, detail) => checks.push({ tone, title, detail })
  const local = ["localhost", "127.0.0.1"].includes(location.hostname)
  add(location.protocol === "https:" ? "pass" : local ? "info" : "fail", "Connection to CyberRest", location.protocol === "https:" ? "Encrypted with HTTPS." : local ? "Running on this computer, so HTTPS is not needed." : "Not encrypted. Ask the operator to turn on HTTPS.")

  const passkeys = window.PublicKeyCredential
  const biometric = passkeys ? await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false) : false
  add(biometric ? "pass" : "warn", "Screen lock and passkeys", biometric ? "This device has a PIN, fingerprint or face unlock that websites can use." : "No usable device unlock was found. Set a PIN or biometrics so you can use passkeys.")

  add(navigator.globalPrivacyControl ? "pass" : "info", "Global Privacy Control", navigator.globalPrivacyControl ? "Your browser asks sites not to sell your data." : "Not on. Firefox, Brave and some extensions offer it.")
  add(navigator.webdriver ? "warn" : "pass", "Browser automation", navigator.webdriver ? "This browser is being controlled by software." : "The browser is not under remote control.")

  for (const [name, title] of [["geolocation", "Location"], ["camera", "Camera"], ["microphone", "Microphone"], ["notifications", "Notifications"]]) {
    const state = await navigator.permissions?.query({ name }).then((p) => p.state, () => null)
    if (state) add(state === "granted" ? "warn" : "pass", `${title} access`, state === "granted" ? "This site is allowed to use it, but does not need it. Remove it in the site settings." : state === "denied" ? "Blocked for this site." : "Sites must ask first.")
  }

  const major = Number(navigator.userAgentData?.brands?.find((b) => /Chromium/.test(b.brand))?.version)
  add("info", "Browser", `${describeAgent(navigator.userAgent)}${major ? `, engine version ${major}` : ""}. Open the browser's About page to confirm it is current.`)
  const graded = checks.filter((c) => c.tone !== "info")
  return { checks, score: Math.round((graded.filter((c) => c.tone === "pass").length / graded.length) * 100) }
}

export default function DeviceSecurityScanner() {
  const [result, setResult] = useState(null)
  const scan = useAction(async () => {
    const next = await inspect()
    setResult(next)
    recordRun("device-security-scanner", `Browser and device check: ${next.score}/100`, { severity: next.score < 60 ? "medium" : "info" })
  })
  return (
    <div className="space-y-6">
      <ToolHeader title="Device Security Scanner" privacy="Checks run in this browser." action={<Button onClick={scan.run} disabled={scan.busy}>{scan.busy ? "Checking..." : result ? "Check again" : "Check this device"}</Button>}>
        See how this browser and device are set up.
      </ToolHeader>
      <ErrorNote>{scan.error}</ErrorNote>
      {result && (
        <>
          <Stat label="Checks passed" value={`${result.score}%`} tone={scoreTone(result.score)} />
          <Card>
            <CardHeader><CardTitle className="text-lg">Results</CardTitle></CardHeader>
            <CardContent><Findings>{result.checks.map((c) => <Finding key={c.title} tone={c.tone} title={c.title}>{c.detail}</Finding>)}</Findings></CardContent>
          </Card>
        </>
      )}
      <Card>
        <CardHeader><CardTitle className="text-lg">Check these yourself</CardTitle><CardDescription>For safety, browsers do not let a website see these settings.</CardDescription></CardHeader>
        <CardContent>
          <Findings>
            <Finding tone="info" title="Disk encryption">Windows: Settings, Privacy &amp; security, Device encryption. Mac: System Settings, Privacy &amp; Security, FileVault. Linux: chosen when installing.</Finding>
            <Finding tone="info" title="System updates">Windows: Settings, Windows Update. Mac: System Settings, General, Software Update. Linux: your package manager.</Finding>
            <Finding tone="info" title="Firewall">Windows: Windows Security, Firewall. Mac: System Settings, Network, Firewall. Linux: run ufw status.</Finding>
          </Findings>
          <Notice tone="info" className="mt-3">The security audit covers these and turns them into a to-do list.</Notice>
        </CardContent>
      </Card>
    </div>
  )
}
