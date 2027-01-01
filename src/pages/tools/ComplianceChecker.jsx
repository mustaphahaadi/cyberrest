import { useState } from "react"
import { Download } from "lucide-react"
import { ErrorNote, Notice, Select, Stat, ToolHeader, scoreTone } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { FRAMEWORKS } from "@/data/assessments"
import { recordRun, usePref } from "@/lib/api"
import { downloadFile, toCsv } from "@/lib/format"
import { AnswerButtons } from "./SecurityAudit"

const OPTIONS = [["met", "Met"], ["partial", "Partial"], ["gap", "Gap"], ["na", "N/A"]]

export default function ComplianceChecker() {
  const [state, save, error] = usePref("compliance", {})
  const [id, setId] = useState("gdpr")
  if (!state) return <ErrorNote>{error}</ErrorNote>
  const framework = FRAMEWORKS[id]
  const answers = state[id] || {}
  const rows = framework.controls.map(([ref, text], i) => ({ ref, text, status: "", note: "", ...answers[i], i }))
  const rated = rows.filter((r) => r.status && r.status !== "na")
  const score = rated.length ? Math.round((rated.reduce((n, r) => n + ({ met: 1, partial: 0.5 }[r.status] || 0), 0) / rated.length) * 100) : null
  const answered = rows.filter((r) => r.status).length
  const set = (i, next) => save({ ...state, [id]: { ...answers, [i]: { ...answers[i], ...next } } })
  return (
    <div className="space-y-6">
      <ToolHeader title="Compliance Checker" action={<Select aria-label="Framework" className="sm:w-56" value={id} onChange={(e) => setId(e.target.value)}>{Object.entries(FRAMEWORKS).map(([key, f]) => <option key={key} value={key}>{f.name}</option>)}</Select>}>
        Track how you meet each requirement and where the evidence is.
      </ToolHeader>
      <ErrorNote>{error}</ErrorNote>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Readiness" value={score === null ? "—" : `${score}%`} tone={score === null ? undefined : scoreTone(score)} />
        <Stat label="Assessed" value={`${answered} of ${rows.length}`} />
        <Stat label="Gaps" value={rows.filter((r) => r.status === "gap" || r.status === "partial").length} />
      </div>
      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div><CardTitle className="text-lg">{framework.name}</CardTitle><CardDescription>{framework.about}. Saved to your account.</CardDescription></div>
          <Button size="sm" variant="outline" className="gap-1.5" disabled={!answered} onClick={() => {
            downloadFile(`${id}-assessment.csv`, toCsv([["Reference", "Requirement", "Status", "Evidence"], ...rows.map((r) => [r.ref, r.text, r.status || "not assessed", r.note])]), "text/csv")
            recordRun("compliance-checker", `${framework.name}: ${score ?? 0}% ready, ${answered} of ${rows.length} assessed`)
          }}><Download className="h-3.5 w-3.5" /> Export CSV</Button>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={`${id}-${r.i}`} className="space-y-2 py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-sm"><span className="mr-2 font-mono text-xs text-primary">{r.ref}</span>{r.text}</div>
                  <AnswerButtons label={r.text} options={OPTIONS} value={r.status} onChange={(status) => set(r.i, { status })} />
                </div>
                {r.status && r.status !== "na" && <Input aria-label={`Evidence for ${r.text}`} className="h-9 text-xs" maxLength={300} placeholder="Evidence, or what is missing" defaultValue={r.note} onBlur={(e) => e.target.value !== r.note && set(r.i, { note: e.target.value })} />}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Notice tone="info">This is a summary to help you prepare. It is not legal advice or a certification.</Notice>
    </div>
  )
}
