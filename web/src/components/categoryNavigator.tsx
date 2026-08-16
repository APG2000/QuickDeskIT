import * as LucideIcons from "lucide-react"
import { useNavigate } from "@tanstack/react-router"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { ArrowBigLeft, ChevronRight } from "lucide-react"
import { useState, useEffect, useRef, useCallback, Fragment } from "react"
import { useIsMobile } from "@/hooks/use-mobile"
import type { LeafWithContext } from "@/routes/services/indexServices"

export interface Category {
  id: number
  serviceID: number
  parentID?: number | null
  name: string
  description?: string | null
  icon?: string | null
  color?: string | null
  children?: Category[]
}

interface ServiceData {
  id: number
  organizationID: number
  name: string
  description?: string | null
  icon?: string | null
  color?: string | null
  createdAt: string
  children: Category[]
}

interface CategoryNavigatorProps {
  readonly path: Category[]
  readonly setPath: (path: Category[]) => void
  readonly serviceData: ServiceData | null
  readonly searchTerm?: string
  readonly globalLeaves?: LeafWithContext[]
}

function searchLeaves(categories: Category[], term: string): Category[] {
  const results: Category[] = []
  const lower = term.toLowerCase()
  const seen = new Set<string>()

  function recurse(cats: Category[]) {
    for (const cat of cats) {
      const isLeaf = !cat.children || cat.children.length === 0
      const matches =
        cat.name.toLowerCase().includes(lower) ||
        (cat.description?.toLowerCase().includes(lower) ?? false)
      if (isLeaf && matches) {
        const uid = `${cat.id}-${cat.serviceID}`
        if (!seen.has(uid)) { seen.add(uid); results.push(cat) }
      }
      if (cat.children?.length) recurse(cat.children)
    }
  }

  recurse(categories)
  return results
}

function searchNonLeaves(categories: Category[], term: string): Category[] {
  const results: Category[] = []
  const lower = term.toLowerCase()
  const seen = new Set<string>()

  function recurse(cats: Category[]) {
    for (const cat of cats) {
      const isLeaf = !cat.children || cat.children.length === 0
      const matches =
        cat.name.toLowerCase().includes(lower) ||
        (cat.description?.toLowerCase().includes(lower) ?? false)
      if (!isLeaf && matches) {
        const uid = `${cat.id}-${cat.serviceID}`
        if (!seen.has(uid)) { seen.add(uid); results.push(cat) }
      }
      if (cat.children?.length) recurse(cat.children)
    }
  }

  recurse(categories)
  return results
}

