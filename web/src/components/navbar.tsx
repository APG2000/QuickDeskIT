import { useEffect, useState } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import { Button } from "./ui/button"
import { Ticket, LogOut, Settings, HomeIcon, Scroll, User } from "lucide-react"
import { useTheme } from "@/hooks/use-theme"
import keycloak from "@/lib/keycloak"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "./ui/dropdown-menu"
import { motion, AnimatePresence } from "framer-motion"
import useAuthStore from "@/Store/auth.store"
import logo_colorido from "../assets/logo_colorido.png"
import { DarkmodeSwitch } from "./DarkmodeSwitch"
import { get_profile_picture } from "@/Services/UserServices"
import { useQuery } from "@tanstack/react-query"
import { USER_ROLES } from "@/consts/userRolesConsts"
import { NotificationDropdown } from "./ui/notification-dropdown"

export function Navbar() {
  const { theme } = useTheme()
  const [show, setShow] = useState(true)
  const [lastScrollY, setLastScrollY] = useState(0)
  const { isAuthenticated } = useAuthStore()
  const { user } = useAuthStore()

  const {
    data: profilePicUrl,
    isLoading,
  } = useQuery({
    queryKey: ["profilepic", user?.userId],
    queryFn: () => user?.userId ? get_profile_picture(user.userId) : Promise.resolve(null),
    enabled: !!user?.userId,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const handleLogOut = () => {
    keycloak.logout();
  }

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY
      if (currentScrollY > lastScrollY && currentScrollY > 100) {
        setShow(false)
      } else {
        setShow(true)
      }
      setLastScrollY(currentScrollY)
    }

    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [lastScrollY])

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <AnimatePresence>
      {show && (
        <motion.nav
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          transition={{ duration: 0.4, ease: "easeInOut" }}
          className="fixed top-0 left-0 w-full z-50 bg-background text-foreground border-b"
        >
          <div className="flex items-center justify-between w-full px-7 py-3 transition-all duration-300">
            {/* Logo */}
            <Link to="/AboutUs" className="flex items-start space-x-2 group flex-shrink-0">
              <motion.img
                src={logo_colorido}
                alt="QuickDesk Logo"
                className={theme === "dark" ? "invert brightness-0 h-10 w-auto object-contain" : "h-10 w-auto object-contain"}
                whileHover={{ scale: 1.05 }}
              />
            </Link>

            {/* Desktop Menu */}
            <div className="hidden md:flex flex-row items-center gap-4 flex-1 justify-center">
              <Button variant="ghost" size="lg" className="font-bold hover:text-orange-600" asChild>
                <Link to="/AboutUs" className="[&.active]:text-orange-600">
                  <HomeIcon className="h-4 w-4 mr-2" />
                  <span className="text-xl">About Us</span>
                </Link>
              </Button>

              <Button variant="ghost" size="lg" className="font-bold hover:text-orange-600" asChild>
                <Link to="/services/indexServices" className="[&.active]:text-orange-600">
                  <Scroll className="h-4 w-4 mr-2" />
                  <span className="text-xl">Services</span>
                </Link>
              </Button>

              <Button variant="ghost" size="lg" className="font-bold hover:text-orange-600" asChild>
                <Link to="/tickets/myTickets" className="[&.active]:text-orange-600">
                  <Ticket className="h-4 w-4 mr-2" />
                  <span className="text-xl">My Tickets</span>
                </Link>
              </Button>

              
            </div>

            {/* Actions */}
            <div className="flex items-center gap-4">
              {isAuthenticated && (
                <>
                  {/* Switch de tema movido para fora do Dropdown para evitar erro de filhos */}

                  <div className="flex items-center">

                  <DarkmodeSwitch />
                  {/* NOTIFICAÇÕES - DIREITA */}
                  <div className=" flex items-center">
                    <Button variant="ghost" size="lg" className="text-orange" asChild>
                      <NotificationDropdown />
                    </Button>
                  </div>
                  </div>


                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="hidden md:block focus:outline-none cursor-pointer" aria-label="Profile">
                        <motion.div
                          whileHover={{ scale: 1.1, rotate: 5 }}
                          className="rounded-full shadow-lg ring-2 bg-white dark:bg-background p-1"
                        >
                          {isLoading ? (
                            <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-600 border-t-transparent" />
                          ) : (user?.role === USER_ROLES.USER && profilePicUrl) ? (
                            <img
                              src={profilePicUrl}
                              alt="Profile"
                              className="rounded-full w-8 h-8 object-cover"
                            />
                          ) : (
                            <User className="w-8 h-8 text-gray-400" />
                          )}
                        </motion.div>
                      </button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent align="end" className="w-52 shadow-xl border">
                      <DropdownMenuItem asChild>
                        <Link to="/account/settings" className="flex w-full items-center gap-2 cursor-pointer">
                          <Settings className="h-4 w-4 text-orange-600" />
                          <span className="font-medium">Settings</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      



                      <DropdownMenuItem
                        className="flex w-full gap-2 items-center cursor-pointer text-red-500 focus:text-red-600"
                        onClick={handleLogOut}
                      >
                        <LogOut className="h-4 w-4" />
                        <span className="font-medium">Logout</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}

              {/* Mobile Menu Button */}
              <button
                className="md:hidden focus:outline-none "
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-gray-700 hover:text-orange-600">
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>
            </div>
          </div>

          {/* Mobile Menu Overlay */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="md:hidden bg-background border-t overflow-hidden"
              >
                <div className="flex flex-col gap-2 px-7 py-4">
                  <Button variant="ghost" className="justify-start" asChild onClick={() => setMobileMenuOpen(false)}>
                    <Link to="/services/indexServices">Services</Link>
                  </Button>
                  <DropdownMenuSeparator className="my-2" />
                  <Button variant="ghost" className="justify-start" asChild onClick={() => setMobileMenuOpen(false)}>
                    <Link to="/account/settings">Settings</Link>
                  </Button>
                  <DropdownMenuSeparator className="my-2" />  
                  <Button variant="ghost" className="justify-start" asChild onClick={() => setMobileMenuOpen(false)}>
                    <Link to="/tickets/myTickets">My Tickets</Link>
                  </Button>
                  <div className="border-t my-2" />
                  <Button 
                    variant="destructive" 
                    className="justify-start" 
                    onClick={() => { handleLogOut(); setMobileMenuOpen(false); }}
                  >
                    <LogOut className="h-4 w-4 mr-3" /> Logout
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.nav>
      )}
    </AnimatePresence>
  )
}