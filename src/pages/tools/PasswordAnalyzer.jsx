import { useState } from "react"
import { Link } from "react-router-dom"
import { Eye, EyeOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { ErrorNote, Notice, ToolHeader, useAction } from "@/components/tool-kit"
import { recordRun } from "@/lib/api"
import { countPasswordLeaks } from "@/lib/security/breaches"
import { describeDuration, estimateStrength } from "@/lib/security/passwords"

const TONE = { Weak: "text-destructive", Moderate: "text-warning", Strong: "text-success" }

export default function PasswordAnalyzer() {
  const [password, setPassword] = useState("")
  const [visible, setVisible] = useState(false)
  const [result, setResult] = useState(null)
  const analyze = useAction(async (e) => {
    e.preventDefault()
    const strength = estimateStrength(password)
    // The strength result still stands when the leak service cannot be reached.
    const leaks = await countPasswordLeaks(password).catch(() => null)
    const final = leaks ? { ...strength, label: "Weak", score: Math.min(strength.score, 10), leaks } : { ...strength, leaks }
    setResult(final)
    recordRun("password-analyzer", leaks ? "An analyzed password appears in known breaches" : `Password rated ${final.label.toLowerCase()}`, { severity: leaks ? "high" : final.label === "Weak" ? "medium" : "info" })
  })
  return (
    <div className="space-y-6">
      <ToolHeader title="Password Analyzer" privacy="Your password never leaves this device. Only the first 5 characters of its hash are sent, to look for leaks.">See how hard a password is to guess, and whether it has leaked.</ToolHeader>
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={analyze.run} className="max-w-lg space-y-3">
            <Label htmlFor="password">Password</Label>
            <div className="flex gap-2">
              <Input id="password" type={visible ? "text" : "password"} autoComplete="off" required maxLength={256} value={password} onChange={(e) => { setPassword(e.target.value); setResult(null) }} />
              <Button type="button" variant="outline" size="icon" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>
              <Button type="submit" disabled={analyze.busy || !password}>Analyze</Button>
            </div>
            <ErrorNote>{analyze.error}</ErrorNote>
          </form>
        </CardContent>
      </Card>
      {result && (
        <Card>
          <CardContent className="space-y-5 pt-6">
            <div className="space-y-2">
              <div className={`font-display text-2xl font-bold ${TONE[result.label]}`}>{result.label}</div>
              <Progress value={result.score} className="h-2" aria-label="Strength" />
              {!result.leaks && <p className="text-sm text-muted-foreground">Estimated time to guess it with fast hardware: {describeDuration(result.seconds)}.</p>}
            </div>
            {result.leaks > 0 && <ErrorNote>This password appears {result.leaks.toLocaleString()} times in known breaches. Attackers try leaked passwords first, so change it everywhere you use it.</ErrorNote>}
            {result.leaks === 0 && <Notice>Not found in known breaches.</Notice>}
            {result.leaks === null && <Notice tone="warning">The leak check could not be reached, so this covers strength only.</Notice>}
            {result.advice.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm">{result.advice.map((a) => <li key={a}>{a}.</li>)}</ul>}
            {result.label !== "Strong" && <Button asChild variant="outline" size="sm"><Link to="/dashboard/tools/password-generator">Generate a strong password</Link></Button>}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