const CategoryNavigator = ({
  path,
  setPath,
  serviceData,
  searchTerm = "",
  globalLeaves,
}: CategoryNavigatorProps) => {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isGlobalSearch = !!globalLeaves
  const isSearching = searchTerm.trim().length > 0
  const currentCategory = path.at(-1)

  const leaves    = isSearching && serviceData && !isGlobalSearch ? searchLeaves(serviceData.children, searchTerm)    : []
  const nonLeaves = isSearching && serviceData && !isGlobalSearch ? searchNonLeaves(serviceData.children, searchTerm) : []
  const hasLeaves = leaves.length > 0

  const childrenToDisplay: Category[] = isGlobalSearch
    ? globalLeaves
    : isSearching
      ? (hasLeaves ? leaves : nonLeaves)
      : (currentCategory?.children ?? serviceData?.children ?? [])

  const selectIndex = useCallback((updater: (prev: number | null) => number | null) => {
    setSelectedIndex(updater)
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current)
    hideTimeoutRef.current = setTimeout(() => setSelectedIndex(null), 3000)
  }, [])

  const handleSelect = (category: Category) => {
    const alreadyInPath = path.some((p) => p.id === category.id)
    if (alreadyInPath || currentCategory?.id === category.id) return
    if (category.children?.length) setPath([...path, category])
  }

  const handleBack = () => setPath(path.slice(0, -1))

  const handleRequest = (category: Category) => {
    navigate({
      to: "/tickets/createTicket",
      search: { categoryId: category.id },
      state: { category },
    })
  }

  useEffect(() => { setSelectedIndex(null) }, [currentCategory, isSearching])

  useEffect(() => {
    document.getElementById(`card-${selectedIndex}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [selectedIndex])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null
      const tag = activeEl?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA" || activeEl?.getAttribute("contenteditable") === "true") return
      if (!childrenToDisplay.length) return

      const cols = window.matchMedia("(min-width: 1024px)").matches ? 3
                 : window.matchMedia("(min-width: 640px)").matches  ? 2 : 1

      switch (e.key) {
        case "ArrowRight":
          e.preventDefault()
          selectIndex((prev) => prev === null ? 0 : Math.min(prev + 1, childrenToDisplay.length - 1))
          break
        case "ArrowLeft":
          e.preventDefault()
          selectIndex((prev) => prev === null ? 0 : Math.max(prev - 1, 0))
          break
        case "ArrowDown":
          e.preventDefault()
          selectIndex((prev) => prev === null ? 0 : Math.min(prev + cols, childrenToDisplay.length - 1))
          break
        case "ArrowUp":
          e.preventDefault()
          selectIndex((prev) => prev === null ? 0 : Math.max(prev - cols, 0))
          break
        case "Enter": {
          if (selectedIndex === null) return
          const selected = childrenToDisplay[selectedIndex]
          if (!selected) return
          selected.children?.length ? handleSelect(selected) : handleRequest(selected)
          break
        }
        case "Backspace":
          if (!isSearching && path.length > 0) handleBack()
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [selectedIndex, childrenToDisplay, path, selectIndex, isSearching])

  if (!serviceData && !isGlobalSearch) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <p className="text-foreground font-light">No service data available</p>
      </div>
    )
  }

  const gridKey = isGlobalSearch
    ? "global-search"
    : isSearching
      ? `search-${hasLeaves ? "leaves" : "nonleaves"}`
      : (currentCategory?.id ?? "root")

  return (
    <div className={isMobile ? "py-4 " : "py-2"}>
      <div className="flex flex-col items-start">

        {!isSearching && !isGlobalSearch && !isMobile && (
          <div className="flex flex-row items-center gap-2 mb-10">
            {path.length > 0 && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleBack}
                className="text-orange-600 mb-4 font-medium"
              >
                <ArrowBigLeft className="inline-block mr-2" aria-label="Return to previous category" />
              </motion.button>
            )}
            <div className="flex flex-col">
              <motion.h2
                key={currentCategory?.id}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="text-2xl font-bold mb-2"
              >
                {currentCategory?.name}
              </motion.h2>
              <motion.p
                key={`desc-${currentCategory?.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="text-foreground mb-6"
              >
                {currentCategory?.description}
              </motion.p>
            </div>
          </div>
        )}


        {/* Grid */}
        <AnimatePresence mode="wait">
          <motion.div
            key={String(gridKey)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className={
              isMobile
                ? "grid grid-cols-1 gap-10 items-stretch w-full"
                : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-20 items-stretch w-full"
            }
          >
            {childrenToDisplay.map((cat, index) => {
              const IconComponent =
                (cat.icon && (LucideIcons[cat.icon as keyof typeof LucideIcons] as React.ComponentType<{ className?: string }>)) ||
                LucideIcons.HelpCircle
              const isLeaf = !cat.children || cat.children.length === 0
              const uniqueKey = `${gridKey}-${cat.id}-${cat.serviceID}-${index}`

              const breadcrumb = isGlobalSearch ? (cat as LeafWithContext)._breadcrumb : null
              const parentCrumbs = breadcrumb ? breadcrumb.slice(0, -1) : null

              return (
                <div
                  key={uniqueKey}
                  id={`card-${index}`}
                  className={`relative h-full ${!isLeaf ? "card-stack-wrap will-change-transform" : ""}`}
                >
                  <motion.div
                    onClick={() => isLeaf ? handleRequest(cat) : handleSelect(cat)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        isLeaf ? handleRequest(cat) : handleSelect(cat)
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    whileHover={isLeaf
                      ? { scale: 1.03, boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }
                      : { boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }
                    }
                    whileTap={{ scale: 0.97 }}
                    className={
                      isMobile
                        ? `card-main group relative z-10 flex h-full flex-col rounded-2xl border bg-background p-5 shadow-md cursor-pointer hover:border-orange-500 ${selectedIndex === index ? "border-orange-500 ring-2 ring-orange-500" : ""}`
                        : `card-main group relative z-10 flex h-full min-h-[100px] flex-col rounded-xl border bg-background p-6 shadow-2xl cursor-pointer hover:border-orange-500 ${selectedIndex === index ? "border-orange-500 ring-2 ring-orange-500" : ""}`
                    }
                  >
                    {/* Breadcrumb (global search only) */}
                    {parentCrumbs && parentCrumbs.length > 0 && (() => {
                      const MAX = 4
                      const tooLong = parentCrumbs.length > MAX
                      const displayed: (string | null)[] = tooLong
                        ? [...parentCrumbs.slice(0, MAX), null]
                        : parentCrumbs

                      return (
                        <div className="flex items-center flex-wrap gap-1 mb-4 text-xs">
                          {displayed.map((crumb, i) => (
                            <Fragment key={i}>
                              {i > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />}
                              {crumb === null ? (
                                <span className="text-muted-foreground">···</span>
                              ) : (
                                <span className={i === 0 ? "font-semibold text-orange-500" : "font-medium text-muted-foreground"}>
                                  {crumb}
                                </span>
                              )}
                            </Fragment>
                          ))}
                        </div>
                      )
                    })()}

                    {/* Icon */}
                    <motion.div
                      className={isMobile ? "flex justify-center mb-3" : "flex justify-center mb-4"}
                      whileHover={{ rotate: 5 }}
                      transition={{ type: "spring", stiffness: 200 }}
                    >
                      <IconComponent className={isMobile
                        ? `${cat.color || "text-orange-600"} h-10 w-10`
                        : `${cat.color || "text-orange-600"} h-10 w-10`}
                      />
                    </motion.div>

                    {/* Name & description */}
                    <h3 className={isMobile
                      ? "text-base font-bold text-center mb-1 leading-snug"
                      : "text-lg font-bold text-center mb-1"}
                    >
                      {cat.name}
                    </h3>
                    <p className={isMobile
                      ? "text-sm text-foreground font-light text-center mb-4 leading-relaxed"
                      : "text-sm text-foreground font-light text-center mb-4 min-h-12"}
                    >
                      {cat.description || "No description available"}
                    </p>

                    {/* Request button (leaves only) */}
                    {isLeaf && (
                      <div className="flex justify-center mt-auto w-full">
                        <Button
                          size={isMobile ? "sm" : "sm"}
                          className={
                            isMobile
                              ? "w-full bg-orange-600 hover:bg-orange-700 text-white transition-all pointer-events-none font-bold rounded-full py-2 text-sm"
                              : "bg-orange-600 hover:bg-orange-700 text-white transition-all pointer-events-none"
                          }
                          tabIndex={-1}
                        >
                          Request Service
                        </Button>
                      </div>
                    )}
                  </motion.div>
                </div>
              )
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

export default CategoryNavigator