"use client"

import * as React from "react"
import { motion } from "framer-motion"
import { Link } from "@tanstack/react-router"
import logo from "@/components/ui/logo2.png"
import { Button } from "./ui/button"
import { BellRingIcon } from "@/components/ui-animated/BellRingIcon"
import { ChartAreaIcon } from "@/components/ui-animated/ChartAreaIcon"
import { NotificationDropdown } from "@/components/ui/notification-dropdown"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "./ui/dropdown-menu"
import { Avatar, AvatarImage } from "./ui/avatar"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/navigation-menu"

import { HomeIcon, Ticket, BookOpen, CircleHelpIcon, CircleIcon, List, Scroll, User, Settings, LogOut } from "lucide-react"

/* Scrolling interno apenas para a Home */
const scrollToSection = (id: string) => {
  // Se estiver na Home page, faz scroll direto
  if (window.location.pathname === "/") {
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" })
  } 
  // Se estiver noutra página, redireciona com hash
  else {
    window.location.href = `/#${id}`
  }
}



/* SHADCN LIST ITEM */
const ListItem = React.forwardRef<any, any>(
  ({ className, title, children, ...props }, ref) => (
    <li>
      <NavigationMenuLink asChild>
        <button
          ref={ref}
          className={`block w-full text-left select-none space-y-1 rounded-md p-3 
            leading-none outline-none transition-colors hover:bg-orange-100 hover:text-orange-700 ${className}`}
          {...props}
        >
          <div className="text-sm font-medium leading-none">{title}</div>
          <p className="line-clamp-2 text-sm text-muted-foreground leading-snug">
            {children}
          </p>
        </button>
      </NavigationMenuLink>
    </li>
  )
)
ListItem.displayName = "ListItem"

