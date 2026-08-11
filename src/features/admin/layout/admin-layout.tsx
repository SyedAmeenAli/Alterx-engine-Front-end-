import { useState, useEffect } from "react"
import { Outlet, Navigate } from "react-router-dom"
import { Menu } from "lucide-react"
import { AdminSidebar } from "./admin-sidebar"
import { usePermissions } from "@/features/permissions/hooks/usePermissions"
import { Topbar } from "@/layout/topbar"
import { cn } from "@/lib/utils"

export function AdminLayout() {
  const { can } = usePermissions()
  const [collapsed, setCollapsed] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Requires admin.access to even render this layout
  if (!can("admin.access")) {
    return <Navigate to="/app" replace />
  }

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768
      setIsMobile(mobile)
      if (mobile) setCollapsed(false)
    }
    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return (
    <div className="flex h-screen bg-ax-bg text-ax-text overflow-hidden font-sans">
      
      {/* Mobile Sidebar Overlay */}
      {isMobile && mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity duration-300"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={cn(
        isMobile ? "fixed inset-y-0 left-0 z-50 transform transition-transform duration-300 ease-out" : "relative z-10",
        isMobile && !mobileMenuOpen ? "-translate-x-full" : "translate-x-0"
      )}>
        <AdminSidebar
          collapsed={!isMobile && collapsed}
          onToggle={() => setCollapsed(!collapsed)}
          isMobile={isMobile}
          onMobileClose={() => setMobileMenuOpen(false)}
        />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative overflow-hidden">
        {isMobile && (
          <div className="h-12 flex items-center px-3 border-b border-ax-border bg-ax-shell shrink-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 rounded-md text-ax-text-muted hover:text-primary hover:bg-ax-surface-hover transition-colors"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="ml-2 text-sm font-medium text-ax-text">AlterX Admin</span>
          </div>
        )}
        <Topbar />
        <main className="flex-1 overflow-auto relative">
          <Outlet />
        </main>
      </div>

    </div>
  )
}
