import { useState } from "react"
import { Download } from "lucide-react"
import { BarChart, BarList } from "../../components/charts"
import { Empty, ErrorNote, Select, SeverityBadge, Stat, ToolHeader } from "../../components/tool-kit"
import { Button } from "../../components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card"
import { useAuth } from "../../contexts/AuthContext"
import { api, useApi } from "../../lib/api"
import { fillDays, toolTitle } from "../../lib/activity"
import { downloadFile, formatDateTime, toCsv } from "../../lib/format"

export default function Usage() {
  const { limits } = useAuth()
  const [days, setDays] = useState(7)
  const { data, error } = useApi(`/stats?days=${days}`)
  const { data: events } = useApi("/events?limit=25")
  const { data: keys } = useApi("/keys")
  const [exportError, setExportError] = useState("")
  const exportCsv = async () => {
    try {
      const all = await api("/events?limit=200")
      downloadFile("cyberrest-activity.csv", toCsv([["Time", "User", "Tool", "Severity", "Summary"], ...all.map((e) => [new Date(e.ts).toISOString(), e.user, toolTitle(e.tool), e.severity, e.summary])]), "text/csv")
      setExportError("")
    } catch (err) {
      setExportError(err.message)
    }
  }
  return (
    <div className="space-y-6">
      <ToolHeader title="Usage" action={
        <div className="flex gap-2">
          <Select aria-label="Period" className="h-9 w-36" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></Select>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={exportCsv}><Download className="h-3.5 w-3.5" /> Export latest 200</Button>
        </div>
      }>A record of every check that was run. {limits?.historyDays ? `Your plan shows the last ${limits.historyDays} days.` : ""}</ToolHeader>
      <ErrorNote>{error || exportError}</ErrorNote>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Checks run" value={data?.total ?? "—"} />
        <Stat label="Different tools" value={data?.byTool.length ?? "—"} />
        <Stat label="Your API keys" value={keys?.length ?? "—"} />
      </div>
      {data?.total > 0 && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7"><CardHeader><CardTitle className="text-lg">Checks over time</CardTitle></CardHeader><CardContent><BarChart label="Checks over time" data={fillDays(data.byDay, days)} /></CardContent></Card>
          <Card className="lg:col-span-5"><CardHeader><CardTitle className="text-lg">By tool</CardTitle></CardHeader><CardContent><BarList data={data.byTool.map((t) => ({ label: toolTitle(t.tool), value: t.n }))} /></CardContent></Card>
        </div>
      )}
      <Card>
        <CardHeader><CardTitle className="text-lg">Latest checks</CardTitle></CardHeader>
        {events?.length === 0 ? <Empty>Nothing yet.</Empty> : (
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-y border-border bg-muted/40 text-left text-xs text-muted-foreground"><tr>{["Time", "Tool", "Result", "Severity"].map((h) => <th key={h} className="px-(--card-pad) py-3 font-medium">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-border">
                {(events || []).map((e) => (
                  <tr key={e.id}><td className="whitespace-nowrap px-(--card-pad) py-3 text-xs text-muted-foreground">{formatDateTime(e.ts)}</td><td className="px-(--card-pad) py-3">{toolTitle(e.tool)}</td><td className="px-(--card-pad) py-3 text-muted-foreground">{e.summary}</td><td className="px-(--card-pad) py-3"><SeverityBadge level={e.severity} /></td></tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        )}
      </Card>
    </div>
  )
}
