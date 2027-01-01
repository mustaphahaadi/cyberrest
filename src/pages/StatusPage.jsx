import { RefreshCw } from "lucide-react"
import Footer from "../components/Footer"
import Navbar from "../components/Navbar"
import { ErrorNote, Notice } from "../components/tool-kit"
import { Badge } from "../components/ui/badge"
import { Button } from "../components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card"
import { useApi } from "../lib/api"
import { formatDateTime } from "../lib/format"

export default function StatusPage() {
  const { data, error, reload } = useApi("/health")
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="shell [--shell:48rem] space-y-6 py-16">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-bold">System Status</h1>
          <Button variant="outline" size="sm" className="gap-2" onClick={reload}><RefreshCw className="h-4 w-4" /> Check again</Button>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        {data && !error && (
          <>
            <Notice>The service is up. Checked {formatDateTime(data.time)}.</Notice>
            <Card>
              <CardHeader><CardTitle className="text-lg">Components</CardTitle><CardDescription>Measured live by the server. Past incidents are not recorded.</CardDescription></CardHeader>
              <CardContent>
                <ul className="divide-y divide-border">
                  {data.components.map((c) => <li key={c.name} className="flex items-center justify-between py-3 text-sm"><span>{c.name}</span><Badge variant={c.status === "operational" ? "success" : "outline"} className="capitalize">{c.status}</Badge></li>)}
                </ul>
              </CardContent>
            </Card>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
