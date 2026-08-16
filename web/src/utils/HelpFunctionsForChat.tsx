import { ImageOff, RefreshCw } from "lucide-react"
import { useEffect, useState, useRef, useCallback } from "react"
import type { UserRolesType } from "@/types/types"

export const ROLE_LABELS: Record<keyof UserRolesType, string> = {
  ORG_ADMIN: "Admin",
  ORG_WORKER: "Support",
  USER: "User",
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

export function getAvatarColor(name: string): string {
  const colors = [
    "bg-orange-500", "bg-blue-500", "bg-emerald-500", "bg-violet-500",
    "bg-rose-500", "bg-amber-500", "bg-cyan-500", "bg-indigo-500",
  ]
  return colors[name.charCodeAt(0) % colors.length]
}

export function formatTime(date: string): string {
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return "--:--"
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
}

export function formatRelativeTime(date: string): string {
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return "invalid date"

  const diffMs = Date.now() - d.getTime()
  if (diffMs < 0) return "in the future"

  const minute = 60 * 1000
  const hour = 60 * minute
  const day = 24 * hour
  const month = 30 * day
  const year = 365 * day

  if (diffMs < minute) return "just now"

  if (diffMs < hour) {
    const mins = Math.floor(diffMs / minute)
    return `${mins} min ago`
  }

  if (diffMs < day) {
    const hours = Math.floor(diffMs / hour)
    return `${hours} h ago`
  }

  if (diffMs < month) {
    const days = Math.floor(diffMs / day)
    if (days === 1) return "yesterday"
    return `${days} days ago`
  }

  if (diffMs < year) {
    const months = Math.floor(diffMs / month)
    return months === 1 ? "1 month ago" : `${months} months ago`
  }

  const years = Math.floor(diffMs / year)
  return years === 1 ? "1 year ago" : `${years} years ago`
}

export function isSameDay(a: string, b: string): boolean {
  const da = new Date(a)
  const db = new Date(b)
  return da.getFullYear() === db.getFullYear()
    && da.getMonth() === db.getMonth()
    && da.getDate() === db.getDate()
}

export function formatDaySeparator(date: string): string {
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (isSameDay(date, today.toISOString())) return "Today"
  if (isSameDay(date, yesterday.toISOString())) return "Yesterday"
  return new Date(date).toLocaleDateString("en-US", { day: "2-digit", month: "long", year: "numeric" })
}

export function ChatImage({
  src,
  alt,
  className,
  onClick,
}: {
  src: string
  alt: string
  className?: string
  onClick?: (e: React.MouseEvent) => void
}) {
  const [status, setStatus] = useState<"idle" | "loading" | "loaded" | "error">("idle")
  const [retryCount, setRetryCount] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStatus((s) => (s === "idle" ? "loading" : s))
          observer.disconnect()
        }
      },
      { rootMargin: "200px" }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    setStatus("idle")
    setRetryCount(0)
  }, [src])

  useEffect(() => {
    if (status !== "error" || retryCount >= 1) return
    const timer = setTimeout(() => {
      setRetryCount(1)
      setStatus("loading")
    }, 3000)
    return () => clearTimeout(timer)
  }, [status, retryCount])

  const imgSrc = retryCount > 0 ? `${src}${src.includes("?") ? "&" : "?"}r=${retryCount}` : src

  const handleRetry = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    setStatus("loading")
    setRetryCount((c) => c + 1)
  }, [])

  return (
    <div ref={containerRef} className="relative">
      {(status === "idle" || status === "loading") && (
        <div className={`flex items-center justify-center bg-gray-100 rounded animate-pulse ${className}`} style={{ minHeight: 120 }}>
          <svg className="w-6 h-6 text-gray-300 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
        </div>
      )}
      {status === "error" && retryCount >= 1 && (
        <div className={`flex flex-col items-center justify-center gap-2 bg-gray-100 rounded p-4 ${className}`} style={{ minHeight: 120 }}>
          <ImageOff className="w-8 h-8 text-gray-400" />
          <span className="text-xs text-gray-500">Failed to load image</span>
          <button
            onClick={handleRetry}
            className="flex items-center gap-1 text-xs text-orange-600 hover:text-orange-700 transition-colors"
          >
            <RefreshCw className="w-3 h-3" /> Retry
          </button>
        </div>
      )}
      {status === "loading" && (
        <img
          src={imgSrc}
          alt={alt}
          className="hidden"
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("error")}
        />
      )}
      {status === "loaded" && (
        <img
          src={imgSrc}
          alt={alt}
          className={className}
          onClick={onClick}
        />
      )}
    </div>
  )
}
