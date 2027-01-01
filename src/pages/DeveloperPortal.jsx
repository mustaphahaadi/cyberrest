import { Link } from "react-router-dom"
import { FileText, Key, Webhook } from "lucide-react"
import Footer from "../components/Footer"
import Navbar from "../components/Navbar"
import { CodeBlock, CopyButton } from "../components/tool-kit"
import { Button } from "../components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs"

const examples = (base) => ({
  curl: `curl "${base}/events" \\
  -H "Authorization: Bearer $CYBERREST_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"tool":"nightly-backup","severity":"high","summary":"Backup failed on db-2"}'`,
  JavaScript: `const res = await fetch("${base}/events", {
  method: "POST",
  headers: {
    authorization: "Bearer " + process.env.CYBERREST_KEY,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    tool: "nightly-backup",
    severity: "high",
    summary: "Backup failed on db-2",
  }),
})
if (!res.ok) throw new Error((await res.json()).error)`,
  Python: `import os, requests

res = requests.post(
    "${base}/events",
    headers={"Authorization": f"Bearer {os.environ['CYBERREST_KEY']}"},
    json={"tool": "nightly-backup", "severity": "high", "summary": "Backup failed on db-2"},
    timeout=10,
)
res.raise_for_status()`,
})

const CARDS = [
  { icon: Key, title: "API keys", text: "Create a key for each script so you can revoke one without breaking the others.", to: "/dashboard/settings?tab=api-keys", action: "Manage keys" },
  { icon: FileText, title: "API reference", text: "Every endpoint, with its fields, limits and an OpenAPI file to download.", to: "/api-reference", action: "Read the reference" },
  { icon: Webhook, title: "Webhooks", text: "Get high and critical findings in Slack, Discord or your own signed endpoint.", to: "/dashboard/tools/api-integrations", action: "Connect a webhook" },
]

export default function DeveloperPortal() {
  const code = examples(`${window.location.origin}/api/v1`)
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="shell [--shell:64rem] space-y-12 py-16">
        <div className="space-y-3">
          <h1 className="font-display text-4xl font-bold">Developers</h1>
          <p className="max-w-2xl text-muted-foreground">Send findings from your own scripts and systems into CyberRest, and send CyberRest alerts out to the tools you use.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {CARDS.map((c) => (
            <Card key={c.title} className="flex flex-col">
              <CardHeader className="flex-1"><c.icon className="mb-2 h-6 w-6 text-primary" /><CardTitle className="text-lg">{c.title}</CardTitle><CardDescription>{c.text}</CardDescription></CardHeader>
              <CardContent><Button asChild variant="outline" size="sm"><Link to={c.to}>{c.action}</Link></Button></CardContent>
            </Card>
          ))}
        </div>
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">Report a failed backup</h2>
          <Tabs defaultValue="curl">
            <TabsList className="w-fit">{Object.keys(code).map((k) => <TabsTrigger key={k} value={k}>{k}</TabsTrigger>)}</TabsList>
            {Object.entries(code).map(([k, text]) => <TabsContent key={k} value={k} className="space-y-2"><CodeBlock>{text}</CodeBlock><CopyButton text={text} /></TabsContent>)}
          </Tabs>
        </section>
      </main>
      <Footer />
    </div>
  )
}
