import { useEffect, useState } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "../contexts/AuthContext"
import MainSidebar from "../components/MainSidebar"
import { SidebarProvider, SidebarInset, SidebarTrigger } from "../components/ui/sidebar"
import { Separator } from "../components/ui/separator"
import { ModeToggle } from "../components/ModeToggle"
import { Button } from "../components/ui/button"
import { Bell, ChevronRight, Grid, ShieldCheck } from "lucide-react"
import { post, useApi } from "../lib/api"
import { useAction } from "../components/tool-kit"
import { getToolByPath } from "../data/tools"

const ROUTE_TITLES = {
  "/dashboard": { section: "Overview", title: "Dashboard" },
  "/dashboard/tools": { section: "Overview", title: "All Security Tools" },
  "/dashboard/analytics": { section: "Overview", title: "Analytics" },
  "/dashboard/admin": { section: "Workspace", title: "Admin Console" },
  "/dashboard/platform": { section: "Platform", title: "Customers" },
  "/dashboard/team": { section: "Workspace", title: "Team" },
  "/dashboard/usage": { section: "Workspace", title: "Usage" },
  "/dashboard/subscription": { section: "Workspace", title: "Billing & Plans" },
  "/dashboard/settings": { section: "Workspace", title: "Settings" },
  "/dashboard/support": { section: "Workspace", title: "Support Desk" },
}

function VerifyBanner({ email }) {
  const [sent, setSent] = useState(false)
  const resend = useAction(async () => {
    await post("/me/verification")
    setSent(true)
  })
  return (
    <div role="status" className="mb-6 flex flex-col gap-3 rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <span>{resend.error || (sent ? `A new link is on its way to ${email}.` : `Confirm your email to invite people, create API keys and upgrade. We sent a link to ${email}.`)}</span>
      {!sent && <Button size="sm" variant="outline" disabled={resend.busy} onClick={() => resend.run()}>Send it again</Button>}
    </div>
  )
}

export default function DashboardLayout({ children }) {
  const { user, loading, isAdmin } = useAuth()
  const { data: recent } = useApi(user && !user.mustEnrollMfa ? "/events?limit=60" : null)
  const location = useLocation()
  const navigate = useNavigate()

  const tool = getToolByPath(location.pathname)
  const routeMeta = ROUTE_TITLES[location.pathname] || {
    section: location.pathname.includes("/tools/") ? "Security Tools" : "Workspace",
    title:
      tool?.title ||
      location.pathname
        .split("/")
        .filter(Boolean)
        .pop()
        ?.replace(/-/g, " ")
        .replace(/\b\w/g, (l) => l.toUpperCase()) || "Dashboard",
  }

  useEffect(() => {
    const previousTitle = document.title
    document.title = `${routeMeta.title} · CyberRest`
    return () => {
      document.title = previousTitle
    }
  }, [routeMeta.title])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-border border-t-primary" />
      </div>
    )
  }

  if (!user) {
    // Remember where the visitor was headed so Login can send them back
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  if (user.mustEnrollMfa && location.pathname !== "/dashboard/settings") {
    return <Navigate to="/dashboard/settings" replace />
  }

  const hasAlerts = (recent || []).some(
    (e) => ["high", "critical"].includes(e.severity) && Date.now() - e.ts < 7 * 86400000
  )

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <MainSidebar />
        <SidebarInset className="flex-1 min-w-0 bg-background">
          {/* Top Command Bar */}
          <header className="sticky top-0 z-20 shrink-0 border-b border-border bg-background/95 backdrop-blur">
            <div className="shell-app flex h-14 items-center gap-2">
            <SidebarTrigger className="-ml-3 md:-ml-1.5" aria-label="Toggle sidebar" />
            <Separator orientation="vertical" className="mx-1 h-4" />
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 text-sm">
              <span className="hidden sm:inline text-muted-foreground">{routeMeta.section}</span>
              <ChevronRight className="hidden sm:inline h-3.5 w-3.5 text-muted-foreground/60" />
              <span className="font-display font-semibold text-foreground truncate">
                {routeMeta.title}
              </span>
            </nav>

            <div className="ml-auto -mr-2.5 flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className="hidden md:inline-flex rounded-full h-8 px-3 text-xs gap-1.5"
                onClick={() => navigate("/dashboard/tools")}
              >
                <Grid className="h-3.5 w-3.5" />
                Tools
              </Button>
              {isAdmin && (
                <Button
                  variant="outline"
                  size="sm"
                  className="hidden lg:inline-flex rounded-full h-8 px-3 text-xs gap-1.5"
                  onClick={() => navigate("/dashboard/admin")}
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                  Admin
                </Button>
              )}
              <Link
                to="/dashboard"
                aria-label={hasAlerts ? "Alerts: high-risk findings this week" : "Alerts: nothing new"}
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
              >
                <Bell className="h-4 w-4" />
                {hasAlerts && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-destructive" />}
              </Link>
              <ModeToggle />
            </div>
            </div>
          </header>

          {/* Main Workspace Canvas */}
          <main className="shell-app flex-1 py-6 md:py-8 lg:py-10">
            {user.mustVerifyEmail && <VerifyBanner email={user.email} />}
            {children}
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  )
}
