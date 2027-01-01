"use client"

import { useMemo, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import {
  Shield,
  ShieldCheck,
  Settings,
  User,
  Home,
  BarChart3,
  Activity,
  Users,
  CreditCard,
  HelpCircle,
  Grid,
  Search,
  LogOut,
  ChevronDown,
  ChevronRight,
} from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarSeparator,
  useSidebar,
} from "../components/ui/sidebar"
import { SECURITY_TOOLS } from "../data/tools"
import { useAuth } from "../contexts/AuthContext"
import { cn } from "../lib/utils"

const OVERVIEW_ITEMS = [
  { name: "Dashboard", path: "/dashboard", icon: Home },
  { name: "All Security Tools", path: "/dashboard/tools", icon: Grid },
  { name: "Analytics", path: "/dashboard/analytics", icon: BarChart3 },
]

const ADMIN_ITEMS = [
  { name: "Admin Console", path: "/dashboard/admin", icon: ShieldCheck, adminOnly: true },
  { name: "Team", path: "/dashboard/team", icon: Users },
  { name: "Usage", path: "/dashboard/usage", icon: Activity },
  { name: "Billing & Plans", path: "/dashboard/subscription", icon: CreditCard },
  { name: "Settings", path: "/dashboard/settings", icon: Settings },
  { name: "Support Desk", path: "/dashboard/support", icon: HelpCircle },
]

function MainSidebar() {
  const location = useLocation()
  const { user, plan, isAdmin, logout } = useAuth()
  const { isMobile, setOpenMobile } = useSidebar()
  const [query, setQuery] = useState("")
  const [toolsExpanded, setToolsExpanded] = useState(true)

  const isActive = (path) => location.pathname === path

  const closeMobile = () => {
    if (isMobile) setOpenMobile(false)
  }

  const groupedTools = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    const filtered = normalized
      ? SECURITY_TOOLS.filter(
          (t) =>
            t.title.toLowerCase().includes(normalized) ||
            t.category.toLowerCase().includes(normalized)
        )
      : SECURITY_TOOLS

    const groups = {}
    for (const tool of filtered) {
      if (!groups[tool.category]) groups[tool.category] = []
      groups[tool.category].push(tool)
    }
    return Object.entries(groups)
  }, [query])

  const initials = (user?.name || user?.email || "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

  const activeNavClass = (path) =>
    cn(
      "relative flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
      isActive(path)
        ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-primary"
        : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
    )

  return (
    <Sidebar variant="sidebar" side="left">
      {/* Brand Header */}
      <SidebarHeader className="border-b border-sidebar-border px-4 py-3.5">
        <Link to="/" onClick={closeMobile} className="flex items-center gap-2.5 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/40 bg-primary/15 text-primary transition-colors group-hover:bg-primary/20">
            <Shield className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-base font-bold leading-tight text-foreground">
              CyberRest
            </div>
            <div className="text-[11px] text-muted-foreground leading-tight truncate">
              Security Command
            </div>
          </div>
        </Link>

        {/* Quick tool search */}
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter tools..."
            aria-label="Filter security tools"
            className="w-full rounded-md border border-sidebar-border bg-background/60 py-1.5 pl-8 pr-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/60 focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
        </div>
      </SidebarHeader>

      <SidebarContent className="flex-1 overflow-y-auto py-3">
        {/* Overview */}
        <SidebarGroup className="px-2.5 py-1">
          <SidebarGroupLabel className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            Overview
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {OVERVIEW_ITEMS.map((item) => (
                <SidebarMenuItem key={item.path}>
                  <SidebarMenuButton asChild isActive={isActive(item.path)}>
                    <Link to={item.path} onClick={closeMobile} className={activeNavClass(item.path)}>
                      <item.icon className={cn("h-4 w-4 shrink-0", isActive(item.path) && "text-primary")} />
                      <span>{item.name}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator className="my-2" />

        {/* Administration */}
        <SidebarGroup className="px-2.5 py-1">
          <SidebarGroupLabel className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            Workspace
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {ADMIN_ITEMS.filter((item) => isAdmin || !item.adminOnly).map((item) => (
                <SidebarMenuItem key={item.path}>
                  <SidebarMenuButton asChild isActive={isActive(item.path)}>
                    <Link to={item.path} onClick={closeMobile} className={activeNavClass(item.path)}>
                      <item.icon className={cn("h-4 w-4 shrink-0", isActive(item.path) && "text-primary")} />
                      <span>{item.name}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator className="my-2" />

        {/* Security Tools (grouped + collapsible) */}
        <SidebarGroup className="px-2.5 py-1">
          <button
            type="button"
            onClick={() => setToolsExpanded((prev) => !prev)}
            className="flex w-full items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 hover:text-foreground transition-colors"
            aria-expanded={toolsExpanded}
          >
            <span>Security Tools ({SECURITY_TOOLS.length})</span>
            {toolsExpanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>

          {toolsExpanded && (
            <SidebarGroupContent className="mt-1 space-y-3">
              {groupedTools.length === 0 ? (
                <p className="px-2.5 py-2 text-xs text-muted-foreground">No tools found.</p>
              ) : (
                groupedTools.map(([category, items]) => (
                  <div key={category}>
                    <div className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/60">
                      {category}
                    </div>
                    <SidebarMenu className="gap-0.5">
                      {items.map((tool) => (
                        <SidebarMenuItem key={tool.path}>
                          <SidebarMenuButton asChild isActive={isActive(tool.path)}>
                            <Link
                              to={tool.path}
                              onClick={closeMobile}
                              className={activeNavClass(tool.path)}
                            >
                              <tool.icon
                                className={cn(
                                  "h-3.5 w-3.5 shrink-0",
                                  isActive(tool.path) && "text-primary"
                                )}
                              />
                              <span className="truncate text-[13px]">{tool.title}</span>
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </div>
                ))
              )}
            </SidebarGroupContent>
          )}
        </SidebarGroup>
      </SidebarContent>

      {/* Account Footer */}
      <SidebarFooter className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-2.5 rounded-md border border-sidebar-border bg-background/50 p-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/15 text-xs font-semibold text-primary">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-foreground">
              {user?.name}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="capitalize">{user?.role} · {plan} plan</span>
            </div>
          </div>
          <div className="flex items-center gap-0.5">
            <Link
              to="/dashboard/settings"
              onClick={closeMobile}
              aria-label="Account settings"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors"
            >
              <User className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}

export default MainSidebar
