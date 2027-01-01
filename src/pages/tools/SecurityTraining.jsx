import { useState } from "react"
import { ArrowLeft, Award, CheckCircle2 } from "lucide-react"
import { ErrorNote, Notice, Stat, ToolHeader } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuth } from "@/contexts/AuthContext"
import { COURSES } from "@/data/courses"
import { recordRun, usePref } from "@/lib/api"
import { downloadFile, formatDate } from "@/lib/format"

const escapeXml = (s) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`)
const certificate = (name, course, ts) => `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 900 600" font-family="Georgia, serif" text-anchor="middle"><rect width="900" height="600" fill="#fffdf7"/><rect x="24" y="24" width="852" height="552" fill="none" stroke="#b7860b" stroke-width="3"/><text x="450" y="140" font-size="22" fill="#555">CyberRest Security Training</text><text x="450" y="220" font-size="40" fill="#111">Certificate of Completion</text><text x="450" y="320" font-size="34" fill="#111">${escapeXml(name)}</text><text x="450" y="375" font-size="20" fill="#555">completed</text><text x="450" y="425" font-size="28" fill="#111">${escapeXml(course)}</text><text x="450" y="510" font-size="18" fill="#555">${escapeXml(formatDate(ts))}</text></svg>`

function Course({ course, onBack, onPass }) {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState({})
  const [graded, setGraded] = useState(false)
  const right = course.quiz.filter((q, i) => answers[i] === q.answer).length
  const quiz = step === course.lessons.length
  return (
    <Card>
      <CardHeader>
        <button type="button" onClick={onBack} className="mb-2 flex items-center gap-1 self-start text-sm text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> All courses</button>
        <CardTitle className="text-lg">{quiz ? "Quiz" : course.lessons[step][0]}</CardTitle>
        <CardDescription>{course.title} · step {step + 1} of {course.lessons.length + 1}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {quiz ? course.quiz.map((q, i) => (
          <fieldset key={q.q} disabled={graded} className="space-y-2">
            <legend className="text-sm font-medium">{q.q}</legend>
            {q.options.map((option, n) => (
              <label key={option} className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm ${graded && n === q.answer ? "border-success/60 bg-success/10" : graded && answers[i] === n ? "border-destructive/60 bg-destructive/10" : "border-border"}`}>
                <input type="radio" name={`q${i}`} className="accent-primary" checked={answers[i] === n} onChange={() => setAnswers({ ...answers, [i]: n })} />{option}
              </label>
            ))}
          </fieldset>
        )) : <p className="max-w-prose leading-relaxed">{course.lessons[step][1]}</p>}
        {graded && <Notice tone={right === course.quiz.length ? "success" : "warning"}>{right === course.quiz.length ? "All correct. Course complete." : `${right} of ${course.quiz.length} correct. You need them all to pass.`}</Notice>}
        <div className="flex gap-2">
          {step > 0 && !graded && <Button variant="outline" onClick={() => setStep(step - 1)}>Back</Button>}
          {!quiz && <Button onClick={() => setStep(step + 1)}>{step + 1 === course.lessons.length ? "Take the quiz" : "Next"}</Button>}
          {quiz && !graded && <Button disabled={Object.keys(answers).length < course.quiz.length} onClick={() => { setGraded(true); if (right === course.quiz.length) onPass() }}>Check answers</Button>}
          {graded && (right === course.quiz.length ? <Button onClick={onBack}>Done</Button> : <Button onClick={() => { setAnswers({}); setGraded(false); setStep(0) }}>Review and retry</Button>)}
        </div>
      </CardContent>
    </Card>
  )
}

export default function SecurityTraining() {
  const { user } = useAuth()
  const [done, save, error] = usePref("training", {})
  const [open, setOpen] = useState(null)
  if (!done) return <ErrorNote>{error}</ErrorNote>
  const course = COURSES.find((c) => c.id === open)
  return (
    <div className="space-y-6">
      <ToolHeader title="Security Training">Short lessons, each with a three-question quiz and a certificate.</ToolHeader>
      <ErrorNote>{error}</ErrorNote>
      {course ? (
        <Course key={course.id} course={course} onBack={() => setOpen(null)} onPass={() => {
          save({ ...done, [course.id]: done[course.id] || Date.now() })
          recordRun("security-training", `Completed "${course.title}"`)
        }} />
      ) : (
        <>
          <Stat label="Completed" value={`${Object.keys(done).length} of ${COURSES.length}`} />
          <div className="grid gap-4 md:grid-cols-2">
            {COURSES.map((c) => (
              <Card key={c.id}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">{c.title}{done[c.id] && <CheckCircle2 className="h-4 w-4 text-success" aria-label="Completed" />}</CardTitle>
                  <CardDescription>{c.minutes} min{done[c.id] ? ` · completed ${formatDate(done[c.id])}` : ""}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Button size="sm" variant={done[c.id] ? "outline" : "default"} onClick={() => setOpen(c.id)}>{done[c.id] ? "Take again" : "Start"}</Button>
                  {done[c.id] && <Button size="sm" variant="outline" className="gap-1.5" onClick={() => downloadFile(`certificate-${c.id}.svg`, certificate(user.name, c.title, done[c.id]), "image/svg+xml")}><Award className="h-3.5 w-3.5" /> Certificate</Button>}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
