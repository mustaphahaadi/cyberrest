import { useState } from "react"
import { RefreshCw } from "lucide-react"
import { BarChart, BarList } from "../../components/charts"
import { Empty, ErrorNote, Select, Stat, ToolHeader, scoreTone } from "../../components/tool-kit"
import { Button } from "../../components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card"
import { useApi } from "../../lib/api"
import { fillDays, toolTitle } from "../../lib/activity"
import { formatDate } from "../../lib/format"

export default function Analytics() {
  const [days, setDays] = useState(30)
  const { data, error, reload } = useApi(`/stats?days=${days}`)
  const severities = ["critical", "high", "medium", "low", "info"].map((s) => ({ label: s, value: data?.bySeverity.find((x) => x.severity === s)?.n || 0 }))
  const latest = data?.auditScores.at(-1)?.score
  return (
    <div className="space-y-6">
      <ToolHeader title="Analytics" action={
        <div className="flex gap-2">
          <Select aria-label="Period" className="h-9 w-36" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></Select>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={reload}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
        </div>
      }>{data?.scope === "workspace" ? "What everyone in the workspace has checked and found." : "What you have checked and found."}</ToolHeader>
      <ErrorNote>{error}</ErrorNote>
      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Checks run" value={data.total} />
            <Stat label="High-risk findings" value={severities[0].value + severities[1].value} tone={severities[0].value + severities[1].value ? "text-destructive" : undefined} />
            <Stat label="Latest audit score" value={latest === undefined ? "—" : `${latest}/100`} tone={latest === undefined ? undefined : scoreTone(latest)} />
            {data.scope === "workspace" ? <Stat label="Active people" value={data.activeUsers} /> : <Stat label="Tools used" value={data.byTool.length} />}
          </div>
          {data.total === 0 ? <Card><Empty>No activity in this period. Run a tool and its result will appear here.</Empty></Card> : (
            <>
              <Card>
                <CardHeader><CardTitle className="text-lg">Checks over time</CardTitle><CardDescription>{days > 31 ? "Per week" : "Per day"}, UTC</CardDescription></CardHeader>
                <CardContent><BarChart label="Checks over time" data={fillDays(data.byDay, days)} /></CardContent>
              </Card>
              <div className="grid gap-4 lg:grid-cols-2">
                <Card><CardHeader><CardTitle className="text-lg">Results by severity</CardTitle></CardHeader><CardContent><BarList data={severities} /></CardContent></Card>
                <Card><CardHeader><CardTitle className="text-lg">Most used tools</CardTitle></CardHeader><CardContent><BarList data={data.byTool.slice(0, 6).map((t) => ({ label: toolTitle(t.tool), value: t.n }))} /></CardContent></Card>
              </div>
              {data.auditScores.length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-lg">Audit scores</CardTitle><CardDescription>Out of 100, each time an audit was finished</CardDescription></CardHeader>
                  <CardContent><BarChart label="Audit scores" max={100} data={data.auditScores.slice(-16).map((s) => ({ key: s.ts, label: formatDate(s.ts), value: s.score }))} /></CardContent>
                </Card>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
