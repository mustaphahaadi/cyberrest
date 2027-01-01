import { useState } from "react"
import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import { Badge } from "../components/ui/badge"
import { Button } from "../components/ui/button"
import { SECURITY_TOOLS } from "../data/tools"
import {
  Shield,
  ShieldCheck,
  Lock,
  Activity,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  FileCheck2,
  Terminal,
  RefreshCw,
  ChevronDown,
  Users,
  Cpu,
  AlertTriangle,
} from "lucide-react"

const CAPABILITIES = [
  {
    icon: ShieldCheck,
    title: "Unified Security Command",
    description:
      "Monitor posture scores, alerts, team permissions, and audit trails from one architectural workspace.",
    tag: "CORE",
  },
  {
    icon: Lock,
    title: "Real Browser Cryptography",
    description:
      "AES-256-GCM encryption, PBKDF2-SHA256 key derivation, and CSPRNG password generation run strictly locally.",
    tag: "CRYPTO",
  },
  {
    icon: FileCheck2,
    title: "File Integrity Verification",
    description:
      "Compute and verify SHA-256, SHA-384, SHA-512, and SHA-1 digests without uploading files to any server.",
    tag: "LOCAL",
  },
  {
    icon: Activity,
    title: "Admin & RBAC Governance",
    description:
      "Manage seats, security policies, API keys, usage quotas, and incident tickets across your organization.",
    tag: "ADMIN",
  },
]

const TELEMETRY_TILES = [
  { label: "Integrated Security Tools", value: String(SECURITY_TOOLS.length), icon: Shield },
  { label: "Symmetric Encryption", value: "AES-256", icon: Lock },
  { label: "Key Derivation Rounds", value: "600,000", icon: KeyRound },
  { label: "Supported Hash Modes", value: "4", icon: FileCheck2 },
  { label: "Role Tiers Supported", value: "3", icon: Users },
  { label: "Server Upload for Crypto", value: "0 bytes", icon: Cpu },
]

const HARDENING_STEPS = [
  { label: "MFA", done: true },
  { label: "Keys", done: true },
  { label: "Hashes", done: true },
  { label: "Audit", done: true },
  { label: "RBAC", done: true },
  { label: "Alerts", done: true },
]

const FAQS = [
  {
    q: "Does my data leave the browser when using the encryption or hashing tools?",
    a: "No. Encryption, decryption, password generation, and file hashing all execute locally using the browser's native Web Crypto API (`crypto.subtle` and `crypto.getRandomValues`).",
  },
  {
    q: "Can I manage team roles, policies, and support tickets inside CyberRest?",
    a: "Yes. The Admin Console, Team & Roles, Usage & Quotas, Settings, and Support Desk are built into the authenticated workspace. For production multi-tenant deployment, connect them to your backend API and database.",
  },
  {
    q: "How do I preview the dashboard and admin pages?",
    a: "Use the built-in demo account on the sign-in screen (`demo@example.com` / `password`) to explore the command center, all 20 security tools, and the full admin suite.",
  },
]

function generateQuickKey() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*"
  const buf = new Uint32Array(20)
  globalThis.crypto.getRandomValues(buf)
  return Array.from(buf, (n) => chars[n % chars.length]).join("")
}

function calcEntropy(value) {
  if (!value) return 0
  let pool = 0
  if (/[a-z]/.test(value)) pool += 26
  if (/[A-Z]/.test(value)) pool += 26
  if (/\d/.test(value)) pool += 10
  if (/[^A-Za-z0-9]/.test(value)) pool += 32
  return Math.round(value.length * Math.log2(Math.max(pool, 1)))
}

