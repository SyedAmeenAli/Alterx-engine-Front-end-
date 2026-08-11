import { NavLink, useLocation } from "react-router-dom"
import {
  Building2, Users, LifeBuoy, Server, AlertCircle, Shield,
  Activity, ScrollText, BadgeDollarSign, Store, ToggleLeft,
  Search, PanelLeftClose, PanelLeft, Home, X
} from "lucide-react"
import { cn } from "@/lib/utils"

interface AdminSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  isMobile?: boolean;
  onMobileClose?: () => void;
}

const navGroups = [
  {
    title: "Overview",
    items: [
      { name: "Home", href: "/app/admin", icon: Home },
    ]
  },
  {
    title: "Customers",
    items: [
      { name: "Tenants", href: "/app/admin/tenants", icon: Building2 },
      { name: "Users", href: "/app/admin/users", icon: Users },
      { name: "Support Access", href: "/app/admin/support", icon: LifeBuoy },
    ]
  },
  {
    title: "Operations",
    items: [
      { name: "Providers", href: "/app/admin/providers", icon: Server },
      { name: "Deployments", href: "/app/admin/deployments", icon: Activity },
      { name: "Incidents", href: "/app/admin/incidents", icon: AlertCircle },
      { name: "System Status", href: "/app/admin/system-status", icon: Activity },
    ]
  },
  {
    title: "Governance",
    items: [
      { name: "Audit Explorer", href: "/app/admin/audit", icon: ScrollText },
      { name: "Policies", href: "/app/admin/policies", icon: Shield },
      { name: "Security & Abuse", href: "/app/admin/security", icon: Shield },
    ]
  },
  {
    title: "Business & Platform",
    items: [
      { name: "Billing Ops", href: "/app/admin/billing", icon: BadgeDollarSign },
      { name: "Marketplace", href: "/app/admin/marketplace", icon: Store },
      { name: "Feature Flags", href: "/app/admin/feature-flags", icon: ToggleLeft },
    ]
  }
]

export function AdminSidebar({ collapsed, onToggle, isMobile, onMobileClose }: AdminSidebarProps) {
  const location = useLocation()

  return (
    <div className={cn(
      "flex flex-col h-full bg-ax-bg text-ax-text-secondary border-r border-ax-border transition-all duration-300",
      collapsed ? "w-16" : "w-64"
    )}>
      {/* Header */}
      <div className="h-14 flex items-center justify-between px-4 border-b border-ax-border flex-shrink-0">
        {!collapsed && (
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="w-6 h-6 rounded bg-primary flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
              AX
            </div>
            <span className="font-semibold text-ax-text truncate">AlterX Admin</span>
          </div>
        )}
        {collapsed && (
          <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-white font-bold text-sm mx-auto flex-shrink-0">
            AX
          </div>
        )}
        {!isMobile && (
          <button
            onClick={onToggle}
            className="text-ax-text-muted hover:text-primary transition-colors hidden md:block"
          >
            {collapsed ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
        {isMobile && (
          <button onClick={onMobileClose} className="text-ax-text-muted hover:text-primary transition-colors" aria-label="Close menu">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="p-3">
        <button className={cn(
          "flex items-center gap-2 w-full bg-ax-surface-1 border border-ax-border rounded-md text-ax-text-muted hover:text-ax-text-secondary hover:border-ax-border-strong transition-colors",
          collapsed ? "justify-center h-9" : "px-3 py-1.5"
        )}>
          <Search className="w-4 h-4 flex-shrink-0" />
          {!collapsed && (
            <div className="flex-1 flex items-center justify-between">
              <span className="text-sm">Search admin...</span>
              <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-ax-surface-hover border border-ax-border-strong">⌘K</kbd>
            </div>
          )}
        </button>
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto py-2 custom-scrollbar">
        {navGroups.map((group, i) => (
          <div key={group.title} className={cn("mb-6", i === 0 && "mt-0")}>
            {!collapsed && (
              <h3 className="px-4 text-xs font-semibold text-ax-text-muted uppercase tracking-wider mb-2">
                {group.title}
              </h3>
            )}
            <div className="space-y-0.5 px-2">
              {group.items.map((item) => {
                const isActive = item.href === "/app/admin" 
                  ? location.pathname === item.href 
                  : location.pathname.startsWith(item.href)
                return (
                  <NavLink
                    key={item.href}
                    to={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-md transition-all duration-200 ease-out group relative",
                      collapsed ? "h-10 justify-center" : "px-3 py-2 text-sm hover:translate-x-0.5",
                      isActive
                        ? "bg-primary-soft text-primary font-medium"
                        : "text-ax-text-muted hover:text-ax-text hover:bg-ax-surface-hover/50"
                    )}
                    title={collapsed ? item.name : undefined}
                  >
                    {isActive && !collapsed && (
                      <div className="absolute -left-2 top-[15%] h-[70%] w-0.5 rounded-r bg-primary" />
                    )}
                    <item.icon className={cn("w-4 h-4 flex-shrink-0 transition-colors", isActive ? "text-primary" : "text-ax-text-muted group-hover:text-primary")} />
                    {!collapsed && <span className="truncate">{item.name}</span>}
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      
      {/* Footer */}
      <div className="p-3 border-t border-ax-border">
        <NavLink
          to="/app"
          className={cn(
            "flex items-center gap-3 rounded-md transition-colors group relative",
            collapsed ? "h-10 justify-center" : "px-3 py-2 text-sm",
            "text-ax-text-muted hover:text-ax-text hover:bg-ax-surface-hover/50"
          )}
          title={collapsed ? "Exit Admin" : undefined}
        >
          <Building2 className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span>Exit to Workspace</span>}
        </NavLink>
      </div>
    </div>
  )
}
