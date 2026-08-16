import { useState, Fragment, useEffect, useCallback, useRef } from "react"
import { useIsMobile } from "@/hooks/use-mobile"
import { createFileRoute } from "@tanstack/react-router"
import CategoryNavigator from "@/components/categoryNavigator"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import * as LucideIcons from "lucide-react"
import { motion } from "framer-motion"
import { ServicesCatalog } from "@/Services/ServicesCatalog"
import type { Service, Category } from "@/types/types"
import { useQuery } from "@tanstack/react-query"
import CatalogSearchBar from "@/components/SearchBar/CatalogSearchBar"

export const Route = createFileRoute("/services/indexServices")({
  component: ServicesPage,
})

export type LeafWithContext = Category & {
  _breadcrumb: string[]
}

function serviceMatchesTerm(service: Service, term: string): boolean {
  const lower = term.toLowerCase()

  const selfMatch =
    service.name.toLowerCase().includes(lower) ||
    (service.description?.toLowerCase().includes(lower) ?? false)

  function hasMatch(cats: Category[]): boolean {
    for (const cat of cats) {
      const matches =
        cat.name.toLowerCase().includes(lower) ||
        (cat.description?.toLowerCase().includes(lower) ?? false)
      if (matches) return true
      if (cat.children?.length && hasMatch(cat.children)) return true
    }
    return false
  }

  return selfMatch || hasMatch(service.children)
}

function searchLeavesGlobal(services: Service[], term: string): LeafWithContext[] {
  const results: LeafWithContext[] = []
  const lower = term.toLowerCase()
  const seen = new Set<string>()

  function recurse(cats: Category[], breadcrumb: string[]) {
    for (const cat of cats) {
      const currentBreadcrumb = [...breadcrumb, cat.name]
      const isLeaf = !cat.children || cat.children.length === 0
      const matches =
        cat.name.toLowerCase().includes(lower) ||
        (cat.description?.toLowerCase().includes(lower) ?? false)

      if (isLeaf && matches) {
        const uid = `${cat.id}-${cat.serviceID}`
        if (!seen.has(uid)) {
          seen.add(uid)
          results.push({ ...cat, _breadcrumb: currentBreadcrumb })
        }
      }

      if (cat.children?.length) recurse(cat.children, currentBreadcrumb)
    }
  }

  for (const s of services) recurse(s.children, [s.name])
  return results
}

