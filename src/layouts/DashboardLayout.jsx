"use client"

import { Navigate, useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "../contexts/AuthContext"
import MainSidebar from "../components/MainSidebar"
import { SidebarProvider, SidebarInset, SidebarTrigger } from "../components/ui/sidebar"
import { Separator } from "../components/ui/separator"
import { ModeToggle } from "../components/ModeToggle"
import { Button } from "../components/ui/button"
import { User, LogOut } from "lucide-react"

export default function DashboardLayout({ children }) {
  const { user, logout, loading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  const pageTitle =
    location.pathname === "/dashboard"
      ? "Dashboard"
      : location.pathname
          .split("/")
          .filter(Boolean)
          .pop()
          ?.replace(/-/g, " ")
          .replace(/\b\w/g, (l) => l.toUpperCase()) || "Dashboard"

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <MainSidebar />
        <SidebarInset className="flex-1 min-w-0">
          {/* Header */}
          <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
            <SidebarTrigger className="-ml-1" aria-label="Toggle sidebar" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <h1 className="text-lg font-semibold truncate">{pageTitle}</h1>
            <div className="ml-auto flex items-center gap-2">
              <ModeToggle />
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-sm text-muted-foreground">
                  {user?.name || user?.email}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Profile"
                  onClick={() => navigate("/profile")}
                >
                  <User className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Sign out"
                  onClick={handleLogout}
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 p-4 md:p-6">
            {children}
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  )
}