export default function HomePage() {
  const [sampleSecret, setSampleSecret] = useState("Cyb3rR3st!Vault#2026")
  const [openFaq, setOpenFaq] = useState(0)

  const entropy = calcEntropy(sampleSecret)
  const strengthLabel =
    entropy >= 96 ? "Very Strong" : entropy >= 64 ? "Strong" : entropy >= 40 ? "Moderate" : "Weak"
  const strengthColor =
    entropy >= 96
      ? "text-success"
      : entropy >= 64
      ? "text-primary"
      : entropy >= 40
      ? "text-warning"
      : "text-destructive"

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* Hero Section */}
      <section className="obsidian-surface relative border-b border-border pt-14 pb-20 md:pt-20 md:pb-24">
        <div className="shell">
          <div className="max-w-3xl mx-auto text-center">
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.06] text-foreground"
            >
              Defend every layer. <span className="text-primary whitespace-nowrap">Rest easy.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="mt-6 text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed"
            >
              CyberRest is a unified cybersecurity workspace combining 20 security utilities, real
              browser-side Web Crypto tools, and a clean admin console built for modern teams.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.14 }}
              className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3"
            >
              <Link
                to="/signup"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-card px-7 text-sm font-semibold text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
              >
                Open Demo Console
              </Link>
            </motion.div>
          </div>

          {/* Interactive Split-Pane Console Preview (Boot.dev-inspired) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2 }}
            className="mt-14 max-w-5xl mx-auto rounded-md border border-border bg-card overflow-hidden"
          >
            {/* Window Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-sidebar px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Terminal className="h-3.5 w-3.5 text-primary" />
                <span className="font-mono text-foreground">cyberrest/live-check</span>
              </div>

              {/* Connected-Node Stepper */}
              <div className="hidden sm:flex items-center gap-1.5" aria-label="Security posture stages">
                {HARDENING_STEPS.map((step, i) => (
                  <div key={step.label} className="flex items-center gap-1.5">
                    <span
                      title={step.label}
                      className={`h-2.5 w-2.5 rounded-full border ${
                        step.done
                          ? "border-primary bg-primary"
                          : i === 4
                          ? "border-primary bg-primary/25 ring-2 ring-primary/30"
                          : "border-muted-foreground/40 bg-transparent"
                      }`}
                    />
                    {i < HARDENING_STEPS.length - 1 && (
                      <span
                        className={`h-px w-4 ${step.done ? "bg-primary/70" : "bg-border"}`}
                      />
                    )}
                  </div>
                ))}
              </div>

              <Badge variant="default">LIVE LOCAL</Badge>
            </div>

            {/* 50/50 Split Body */}
            <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border">
              {/* Left Pane */}
              <div className="p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Try the live entropy inspector
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Type any passphrase or generate a cryptographically random key using{" "}
                  <code className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                    crypto.getRandomValues
                  </code>
                  . Nothing leaves your browser.
                </p>

                <div className="space-y-2">
                  <label htmlFor="hero-secret" className="text-xs font-medium text-muted-foreground">
                    Sample Secret
                  </label>
                  <input
                    id="hero-secret"
                    type="text"
                    value={sampleSecret}
                    onChange={(e) => setSampleSecret(e.target.value)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm text-foreground focus:border-primary/60 focus:outline-none focus:ring-1 focus:ring-primary/50"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Button
                    size="sm"
                    className="rounded-full px-5 gap-1.5"
                    onClick={() => setSampleSecret(generateQuickKey())}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Generate Key
                  </Button>
                  <Link
                    to="/dashboard/tools/password-generator"
                    className="inline-flex h-9 items-center rounded-full border border-border bg-secondary px-4 text-xs font-semibold text-secondary-foreground hover:bg-accent transition-colors"
                  >
                    Full Generator
                  </Link>
                </div>
              </div>

              {/* Right Pane */}
              <div className="bg-sidebar/60 p-6 font-mono text-xs space-y-3">
                <div className="flex items-center justify-between text-muted-foreground border-b border-border pb-2">
                  <span>$ cyberrest inspect --local</span>
                  <span className={strengthColor}>{strengthLabel.toUpperCase()}</span>
                </div>
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">length</span>
                    <span className="text-foreground tabular-nums">{sampleSecret.length} chars</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">estimated_entropy</span>
                    <span className={`font-semibold tabular-nums ${strengthColor}`}>
                      {entropy} bits
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">char_classes</span>
                    <span className="text-foreground tabular-nums">
                      {[
                        /[a-z]/.test(sampleSecret),
                        /[A-Z]/.test(sampleSecret),
                        /\d/.test(sampleSecret),
                        /[^A-Za-z0-9]/.test(sampleSecret),
                      ].filter(Boolean).length}
                      /4
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">network_requests</span>
                    <span className="text-success tabular-nums">0</span>
                  </div>
                </div>
                <div className="pt-2">
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.round((entropy / 128) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Telemetry KPI Grid (Boot.dev /leaderboard-style) */}
      <section className="py-16 border-b border-border bg-surface/40">
        <div className="shell">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 max-w-5xl mx-auto">
            {TELEMETRY_TILES.map((tile) => (
              <div
                key={tile.label}
                className="rounded-md border border-border bg-card p-5 flex flex-col justify-between gap-4"
              >
                <span className="text-xs font-medium text-muted-foreground">{tile.label}</span>
                <div className="flex items-center gap-2.5">
                  <tile.icon className="h-5 w-5 text-primary shrink-0" />
                  <span className="font-display text-2xl sm:text-3xl font-bold text-foreground tabular-nums">
                    {tile.value}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="py-20 border-b border-border">
        <div className="shell">
          <div className="max-w-2xl mx-auto text-center mb-14">
            <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground">
              Built for operators who want clarity, not clutter
            </h2>
            <p className="mt-3 text-muted-foreground">
              Every surface — public site, security tools, and admin console — follows one cohesive
              workspace language.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4 max-w-5xl mx-auto">
            {CAPABILITIES.map((cap) => (
              <div
                key={cap.title}
                className="rounded-md border border-border bg-card p-6 transition-colors hover:border-primary/40"
              >
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-muted text-primary">
                    <cap.icon className="h-5 w-5" />
                  </div>
                  <Badge variant="outline">{cap.tag}</Badge>
                </div>
                <h3 className="font-display text-lg font-semibold text-foreground mb-2">
                  {cap.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{cap.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Real Dashboard Preview Section */}
      <section className="py-20 border-b border-border bg-surface/40">
        <div className="shell [--shell:72rem]">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <h2 className="font-display text-3xl font-bold text-foreground">
                A real command center, ready to inspect
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                Manage seats, review audit events, enforce MFA policies, track scan quotas, and
                launch all {SECURITY_TOOLS.length} tools from a responsive collapsible sidebar.
              </p>
              <ul className="space-y-2.5 text-sm text-foreground/90">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                  Searchable, categorized tool sidebar with active indicators
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                  Dedicated Admin Console for RBAC, policies, and audit logs
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                  Real client-side AES-GCM encryption & SHA-256/512 verification
                </li>
              </ul>
              <div className="pt-2">
                <Link
                  to="/dashboard"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  Explore Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Structured UI Preview (no placeholder image) */}
            <div className="lg:col-span-7 rounded-md border border-border bg-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-border bg-sidebar px-4 py-2.5 text-xs">
                <span className="font-display font-semibold text-foreground">Admin Console</span>
                <Badge variant="success">SYSTEMS NOMINAL</Badge>
              </div>
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { k: "Posture Score", v: "78/100" },
                    { k: "Active Seats", v: "18 / 25" },
                    { k: "Open Alerts", v: "2" },
                  ].map((item) => (
                    <div key={item.k} className="rounded-md border border-border bg-background p-3">
                      <div className="text-[11px] text-muted-foreground">{item.k}</div>
                      <div className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                        {item.v}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  {[
                    { title: "MFA enforcement active for Admins", status: "Active", variant: "success" },
                    { title: "2 accounts flagged for weak credentials", status: "Review", variant: "warning" },
                    { title: "API key rotation window due in 14 days", status: "Scheduled", variant: "info" },
                  ].map((row) => (
                    <div
                      key={row.title}
                      className="flex items-center justify-between gap-3 rounded-md border border-border bg-background px-3.5 py-2.5 text-xs"
                    >
                      <span className="flex items-center gap-2 text-foreground truncate">
                        <AlertTriangle className="h-3.5 w-3.5 text-primary shrink-0" />
                        <span className="truncate">{row.title}</span>
                      </span>
                      <Badge variant={row.variant}>{row.status}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20 border-b border-border">
        <div className="shell [--shell:48rem]">
          <h2 className="font-display text-3xl font-bold text-center text-foreground mb-10">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx
              return (
                <div key={faq.q} className="rounded-md border border-border bg-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-medium text-foreground hover:bg-accent/50 transition-colors"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                        isOpen ? "rotate-180 text-primary" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-border px-5 py-4 text-sm text-muted-foreground leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="py-20">
        <div className="shell">
          <div className="max-w-4xl mx-auto rounded-md border border-primary/40 bg-card p-10 md:p-12 text-center">
            <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground">
              Ready to lock down your workflow?
            </h2>
            <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
              Launch the interactive dashboard with the demo workspace or create an account to explore
              every security tool.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/signup"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Get Started Now
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-secondary px-7 text-sm font-semibold text-secondary-foreground hover:bg-accent transition-colors"
              >
                Talk to Sales
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
