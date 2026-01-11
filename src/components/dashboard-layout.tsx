"use client"

import { useState, type ReactNode } from "react"
import { Link, useLocation } from "react-router-dom"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LayoutDashboard, Cpu, BarChart3, AlertCircle, LogOut, Menu, X, Users, Lock } from "lucide-react"
import { ChangePasswordModal } from "./change-password-modal"
import { LogoutDialog } from "./logout-dialog"
import { cn } from "@/lib/utils"

interface DashboardLayoutProps {
  children: ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)
  const { user, isAdmin, logout } = useAuth()
  const location = useLocation()

  const navigation = [
    { name: "Live Map", href: "/dashboard", icon: LayoutDashboard },
    { name: "Detections", href: "/detections", icon: AlertCircle },
    { name: "Devices", href: "/devices", icon: Cpu },
    { name: "Analytics", href: "/analytics", icon: BarChart3 },
  ]

  // Add admin menu item if user is admin
  if (isAdmin) {
    navigation.push({ name: "User Management", href: "/admin", icon: Users })
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <aside
        className={cn(
          "flex flex-col border-r bg-card transition-all duration-300",
          sidebarOpen ? "w-64" : "w-0 md:w-16",
        )}
      >
        {/* Logo */}
        <div className="flex h-16 items-center justify-between border-b px-4">
          {sidebarOpen && (
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
                {/* <Activity className="h-5 w-5 text-primary" /> */}
                <img src="../../sonar.svg" alt="Chainsaw Detection Logo" className="h-5 w-5 text-primary" />
              </div>
              <span className="font-semibold">Chainsaw Detection System</span>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={cn(!sidebarOpen && "mx-auto")}
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 p-2">
          {navigation.map((item) => {
            const isActive = location.pathname === item.href
            return (
              <Link key={item.name} to={item.href}>
                <Button
                  variant={isActive ? "secondary" : "ghost"}
                  className={cn("w-full justify-start", !sidebarOpen && "justify-center px-2")}
                >
                  <item.icon className="h-5 w-5" />
                  {sidebarOpen && <span className="ml-3">{item.name}</span>}
                </Button>
              </Link>
            )
          })}
        </nav>

        {/* User section */}
        <div className="border-t p-4">
          {sidebarOpen ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                  <span className="text-sm font-medium text-primary">{user?.name[0].toUpperCase()}</span>
                </div>
                <div className="flex-1 overflow-hidden">
                  <p className="truncate text-sm font-medium">{user?.name}</p>
                  <Badge variant={user?.role === "admin" ? "default" : "secondary"} className="text-xs">
                    {user?.role === "admin" ? "Admin" : "Personnel"}
                  </Badge>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => setChangePasswordOpen(true)} className="w-full bg-transparent">
                <Lock className="h-4 w-4" />
                <span className="ml-2">Change Password</span>
              </Button>
              <Button variant="outline" size="sm" onClick={() => setLogoutDialogOpen(true)} className="w-full bg-transparent">
                <LogOut className="h-4 w-4" />
                <span className="ml-2">Logout</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-2 flex flex-col items-center">
              <Button variant="ghost" size="icon" onClick={() => setChangePasswordOpen(true)}>
                <Lock className="h-5 w-5" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setLogoutDialogOpen(true)}>
                <LogOut className="h-5 w-5" />
              </Button>
            </div>
          )}
        </div>

        <ChangePasswordModal open={changePasswordOpen} onOpenChange={setChangePasswordOpen} />
        <LogoutDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen} onConfirm={logout} />
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  )
}
