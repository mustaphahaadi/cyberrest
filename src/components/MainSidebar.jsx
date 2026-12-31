"use client"

import { Link, useLocation } from "react-router-dom"
import {
  Shield,
  Settings,
  User,
  Home,
  BarChart3,
  Activity,
  Users,
  CreditCard,
  HelpCircle,
  Grid,
} from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarSeparator,
} from "../components/ui/sidebar"
import { SECURITY_TOOLS } from "../data/tools"

const MAIN_ITEMS = [
  { name: "Dashboard", path: "/dashboard", icon: Home },
  { name: "All Tools", path: "/dashboard/tools", icon: Grid },
  { name: "Analytics", path: "/dashboard/analytics", icon: BarChart3 },
  { name: "Usage", path: "/dashboard/usage", icon: Activity },
  { name: "Team", path: "/dashboard/team", icon: Users },
  { name: "Settings", path: "/dashboard/settings", icon: Settings },
  { name: "Subscription", path: "/dashboard/subscription", icon: CreditCard },
  { name: "Support", path: "/dashboard/support", icon: HelpCircle },
  { name: "Profile", path: "/profile", icon: User },
]

function MainSidebar() {
  const location = useLocation()

  const isActive = (path) => location.pathname === path

  const sidebarItems = [
    {
      category: "Main",
      items: MAIN_ITEMS,
    },
    {
      category: "Security Tools",
      items: SECURITY_TOOLS.map((tool) => ({
        name: tool.title,
        path: tool.path,
        icon: tool.icon,
      })),
    },
  ]

  return (
    <Sidebar variant="sidebar" side="left">
      <SidebarHeader className="p-6">
        <Link to="/" className="flex items-center gap-2">
          <Shield className="h-6 w-6 text-primary" />
          <span className="text-xl font-bold">CyberRest</span>
        </Link>
      </SidebarHeader>
      <SidebarContent className="flex-1 py-4">
        {sidebarItems.map((categoryGroup, index) => (
          <SidebarGroup key={categoryGroup.category}>
            <SidebarGroupLabel className="px-4 py-2 text-xs font-semibold uppercase text-muted-foreground">
              {categoryGroup.category}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {categoryGroup.items.map((item) => (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton asChild isActive={isActive(item.path)}>
                      <Link to={item.path} className="flex items-center gap-3 px-4 py-2">
                        <item.icon className="h-4 w-4 shrink-0" />
                        <span>{item.name}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
            {index < sidebarItems.length - 1 && <SidebarSeparator className="my-2" />}
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  )
}

export default MainSidebar
