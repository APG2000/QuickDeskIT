
import { createFileRoute, redirect } from "@tanstack/react-router"
import { useEffect } from "react"
import { useNavigate } from "@tanstack/react-router"
import useAuthStore from "@/Store/auth.store"
import { USER_ROLES } from "@/consts/userRolesConsts"

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    const { user } = useAuthStore.getState();
    if (user?.role === USER_ROLES.ORG_WORKER) {
      throw redirect({ to: "/staff" });
    } else if (user?.role === USER_ROLES.ORG_ADMIN) {
      throw redirect({ to: "/admin" });
    } else if (user?.role !== USER_ROLES.USER) {
      throw redirect({ to: "/ForbiddenAcces" });
    }
    // Se for user normal, redireciona para indexServices
    throw redirect({ to: "/services/indexServices" });
  },
  component: Home,
})



function Home() {
  // Fallback para navegadores antigos ou caso o redirect do beforeLoad não funcione
  const navigate = useNavigate();
  useEffect(() => {
    navigate({ to: "/services/indexServices" });
  }, [navigate]);
  return null;
}

export default Home
