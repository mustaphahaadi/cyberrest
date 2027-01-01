import { Link } from "react-router-dom"
import Navbar from "@/components/Navbar"
import Footer from "@/components/Footer"
import { Container } from "@/components/ui/container"
import { Badge } from "@/components/ui/badge"
import {
  Shield,
  Zap,
  ClipboardCheck,
  BarChart3,
  Search,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
} from "lucide-react"

const FEATURES = [
  {
    title: "Real-Time Threat Detection",
    description:
      "Monitor phishing links, compromised accounts, and suspicious activity across every workspace surface.",
    icon: Shield,
    tag: "DEFENSE",
  },
  {
    title: "Browser-Side Cryptography",
    description:
      "Encrypt text with AES-256-GCM and verify SHA-256/512 checksums locally via the Web Crypto API.",
    icon: Zap,
    tag: "CRYPTO",
  },
  {
    title: "Compliance & Governance",
    description:
      "Track security policies, team roles, and audit events aligned with SOC 2 and ISO 27001 controls.",
    icon: ClipboardCheck,
    tag: "GRC",
  },
  {
    title: "Security Analytics",
    description:
      "Inspect posture trends, tool usage, threat breakdowns, and seat activity without dashboard clutter.",
    icon: BarChart3,
    tag: "INSIGHTS",
  },
  {
    title: "Vulnerability Assessment",
    description:
      "Review endpoint posture, network exposure, and configuration gaps from one structured workflow.",
    icon: Search,
    tag: "ASSESSMENT",
  },
  {
    title: "Incident & Ticket Triage",
    description:
      "Prioritize security alerts, escalate findings, and track resolution status with your team.",
    icon: AlertTriangle,
    tag: "RESPONSE",
  },
]

const INTEGRATIONS = [
  "Slack",
  "Discord",
  "Signed Webhooks",
  "REST API",
  "Authenticator Apps",
  "CSV Export",
]

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <section className="obsidian-surface border-b border-border pt-16 pb-16">
        <Container>
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">
              Security capabilities built for modern teams
            </h1>
            <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
              Practical cryptographic tools, unified administration, and actionable posture
              monitoring in a single SaaS platform.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                to="/dashboard/tools"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Explore All 20 Tools
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/pricing"
                className="inline-flex h-10 items-center rounded-full border border-border bg-card px-6 text-sm font-semibold text-foreground hover:bg-accent transition-colors"
              >
                View Pricing
              </Link>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-16 border-b border-border">
        <Container>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="rounded-md border border-border bg-card p-6 hover:border-primary/40 transition-colors"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-muted text-primary">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <Badge variant="outline">{feature.tag}</Badge>
                </div>
                <h2 className="font-display text-lg font-semibold mb-2">{feature.title}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-16 bg-surface/40">
        <Container>
          <div className="grid md:grid-cols-2 gap-10 items-center max-w-5xl mx-auto">
            <div>
              <h2 className="font-display text-3xl font-bold mb-4">Ready for your stack</h2>
              <p className="text-muted-foreground leading-relaxed mb-6">
                Connect CyberRest to existing identity providers, logging pipelines, and developer
                workflows as you roll out across production environments.
              </p>
              <Link
                to="/developer"
                className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold hover:border-primary/50 transition-colors"
              >
                Developer Portal
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="rounded-md border border-border bg-card p-6">
              <h3 className="font-display text-base font-semibold mb-4">Planned & Supported Integrations</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {INTEGRATIONS.map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2.5 text-sm"
                  >
                    <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Container>
      </section>

      <Footer />
    </div>
  )
}
