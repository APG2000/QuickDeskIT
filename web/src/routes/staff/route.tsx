import { Outlet, createFileRoute, redirect } from "@tanstack/react-router"
import { SidebarProvider } from "@/components/ui/sidebar"
import { StaffSidebar } from "@/components/staff-sidebar"
import useAuthStore from '@/Store/auth.store';
import { USER_ROLES } from '@/consts/userRolesConsts';
import { useState } from "react"
export const Route = createFileRoute("/staff")({
  beforeLoad: () => {
    const {user}=useAuthStore.getState();
     
        if(user?.role ===USER_ROLES.USER){
          throw redirect({
            to:"/services/indexServices",
          });
        }else if (user?.role ===USER_ROLES.ORG_ADMIN){
          throw redirect({
            to:"/admin",
          });
        }else{
          if(user?.role !== USER_ROLES.ORG_WORKER){
            throw redirect({
              to:"/ForbiddenAcces"
            })
          }
        }
  },
  component: StaffLayout,
});

function StaffLayout() {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <SidebarProvider>
      <div className="flex h-screen w-screen overflow-hidden">
        {/* SIDEBAR WRAPPER — controla a largura real */}
        <div
          className={`transition-all duration-300 ${
            collapsed ? "w-[88px]" : "w-[260px]"
          }`}
        >
          <StaffSidebar
            collapsed={collapsed}
            setCollapsed={setCollapsed}
          />
        </div>

        {/* MAIN CONTENT — adapta automaticamente */}
        <main className="flex-1 overflow-y-auto  bg-gradient-to-br from-orange-50 to-gray-100 transition-all duration-300">
          <Outlet />
        </main>
      </div>
    </SidebarProvider>
  )
}

