"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarFooter,
  SidebarUserButton,
} from "@/components/ui/sidebar";

import {
  Home,
  Ticket,
  ListChecks,
  Activity,
  Table,
} from "lucide-react";
import { Link, useLocation } from "@tanstack/react-router";
import logo from "./ui/logo.png";
import logoSm from "./ui/logo_sm.png";

// Helper: scroll suave para uma secção da página
function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

export function StaffSidebar({
  collapsed,
  setCollapsed,
}: {
  collapsed: boolean
  setCollapsed: (v: boolean) => void
}) {
  const location = useLocation();

  const onStaffHome =
    location.pathname === "/staff" || location.pathname === "/staff/";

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
  );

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
                  Navigation
                </div>
              )}
              {collapsed && <div className="h-4" /> && <hr className="border-white/30 pt-2" />}

              <MenuItem to="/staff/" icon={Home} label="Home" />

              {!collapsed && onStaffHome && (
                <SidebarMenuSub>
                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton
                      className="text-white cursor-pointer"
                      onClick={() => scrollToSection("ticket-stats-anchor")}
                    >
                      <Activity className="h-4 w-4" color="white"/>
                      Stats
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>

                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton
                      className="text-white cursor-pointer"
                      onClick={() => scrollToSection("ticket-grid")}
                    >
                      <ListChecks className="h-4 w-4" color="white"/>
                      Quick Access
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>

                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton
                      className="text-white cursor-pointer"
                      onClick={() => scrollToSection("ticket-data-table")}
                    >
                      <Table className="h-4 w-4" color="white"/>
                      All Tickets
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                </SidebarMenuSub>
              )}

              {collapsed && <div className="h-4" /> && <hr className="border-white/30 pt-2" />}

              <MenuItem to="/staff/tickets" icon={Ticket} label="Assigned Tickets" />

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
  );
}
