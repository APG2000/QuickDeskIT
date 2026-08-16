import { useState, useRef, useEffect } from "react"
import { useIsMobile } from "@/hooks/use-mobile"
import { Info, X, Send, ArrowLeft, Ticket, Calendar, User, Tag, Layers } from "lucide-react"
import { useNavigate } from "@tanstack/react-router"
import { getStatusConfig, getPriorityConfig } from "@/consts/ticketColorsConfig"
import { toPascalCase } from "@/utils/camelCase"
import { type TicketFromAPI } from "@/Services/TicketService"
import { motion, AnimatePresence } from "framer-motion"

interface TicketDetailMobileProps {
  ticket: TicketFromAPI
  messages: ChatMessage[]
  onSendMessage: (text: string) => void
  ticketHistory?: HistoryEvent[]
  backPath?: string
}

export interface ChatMessage {
  id: number | string
  senderName: string
  senderRole: string
  content: string
  createdAt: string
  isOwn?: boolean
}

export interface HistoryEvent {
  id: number | string
  event: string
  description?: string
  createdAt: string
  actorName?: string
}

// ─── Info Modal ────────────────────────────────────────────────────────────────
function TicketInfoModal({
  ticket,
  history,
  onClose,
}: {
  ticket: TicketFromAPI
  history: HistoryEvent[]
  onClose: () => void
}) {
  const statusConfig = getStatusConfig(ticket.ticketStatus)
  const priorityConfig = getPriorityConfig(ticket.ticketPriority)

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col justify-end"
        onClick={onClose}
      >
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 28, stiffness: 300 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-background rounded-t-3xl max-h-[85vh] overflow-y-auto"
        >
          {/* Handle */}
          <div className="flex justify-center pt-3 pb-1">
            <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3 border-b">
            <div className="flex items-center gap-2">
              <Ticket className="h-5 w-5 text-orange-600" />
              <h2 className="text-lg font-bold">Ticket #{ticket.id}</h2>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-muted transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="px-5 py-4 space-y-5">
            {/* Badges */}
            <div className="flex flex-wrap gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold"
                style={{
                  color: statusConfig.color,
                  backgroundColor: statusConfig.bgColor,
                  border: `1px solid ${statusConfig.color}40`,
                }}
              >
                <statusConfig.icon className="h-3.5 w-3.5" />
                {toPascalCase(ticket.ticketStatus)}
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold"
                style={{
                  color: priorityConfig.color,
                  backgroundColor: priorityConfig.bgColor,
                  border: `1px solid ${priorityConfig.color}40`,
                }}
              >
                {typeof priorityConfig.icon === "string" ? (
                  <span>{priorityConfig.icon}</span>
                ) : (
                  <priorityConfig.icon className="h-3.5 w-3.5" />
                )}
                {toPascalCase(ticket.ticketPriority)}
              </span>
            </div>

            {/* Details grid */}
            <div className="space-y-3">
              <InfoRow icon={<Layers className="h-4 w-4 text-orange-500" />} label="Service" value={ticket.serviceName} />
              <InfoRow icon={<Tag className="h-4 w-4 text-orange-500" />} label="Category" value={ticket.categoryName} />
              <InfoRow icon={<User className="h-4 w-4 text-orange-500" />} label="Created by" value={ticket.creatorName} />
              <InfoRow
                icon={<Calendar className="h-4 w-4 text-orange-500" />}
                label="Created at"
                value={new Date(ticket.createdAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              />
              {ticket.description && (
                <div className="pt-1">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-1">Description</p>
                  <p className="text-sm leading-relaxed">{ticket.description}</p>
                </div>
              )}
            </div>

            {/* History */}
            {history.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-3">
                  Ticket History
                </p>
                <div className="relative space-y-0">
                  {history.map((event, i) => (
                    <div key={event.id} className="flex gap-3">
                      {/* Timeline line */}
                      <div className="flex flex-col items-center">
                        <div className="w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0 mt-1" />
                        {i < history.length - 1 && (
                          <div className="w-px flex-1 bg-border my-1" />
                        )}
                      </div>
                      <div className="pb-4 flex-1">
                        <p className="text-sm font-semibold leading-tight">{event.event}</p>
                        {event.description && (
                          <p className="text-xs text-muted-foreground mt-0.5">{event.description}</p>
                        )}
                        <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                          {event.actorName && <span>{event.actorName}</span>}
                          <span>·</span>
                          <span>
                            {new Date(event.createdAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value?: string | null
}) {
  if (!value) return null
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground leading-none mb-0.5">
          {label}
        </p>
        <p className="text-sm">{value}</p>
      </div>
    </div>
  )
}

// ─── Main component ────────────────────────────────────────────────────────────
export function TicketDetailMobile({
  ticket,
  messages,
  onSendMessage,
  ticketHistory = [],
  backPath = "/tickets/myTickets",
}: TicketDetailMobileProps) {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [infoOpen, setInfoOpen] = useState(false)
  const [text, setText] = useState("")
  const bottomRef = useRef<HTMLDivElement>(null)
  const statusConfig = getStatusConfig(ticket.ticketStatus)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const handleSend = () => {
    const trimmed = text.trim()
    if (!trimmed) return
    onSendMessage(trimmed)
    setText("")
  }

  // On desktop, render full detail view (not the mobile chat-only version)
  if (!isMobile) {
    return (
      <div className="min-h-screen py-20 px-6 max-w-4xl mx-auto">
        <p className="text-muted-foreground text-sm">
          Use the desktop ticket detail layout here.
        </p>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 flex flex-col bg-background">
      {/* ── Top bar ── */}
      <div className="flex items-center gap-3 px-4 py-3 border-b bg-background z-10 shrink-0">
        <button
          onClick={() => navigate({ to: backPath })}
          className="p-1.5 rounded-full hover:bg-muted transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-orange-600 shrink-0" />
            <span className="font-bold text-sm truncate">Ticket #{ticket.id}</span>
          </div>
          <p className="text-xs text-muted-foreground truncate">
            {ticket.serviceName} · {ticket.categoryName}
          </p>
        </div>

        {/* Status pill */}
        <span
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0"
          style={{
            color: statusConfig.color,
            backgroundColor: statusConfig.bgColor,
            border: `1px solid ${statusConfig.color}40`,
          }}
        >
          <statusConfig.icon className="h-3 w-3" />
          {toPascalCase(ticket.ticketStatus)}
        </span>

        {/* Info button */}
        <button
          onClick={() => setInfoOpen(true)}
          className="p-2 rounded-full hover:bg-muted transition-colors shrink-0"
          aria-label="Ticket info"
        >
          <Info className="h-5 w-5 text-orange-600" />
        </button>
      </div>

      {/* ── Chat messages ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-2 py-12">
            <div className="w-14 h-14 rounded-full bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center mb-1">
              <Ticket className="h-7 w-7 text-orange-500" />
            </div>
            <p className="text-sm font-semibold text-foreground">No messages yet</p>
            <p className="text-xs text-muted-foreground max-w-[200px]">
              Start the conversation by sending a message below.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.isOwn ? "items-end" : "items-start"}`}
          >
            {/* Sender name */}
            <span className="text-[10px] text-muted-foreground mb-1 px-1">
              {msg.senderName}
              {msg.senderRole && ` · ${msg.senderRole}`}
            </span>
            {/* Bubble */}
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                msg.isOwn
                  ? "bg-orange-600 text-white rounded-br-sm"
                  : "bg-muted text-foreground rounded-bl-sm"
              }`}
            >
              {msg.content}
            </div>
            <span className="text-[10px] text-muted-foreground mt-1 px-1">
              {new Date(msg.createdAt).toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* ── Input bar ── */}
      <div className="px-4 py-3 border-t bg-background shrink-0">
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
            placeholder="Type a message..."
            rows={1}
            className="flex-1 resize-none rounded-2xl border bg-muted px-4 py-2.5 text-sm focus:outline-none focus:border-orange-500 max-h-[120px] overflow-y-auto"
            style={{ lineHeight: "1.4" }}
          />
          <button
            onClick={handleSend}
            disabled={!text.trim()}
            className="p-2.5 rounded-full bg-orange-600 text-white disabled:opacity-40 transition-all active:scale-95 shrink-0"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ── Info modal (bottom sheet) ── */}
      {infoOpen && (
        <TicketInfoModal
          ticket={ticket}
          history={ticketHistory}
          onClose={() => setInfoOpen(false)}
        />
      )}
    </div>
  )
}