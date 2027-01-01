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
    title: "Phishing and Breach Checks",
    description:
      "Check suspicious links and messages, and find out whether a password or service has leaked.",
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
      "Work through GDPR, HIPAA, PCI DSS, ISO 27001 and SOX checklists, with roles, policies and an audit log.",
    icon: ClipboardCheck,
    tag: "GRC",
  },
  {
    title: "Security Analytics",
    description:
      "See findings by severity, tool use over time and how your audit scores change.",
    icon: BarChart3,
    tag: "INSIGHTS",
  },
  {
    title: "Vulnerability Assessment",
    description:
      "Upload a package file to find known vulnerabilities, and check your browser and domains for weak settings.",
    icon: Search,
    tag: "ASSESSMENT",
  },
  {
    title: "Alerts & Support Tickets",
    description:
      "Send serious findings to Slack, Discord or your own system, and answer staff questions as tickets.",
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
              What CyberRest does
            </h1>
            <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
              Security checks, encryption tools and training, with the controls a team needs.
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
              <h2 className="font-display text-3xl font-bold mb-4">Connect your own systems</h2>
              <p className="text-muted-foreground leading-relaxed mb-6">
                Send findings where your team already works, or record results from your own scripts
                through the API.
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
              <h3 className="font-display text-base font-semibold mb-4">Works with</h3>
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
