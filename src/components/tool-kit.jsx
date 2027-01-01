import { useState } from "react"
import { AlertTriangle, Check, CheckCircle2, Copy, Info, Lock, XCircle } from "lucide-react"
import { copyText } from "../lib/format"
import { cn } from "../lib/utils"
import { Badge } from "./ui/badge"
import { Button } from "./ui/button"

/** Page heading. `privacy` says plainly where the user's input goes. */
export function ToolHeader({ title, children, privacy, action }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-1.5">
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">{title}</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">{children}</p>
        {privacy && (
          <p className="flex max-w-2xl items-start gap-1.5 text-xs text-muted-foreground">
            <Lock className="mt-0.5 h-3 w-3 shrink-0 text-success" aria-hidden="true" />
            {privacy}
          </p>
        )}
      </div>
      {action}
    </div>
  )
}

const TONES = {
  pass: [CheckCircle2, "text-success"], fail: [XCircle, "text-destructive"], warn: [AlertTriangle, "text-warning"], info: [Info, "text-info"],
  critical: [XCircle, "text-destructive"], high: [XCircle, "text-destructive"], medium: [AlertTriangle, "text-warning"], low: [Info, "text-info"], clean: [CheckCircle2, "text-success"],
}
const BADGES = { critical: "destructive", high: "destructive", medium: "warning", low: "info", info: "outline", pass: "success", fail: "destructive", warn: "warning", clean: "success", unrated: "outline" }

export const SeverityBadge = ({ level, children, className }) => (
  <Badge variant={BADGES[level] || "outline"} className={cn("capitalize", className)}>{children || level}</Badge>
)

export function Finding({ tone, title, children, action }) {
  const [Icon, color] = TONES[tone] || TONES.info
  return (
    <li className="flex items-start gap-3 py-3">
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", color)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-foreground break-words">{title}</div>
        {children && <div className="text-sm text-muted-foreground break-words">{children}</div>}
      </div>
      {action}
    </li>
  )
}
export const Findings = ({ children }) => <ul className="divide-y divide-border">{children}</ul>

export function ErrorNote({ children, className }) {
  if (!children) return null
  return <p role="alert" className={cn("rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground", className)}>{children}</p>
}
export function Notice({ children, tone = "success", className }) {
  if (!children) return null
  const color = { success: "border-success/40 bg-success/10", warning: "border-warning/40 bg-warning/10", info: "border-info/40 bg-info/10" }[tone]
  return <div role="status" className={cn("rounded-md border px-3 py-2 text-sm text-foreground", color, className)}>{children}</div>
}
export const Empty = ({ children }) => <div className="px-(--card-pad) py-10 text-center text-sm text-muted-foreground">{children}</div>

export function Stat({ label, value, meta, tone = "text-foreground" }) {
  return (
    <div className="rounded-md border border-border bg-card p-4">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className={cn("mt-1 font-display text-2xl font-bold tabular-nums", tone)}>{value}</div>
      {meta && <div className="mt-0.5 text-xs text-muted-foreground">{meta}</div>}
    </div>
  )
}
export const scoreTone = (score) => (score >= 80 ? "text-success" : score >= 50 ? "text-warning" : "text-destructive")

export function CopyButton({ text, label = "Copy", ...props }) {
  const [state, setState] = useState(label)
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="gap-1.5"
      onClick={async () => {
        setState((await copyText(text)) ? "Copied" : "Copy failed")
        setTimeout(() => setState(label), 1500)
      }}
      {...props}
    >
      {state === "Copied" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {state}
    </Button>
  )
}

export const Select = ({ className, ...props }) => (
  <select className={cn("h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50", className)} {...props} />
)

export const CodeBlock = ({ children }) => (
  <pre className="max-h-96 overflow-auto rounded-md border border-border bg-muted p-3 font-mono text-xs leading-relaxed text-foreground">{children}</pre>
)

/** Wraps an async action with busy and error state. */
export function useAction(fn) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const run = async (...args) => {
    setBusy(true)
    setError("")
    try {
      return await fn(...args)
    } catch (err) {
      setError(err.message)
      return undefined
    } finally {
      setBusy(false)
    }
  }
  return { run, busy, error, setError }
}
