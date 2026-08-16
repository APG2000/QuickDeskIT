
import { createFileRoute, redirect } from "@tanstack/react-router"
import { useEffect } from "react"
import { useNavigate } from "@tanstack/react-router"
import useAuthStore from "@/Store/auth.store"
import { USER_ROLES } from "@/consts/userRolesConsts"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/ui/footer"
import { HeroSection } from "@/components/ui/heroSection"

export const Route = createFileRoute("/AboutUs/")({
  beforeLoad: () => {
    const { user } = useAuthStore.getState();
    if (user?.role === USER_ROLES.ORG_WORKER) {
      throw redirect({ to: "/staff" });
    } else if (user?.role === USER_ROLES.ORG_ADMIN) {
      throw redirect({ to: "/admin" });
    } else if (user?.role !== USER_ROLES.USER) {
      throw redirect({ to: "/ForbiddenAcces" });
    }
    // Não faz redirect, apenas permite acesso à Home normalmente
  },
  component: AboutUsPage,
})


function AboutUsPage() {
  return (
    <div className="min-h-screen flex flex-col mt-10 ">
      {/* TOP SECTION IDENTIFIER */}
      <div id="top" className="flex pt-6">
        <Navbar />
      </div>

      <div className="flex-1 flex flex-col items-center justify-center pt-10">
        {/* FEATURES SECTION */}
        <section id="features" className="w-full flex flex-col items-center mb-24">
          <HeroSection />
        </section>
      </div>

      {/* FOOTER SECTION */}
      <Footer />
    </div>
  )
}

export default AboutUsPage
