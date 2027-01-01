import { Link } from "react-router-dom"
import { Download } from "lucide-react"
import { ErrorNote, Finding, Findings, Notice, Stat, ToolHeader, scoreTone } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useState } from "react"
import { AUDIT, scoreAudit } from "@/data/assessments"
import { recordRun, usePref } from "@/lib/api"
import { downloadFile } from "@/lib/format"
import { cn } from "@/lib/utils"

const OPTIONS = [["yes", "Yes"], ["partly", "Partly"], ["no", "No"], ["na", "N/A"]]
const ALL = AUDIT.flatMap((g) => g.items)

export function AnswerButtons({ label, value, onChange, options = OPTIONS }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 overflow-hidden rounded-md border border-border">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={cn("px-3 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", value === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}>{l}</button>
      ))}
    </div>
  )
}

export default function SecurityAudit() {
  const [answers, save, error] = usePref("audit", {})
  const [recorded, setRecorded] = useState(false)
  if (!answers) return <ErrorNote>{error}</ErrorNote>
  const done = ALL.filter((i) => answers[i.id]).length
  const score = scoreAudit(answers)
  const todo = ALL.filter((i) => ["no", "partly"].includes(answers[i.id])).sort((a, b) => b.weight - a.weight)
  const report = () => [
    "CyberRest security audit", `Date: ${new Date().toLocaleDateString()}`, `Score: ${score ?? "-"}/100 (${done} of ${ALL.length} answered)`, "",
    "To do, most important first:", ...todo.map((i, n) => `${n + 1}. ${i.q}\n   ${i.fix}`), "",
    ...AUDIT.flatMap((g) => [g.name, ...g.items.map((i) => `  [${answers[i.id] || "not answered"}] ${i.q}`), ""]),
  ].join("\n")
  return (
    <div className="space-y-6">
      <ToolHeader title="Security Audit">Answer honestly and get a prioritised to-do list. Your answers are saved to your account.</ToolHeader>
      <ErrorNote>{error}</ErrorNote>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Score" value={score === null ? "—" : `${score}/100`} tone={score === null ? undefined : scoreTone(score)} />
        <Stat label="Answered" value={`${done} of ${ALL.length}`} />
        <Stat label="To do" value={todo.length} />
      </div>
      {AUDIT.map((group) => (
        <Card key={group.name}>
          <CardHeader><CardTitle className="text-lg">{group.name}</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {group.items.map((item) => (
                <li key={item.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-sm">{item.q}</span>
                  <AnswerButtons label={item.q} value={answers[item.id]} onChange={(v) => { setRecorded(false); save({ ...answers, [item.id]: v }) }} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your to-do list</CardTitle>
          <CardDescription>{done < ALL.length ? `${ALL.length - done} questions left` : "Most important first"}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {todo.length > 0 && (
            <Findings>
              {todo.map((i) => (
                <Finding key={i.id} tone={i.weight === 3 ? "high" : i.weight === 2 ? "medium" : "low"} title={i.q} action={i.path && <Button size="sm" variant="outline" asChild><Link to={i.path}>Open tool</Link></Button>}>{i.fix}</Finding>
              ))}
            </Findings>
          )}
          {done === ALL.length && todo.length === 0 && <Notice>Nothing to do. Repeat the audit in a few months.</Notice>}
          <div className="flex flex-wrap gap-2">
            <Button disabled={done < ALL.length || recorded} onClick={() => { setRecorded(true); recordRun("security-audit", `Completed the audit: ${score}/100, ${todo.length} items to do`, { score, severity: score < 50 ? "high" : score < 80 ? "medium" : "info" }) }}>{recorded ? "Saved to history" : "Finish and save score"}</Button>
            <Button variant="outline" className="gap-1.5" disabled={!done} onClick={() => downloadFile("security-audit.txt", report())}><Download className="h-4 w-4" /> Download report</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
