import { useState } from "react"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarUserButton,
} from "@/components/ui/sidebar"
import {
  Home,
  Ticket,
  Building,
  HardHat,
  User,
  CircleStar,
  SquareStar,
  FolderMinus,
  BarChart2,
  Clock,
} from "lucide-react"
import { Link } from "@tanstack/react-router"
import logo from "./ui/logo.png"
import logoSm from "./ui/logo_sm.png"

export function AdminSidebar({
  collapsed,
  setCollapsed,
}: {
  collapsed: boolean
  setCollapsed: (v: boolean) => void
}) {

  const MenuItem = ({
    to,
    icon: Icon,
    label,
  }: {
    to: string
    icon: any
    label: string
  }) => (
    <SidebarMenuItem>
      <SidebarMenuButton asChild>
        <Link
          to={to}
          title={collapsed ? label : undefined}
          className={`group flex items-center rounded-md transition hover:bg-white/20 ${
            collapsed
              ? "justify-center py-5"
              : "gap-3 px-3 py-2"
          }`}
        >
          <Icon
            className={`icon-sidebar shrink-0 transition-all duration-300 ${
              collapsed ? "h-9 w-9" : "h-5 w-5"
            }`}
            strokeWidth={collapsed ? 3 : 2}
          />
          <span
            className={`whitespace-nowrap transition-all duration-300 ${
              collapsed
                ? "opacity-0 w-0 overflow-hidden"
                : "opacity-100"
            }`}
          >
            {label}
          </span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )

  return (
    <Sidebar
      className={`border-r transition-all duration-300 ${
        collapsed ? "w-[88px]" : "w-[260px]"
      }`}
    >
      <SidebarContent className="bg-gradient-to-b from-orange-500 via-orange-500 to-orange-600 text-white overflow-hidden">

        {/* HEADER */}
        <div className="flex items-center justify-center h-20 px-4">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="flex items-center justify-center rounded-md hover:scale-105 transition p-2"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
          <img
            src={collapsed ? logoSm : logo}
            alt="QuickDesk Logo"
            className={`object-contain transition-all duration-300 ${
              collapsed ? "h-[42px] w-auto" : "h-12 w-auto scale-350"
            }`}
          />
          </button>
        </div>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="mt-2">

              {!collapsed && (
                <div className="px-3 pt-3 pb-1 text-xs uppercase tracking-wide text-white/60">
                  Operation
                </div>
              )}
              {collapsed && <div className="h-4" /> && <hr className="border-white/30 pt-2" />}
              <MenuItem to="/admin/" icon={Home} label="Home" />
              <MenuItem to="/admin/tickets" icon={Ticket} label="Ticket Management" />
              <MenuItem to="/admin/services" icon={CircleStar} label="Services" />
              <MenuItem to="/admin/categories" icon={CircleStar} label="Categories" />
              <MenuItem to="/admin/ratings" icon={SquareStar} label="Ratings" />
              {/* QUIC-SLA */}
              <MenuItem to="/admin/analytics" icon={BarChart2} label="Analytics" />

              {collapsed && <div className="h-4" /> && <hr className="border-white/30 pt-2" />}
              {!collapsed && (
                <div className="px-3 pt-5 pb-1 text-xs uppercase tracking-wide text-white/60">
                  Organization
                </div>
              )}

              <MenuItem to="/admin/organization" icon={Building} label="Organization" />
              <MenuItem to="/admin/organization/workers" icon={HardHat} label="Workers" />
              <MenuItem to="/admin/organization/users" icon={User} label="Users" />
              {collapsed && <div className="h-4" /> && <hr className="border-white/30 pt-2" />}

              {!collapsed && (
                <div className="px-3 pt-5 pb-1 text-xs uppercase tracking-wide text-white/60">
                  Configuration
                </div>
              )}

              <MenuItem
                to="/admin/FormBuilder/formManagment"
                icon={FolderMinus}
                label="Forms"
              />
              {/* QUIC-SLA */}
              <MenuItem to="/admin/sla" icon={Clock} label="SLA Rules" />

              {collapsed && <div className="h-4" /> && <hr className="border-white/30 pt-2" />}

            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* FOOTER */}
        <SidebarFooter className="mt-auto border-t border-white/30 p-3 overflow-visible">
          <div className={`flex ${collapsed ? "justify-center" : ""}`}>
            <SidebarUserButton collapsed={collapsed} />
          </div>
        </SidebarFooter>

      </SidebarContent>
    </Sidebar>
  )
}