function ServicesPage() {
  const isMobile = useIsMobile()
  const [path, setPath] = useState<Category[]>([])
  const [selectedService, setSelectedService] = useState<Service | null>(null)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [searchTerm, setSearchTerm] = useState("")

  const selectIndex = useCallback((updater: (prev: number | null) => number | null) => {
    setSelectedIndex(updater)
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current)
    hideTimeoutRef.current = setTimeout(() => setSelectedIndex(null), 3000)
  }, [])

  const clearIndex = useCallback(() => {
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current)
    setSelectedIndex(null)
  }, [])

  const {
    data: services = [],
    isLoading,
    isError,
  } = useQuery<Service[], Error>({
    queryKey: ["services"],
    queryFn: ServicesCatalog,
  })

  useEffect(() => {
    if (searchTerm) {
      setSelectedService(null)
      setPath([])
      clearIndex()
    }
  }, [searchTerm])

  const handleServiceClick = useCallback((service: Service) => {
    clearIndex()
    setSearchTerm("")
    setSelectedService(service)
    setPath([])
  }, [])

  const handleBackToServices = () => {
    setSelectedService(null)
    setPath([])
    setSearchTerm("")
    clearIndex()
  }

  useEffect(() => {
    if (selectedService || searchTerm) return
    if (!services.length) return

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null
      const tag = activeEl?.tagName
      const isTyping =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        activeEl?.getAttribute("contenteditable") === "true"
      if (isTyping) return

      const cols = window.matchMedia("(min-width: 1024px)").matches ? 3
                 : window.matchMedia("(min-width: 640px)").matches  ? 2 : 1

      switch (e.key) {
        case "ArrowRight":
          e.preventDefault()
          selectIndex((prev) => prev === null ? 0 : Math.min(prev + 1, services.length - 1))
          break
        case "ArrowLeft":
          e.preventDefault()
          selectIndex((prev) => prev === null ? 0 : Math.max(prev - 1, 0))
          break
        case "ArrowDown":
          e.preventDefault()
          selectIndex((prev) => prev === null ? 0 : Math.min(prev + cols, services.length - 1))
          break
        case "ArrowUp":
          e.preventDefault()
          selectIndex((prev) => prev === null ? 0 : Math.max(prev - cols, 0))
          break
        case "Enter": {
          if (selectedIndex === null) return
          const selected = services[selectedIndex]
          if (!selected) return
          handleServiceClick(selected)
          break
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [selectedService, searchTerm, services, selectedIndex])

  useEffect(() => {
    document.getElementById(`root-card-${selectedIndex}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [selectedIndex])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-orange-600 border-r-transparent mb-4" />
          <p className="text-foreground text-2xl">Loading services...</p>
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="bg-white dark:bg-zinc-900   rounded-2xl shadow-xl p-8 flex flex-col items-center max-w-md mx-auto">
          <div className="mb-4">
            <LucideIcons.AlertTriangle className="h-12 w-12 text-orange-500" />
          </div>
          <h2 className="text-2xl font-bold text-orange-600 mb-2 text-center">Error loading services</h2>
          <p className="text-foreground text-center mb-2">There was a problem trying to load the services. Please try again later.</p>
          <p className="text-sm text-zinc-400 text-center">If the problem persists, please contact support.</p>
        </div>
      </div>
    )
  }
  if (services.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="bg-white dark:bg-zinc-900   rounded-2xl shadow-xl p-8 flex flex-col items-center max-w-md mx-auto">
          <div className="mb-4">
            <LucideIcons.AlertTriangle className="h-12 w-12 text-orange-500" />
          </div>
          <h2 className="text-2xl font-bold text-orange-600 mb-2 text-center">No services found</h2>
          <p className="text-foreground text-center mb-2">There are no services available at the moment. Please try again later.</p>
        </div>
      </div>
    )
  }

  const globalLeaves = searchTerm && !selectedService
    ? searchLeavesGlobal(services, searchTerm)
    : []

  return (
    <main className={isMobile
      ? "mt-20 min-h-screen flex flex-col items-center py-2 px-4"
      : "mt-10 min-h-screen flex flex-col items-center py-5"
    }>
      {/* Header */}
      <motion.section
        initial={{ opacity: 0, x: "-100vw" }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        className={isMobile ? "w-full text-center mt-4 px-2" : "w-full text-center mt-16 px-4"}
      >
        <motion.h1
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.1 }}
          className={isMobile
            ? "text-3xl font-bold mb-3 leading-tight"
            : "text-4xl md:text-5xl font-bold mb-4 leading-tight"}
        >
          How can we <span className="text-orange-600">Help You?</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1 }}
          className={isMobile
            ? "font-light text-base max-w-xs mx-auto leading-relaxed text-foreground"
            : "font-light text-2xl max-w-2xl mx-auto leading-relaxed text-foreground"}
        >
          Browse our service catalog and submit a request in seconds!
        </motion.p>
      </motion.section>

      <section className={isMobile ? "w-full px-0 py-4" : "w-full max-w-6xl  py-20"}>
        <div className={isMobile ? "w-full flex justify-center mb-4" : "w-full flex justify-center mb-8"}>
          <div className={isMobile ? "w-full" : "w-full"}>
            <CatalogSearchBar searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
          </div>
        </div>

        {/* Selected service navigation */}
        {selectedService && (
          <div className="py-4">
            <Breadcrumb className={`flex items-center ${isMobile ? "mb-5 w-full overflow-x-auto scrollbar-none" : "mb-0"}`}>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <button
                      onClick={handleBackToServices}
                      className={isMobile
                        ? "flex items-center font-bold text-sm text-foreground h-8 rounded-full px-2 py-1 hover:brightness-95 cursor-pointer"
                        : "flex items-center font-bold text-xl text-foreground h-12 rounded-full px-4 py-2 hover:brightness-95 cursor-pointer"
                      }
                    >
                      Services
                    </button>
                  </BreadcrumbLink>
                </BreadcrumbItem>

                <BreadcrumbSeparator />

                <BreadcrumbItem>
                  {path.length === 0 ? (
                    <BreadcrumbPage className={isMobile
                      ? "flex items-center text-sm font-bold text-foreground h-8 rounded-full px-2 py-1"
                      : "flex items-center text-xl font-bold text-foreground h-12 rounded-full px-4 py-2"
                    }>
                      {selectedService.name}
                    </BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink asChild>
                      <button
                        onClick={() => setPath([])}
                        className={isMobile
                          ? "flex items-center text-foreground text-sm h-8 rounded-full px-2 py-1 cursor-pointer font-bold"
                          : "flex items-center text-foreground text-xl h-12 rounded-full px-4 py-2 cursor-pointer font-bold"
                        }
                      >
                        {selectedService.name}
                      </button>
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>

                {path.map((category, index) => (
                  <Fragment key={category.id}>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      {index === path.length - 1 ? (
                        <BreadcrumbPage className={isMobile
                          ? "flex items-center text-sm font-bold h-8 rounded-full px-2 py-1"
                          : "flex items-center text-xl font-light h-12 rounded-full px-4 py-2"
                        }>
                          {category.name}
                        </BreadcrumbPage>
                      ) : (
                        <BreadcrumbLink asChild>
                          <button
                            onClick={() => setPath(path.slice(0, index + 1))}
                            className={isMobile
                              ? "flex items-center font-bold text-sm h-8 rounded-full px-2 py-1 text-foreground cursor-pointer"
                              : "flex items-center font-bold text-xl h-12 rounded-full px-4 py-2 text-foreground cursor-pointer"
                            }
                          >
                            {category.name}
                          </button>
                        </BreadcrumbLink>
                      )}
                    </BreadcrumbItem>
                  </Fragment>
                ))}
              </BreadcrumbList>
            </Breadcrumb>

            <CategoryNavigator
              path={path}
              setPath={setPath}
              serviceData={selectedService}
              searchTerm={searchTerm}
            />
          </div>
        )}

        {/* Global search mode */}
        {searchTerm && !selectedService && (() => {
          const hasLeaves = globalLeaves.length > 0
          const relatedServices = services.filter((s) => serviceMatchesTerm(s, searchTerm))
          const hasRelated = relatedServices.length > 0

          if (hasLeaves) {
            return (
              <div className="flex flex-col gap-4 mt-4">
                <p className={isMobile ? "text-sm text-foreground font-light px-1" : "text-sm text-foreground font-light px-1"}>
                  {globalLeaves.length} result{globalLeaves.length !== 1 ? "s" : ""} for{" "}
                  <span className="font-semibold">"{searchTerm}"</span>
                </p>
                <CategoryNavigator
                  path={[]}
                  setPath={setPath}
                  serviceData={null}
                  searchTerm={searchTerm}
                  globalLeaves={globalLeaves}
                />
              </div>
            )
          }

          if (hasRelated) {
            return (
              <div className="flex flex-col gap-6 mt-4">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={isMobile
                    ? "flex flex-col items-center justify-center py-6 px-4 bg-background rounded-2xl border-2 border-dashed border-orange-200"
                    : "flex flex-col items-center justify-center py-8 px-6 bg-background rounded-2xl border-2 border-dashed border-orange-200"
                  }
                >
                  <LucideIcons.SearchX className={isMobile ? "h-10 w-10 text-orange-300 mb-3" : "h-12 w-12 text-orange-300 mb-3"} />
                  <h3 className={isMobile ? "text-base font-bold mb-1 text-center" : "text-base font-bold mb-1 text-center"}>
                    No direct service found for "{searchTerm}"
                  </h3>
                  <p className={isMobile ? "text-foreground font-light text-center text-sm" : "text-foreground font-light text-center max-w-md text-sm"}>
                    We couldn't find any request option with that term. Maybe you want to browse the related services below.
                  </p>
                </motion.div>

                <p className="text-xl font-semibold text-orange-600 uppercase tracking-wide px-1">
                  You might find what you're looking for here
                </p>

                <div className={isMobile ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8"}>
                  {relatedServices.map((service, index) => {
                    const Icon =
                      (service.icon && (LucideIcons[service.icon as keyof typeof LucideIcons] as React.ComponentType<{ className?: string }>)) ||
                      LucideIcons.HelpCircle

                    return (
                      <motion.div
                        key={service.id}
                        id={`root-card-${index}`}
                        role="button"
                        aria-label={`Open ${service.name}`}
                        onClick={() => handleServiceClick(service)}
                        whileHover={{ scale: 1.03, boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}
                        whileTap={{ scale: 0.98 }}
                        className={isMobile
                          ? "group p-5 rounded-2xl shadow-md cursor-pointer border hover:border-orange-500"
                          : "group p-6 rounded-xl shadow-2xl cursor-pointer border hover:border-orange-500 hover:shadow-xl"
                        }
                      >
                        <motion.div
                          className="flex justify-center mb-3"
                          whileHover={{ rotate: 5 }}
                          transition={{ type: "spring", stiffness: 200 }}
                        >
                          <Icon className={isMobile
                            ? `${service.color || "text-orange-600"} h-10 w-10`
                            : `${service.color || "text-orange-600"} h-12 w-12`}
                          />
                        </motion.div>
                        <h3 className={isMobile ? "text-base font-bold text-center mb-1" : "text-xl font-bold text-center mb-2"}>
                          {service.name}
                        </h3>
                        <p className={isMobile ? "text-sm text-foreground font-light text-center" : "text-sm text-foreground font-light text-center"}>
                          {service.description || "No description available"}
                        </p>
                      </motion.div>
                    )
                  })}
                </div>
              </div>
            )
          }

          return (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center mt-8 py-20 px-6 bg-background rounded-2xl border-2 border-dashed border-orange-200"
            >
              <div className="relative mb-6">
                <LucideIcons.Package className="h-20 w-20 text-orange-300" />
                <LucideIcons.Search className="h-8 w-8 text-orange-500 absolute -bottom-1 -right-1 bg-white rounded-full p-1" />
              </div>
              <h3 className="text-xl font-bold mb-2">No results found</h3>
              <p className="text-foreground font-light text-center max-w-md">
                We couldn't find services for "{searchTerm}". Try a different term.
              </p>
            </motion.div>
          )
        })()}

        {/* Root grid */}
        {!searchTerm && !selectedService && (
          <div className={isMobile
            ? "py-6 grid grid-cols-1 gap-4 mt-4"
            : "py-20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-20 mt-8"
          }>
            {services.map((service, index) => {
              const isSelected = index === selectedIndex
              const Icon =
                (service.icon && (LucideIcons[service.icon as keyof typeof LucideIcons] as React.ComponentType<{ className?: string }>)) ||
                LucideIcons.HelpCircle

              return (
                <motion.div
                  key={service.id}
                  id={`root-card-${index}`}
                  tabIndex={0}
                  role="button"
                  onClick={() => handleServiceClick(service)}
                  whileHover={{ scale: 1.03, boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}
                  whileTap={{ scale: 0.98 }}
                  className={isMobile
                    ? `group p-5  rounded-2xl shadow-md cursor-pointer border hover:border-orange-500 ${isSelected ? "border-orange-500 ring-2 ring-orange-500" : ""}`
                    : `group p-6 rounded-xl shadow-xl cursor-pointer border hover:border-orange-500 ${isSelected ? "border-orange-500 ring-2 ring-orange-500" : ""}`
                  }
                >
                  <div className={isMobile ? "flex justify-center mb-3" : "flex justify-center mb-4"}>
                    <Icon className={isMobile
                      ? `${service.color || "text-orange-600"} h-10 w-10`
                      : `${service.color || "text-orange-600"} h-12 w-12`}
                    />
                  </div>
                  <h3 className={isMobile ? "text-base font-bold text-center mb-1" : "text-xl font-bold text-center mb-2"}>
                    {service.name}
                  </h3>
                  <p className={isMobile ? "text-sm text-foreground font-light text-center" : "text-sm text-center"}>
                    {service.description || "No description available"}
                  </p>
                </motion.div>
              )
            })}
          </div>
        )}
      </section>
    </main>
  )
}

export default ServicesPage