/* ---------------------------- NAVIGATION MENU ---------------------------- */
export function NavigationMenuDemo() {
  return (
    <div className="w-full flex items-center justify-between px-10 py-3">

      {/* LOGO */}
      <Link to="/" className="flex items-center group">
        <motion.img
          src={logo}
          alt="QuickDesk Logo"
          className="h-8 ml-23 scale-700 w-auto object-contain transform transition-transform duration-200 group-hover:scale-650"
        />
      </Link>

      {/* MENU CENTRAL */}
      <div className="flex-1 flex justify-center">
        <NavigationMenu className="z-50">
          <NavigationMenuList className="flex gap-3">

            {/* HOME DROPDOWN */}
            <NavigationMenuItem>
              <NavigationMenuTrigger className="text-sm flex gap-2">
                <HomeIcon className="w-4 h-4" /> Home
              </NavigationMenuTrigger>

              <NavigationMenuContent align="start" side="bottom" sideOffset={8} className="bg-gray-300" >
                <ul className="grid w-[380px] gap-3 p-4 shadow-lg rounded-md md:w-[500px] md:grid-cols-2">
                  
                  <ListItem title="Home" onClick={() => scrollToSection("top")}>
                    Go to the beginning of the homepage.
                  </ListItem>

                  <ListItem title="Partners" onClick={() => scrollToSection("partners")}>
                    Meet our global technology partners.
                  </ListItem>

                  <ListItem title="Features" onClick={() => scrollToSection("features")}>
                    Discover QuickDesk capabilities.
                  </ListItem>

                  <ListItem title="Contact" onClick={() => scrollToSection("footer")}>
                    Get in touch with our team.
                  </ListItem>

                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>

            {/* MY TICKETS */}
            <NavigationMenuItem>
              <NavigationMenuTrigger className="text-sm">
                <Ticket className="h-4 w-4 mr-2" />
                My Tickets
              </NavigationMenuTrigger>

              <NavigationMenuContent align="start" side="bottom" sideOffset={8} className="bg-gray-300">
                <ul className="grid w-[350px] gap-3 p-4 shadow-lg rounded-md md:w-[450px] md:grid-cols-2">

                  {/* Ticket Stats */}
                  <NavigationMenuLink asChild>
                    <Link
                      to="/tickets/myTickets"
                      className="p-3 hover:bg-orange-100 hover:text-orange-700 rounded-md flex items-center gap-2"
                    >
                      <ChartAreaIcon size={20} className="text-black" />
                      Ticket Stats
                    </Link>
                  </NavigationMenuLink>

                  {/* Ticket List */}
                  <NavigationMenuLink asChild>
                    <Link
                      to="/tickets/myTickets#table"
                      className="p-3 hover:bg-orange-100  hover:text-orange-700 rounded-md flex items-center gap-2"
                    >
                      <List className="w-4 h-4 text-orange-600" />
                      Tickets List
                    </Link>
                  </NavigationMenuLink>

                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>


            {/* SERVICES */}
            <NavigationMenuItem>
              <NavigationMenuTrigger className="text-sm">
                <BookOpen className="w-4 h-4 mr-2" /> Services
              </NavigationMenuTrigger>

              <NavigationMenuContent side="bottom" align="start" sideOffset={8} className="bg-gray-300">
                <ul className="grid w-[300px] gap-3 p-4 shadow-lg rounded-md">
                  <NavigationMenuLink asChild>
                    <Link
                      to="/services/indexServices"
                      className="p-3 hover:bg-orange-100  hover:text-orange-700 rounded-md flex items-center gap-2"
                    >
                      <Scroll />
                      All Services
                    </Link>
                  </NavigationMenuLink>
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>


            {/* WITH ICON */}
            <NavigationMenuItem>
              <NavigationMenuTrigger className="text-sm">With Icon</NavigationMenuTrigger>

              <NavigationMenuContent side="bottom" align="start" sideOffset={8} className="bg-gray-300">
                <ul className="grid w-[350px] gap-3 p-4 shadow-lg rounded-md">

                  <NavigationMenuLink asChild>
                    <Link to="/" className="flex gap-2 items-center p-3 hover:bg-orange-100  hover:text-orange-700 rounded-md">
                      <HomeIcon className="w-4 h-4" /> About Us
                    </Link>
                  </NavigationMenuLink>
                  <NavigationMenuLink asChild>
                    <Link to="/tickets/myTickets" className="flex gap-2 items-center p-3 hover:bg-orange-100  hover:text-orange-700 rounded-md">
                      <Ticket className="w-4 h-4" /> My Tickets
                    </Link>
                  </NavigationMenuLink>
                  <NavigationMenuLink asChild>
                    <Link to="/services/indexServices" className="flex gap-2 items-center p-3 hover:bg-orange-100  hover:text-orange-700 rounded-md">
                      <BookOpen className="w-4 h-4" /> Services
                    </Link>
                  </NavigationMenuLink>
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </div>

      {/* NOTIFICAÇÕES - DIREITA */}
      <div className="relative flex items-center justify-end w-[120px]">
        <Button variant="ghost" size="lg" className="text-orange" asChild>
          <NotificationDropdown />
        </Button>
      </div>

      {/* AVATAR — DIREITA */}
      <div className="relative flex items-center justify-end w-[60px]">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="rounded-full outline-none focus:outline-none">
              <div className="rounded-full overflow-hidden border border-gray-300 shadow">
                <motion.div
                  whileHover={{ scale: 1.08 }}
                  transition={{ type: "spring", stiffness: 250 }}
                >
                  <Avatar className="h-10 w-10">
                    <AvatarImage
                      src="https://github.com/shadcn.png"
                      alt="@user"
                      className="object-cover"
                    />
                  </Avatar>
                </motion.div>
              </div>
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            align="end"
            side="bottom"
            sideOffset={6}
            className="w-48 bg-gray-300 shadow-lg border rounded-md"
          >
            <DropdownMenuItem className="gap-2">
              <User className="h-4 w-4" /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2">
              <Settings className="h-4 w-4" /> Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-red-600 gap-2">
              <LogOut className="h-4 w-4" /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
