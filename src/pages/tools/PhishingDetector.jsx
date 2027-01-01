import { useState } from "react"
import { ErrorNote, Finding, Findings, Notice, SeverityBadge, ToolHeader } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { recordRun } from "@/lib/api"
import { analyzeMessage, analyzeUrl } from "@/lib/security/phishing"

const HEADLINE = { high: "Very likely phishing", medium: "Be careful with this", low: "No strong warning signs" }

function Result({ result }) {
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-lg">{HEADLINE[result.level]}</CardTitle>
        <SeverityBadge level={result.level}>{result.level} risk · {result.score}/100</SeverityBadge>
      </CardHeader>
      <CardContent className="space-y-3">
        {result.host && <p className="text-sm">This link goes to <strong className="break-all font-mono">{result.host}</strong>.</p>}
        <Findings>
          {result.findings.map((f) => <Finding key={f.title} tone={f.weight >= 30 ? "high" : f.weight >= 15 ? "medium" : "info"} title={f.title}>{f.detail}</Finding>)}
        </Findings>
        {result.level === "low" && <Notice tone="info">This checks for known tricks. It cannot prove something is safe, so if you did not expect it, contact the sender another way.</Notice>}
      </CardContent>
    </Card>
  )
}

export default function PhishingDetector() {
  const [url, setUrl] = useState("")
  const [mail, setMail] = useState({ sender: "", body: "" })
  const [result, setResult] = useState(null)
  const [error, setError] = useState("")
  const finish = (kind, next) => {
    setError(next ? "" : "That does not look like a web address")
    setResult(next)
    if (next) recordRun("phishing-detector", `Checked a ${kind}: ${next.level} risk`, { severity: next.level === "high" ? "high" : next.level === "medium" ? "medium" : "info" })
  }
  return (
    <div className="space-y-6">
      <ToolHeader title="Phishing Detector" privacy="Everything is checked on this device. Links are never opened.">Paste a suspicious link or message to see what gives it away.</ToolHeader>
      <Tabs defaultValue="url" onValueChange={() => { setResult(null); setError("") }}>
        <TabsList className="w-fit"><TabsTrigger value="url">Link</TabsTrigger><TabsTrigger value="message">Email or text</TabsTrigger></TabsList>
        <TabsContent value="url">
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); finish("link", analyzeUrl(url)) }}>
            <Input aria-label="Link" required spellCheck={false} placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
            <Button type="submit">Check link</Button>
          </form>
        </TabsContent>
        <TabsContent value="message">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); finish("message", analyzeMessage(mail.body, mail.sender)) }}>
            <div className="space-y-2">
              <Label htmlFor="sender">Sender (optional)</Label>
              <Input id="sender" placeholder="Support <help@example.com>" value={mail.sender} onChange={(e) => setMail({ ...mail, sender: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="message">Message</Label>
              <Textarea id="message" required rows={8} maxLength={50000} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} />
            </div>
            <Button type="submit">Check message</Button>
          </form>
        </TabsContent>
      </Tabs>
      <ErrorNote>{error}</ErrorNote>
      {result && <Result result={result} />}
    </div>
  )
}
