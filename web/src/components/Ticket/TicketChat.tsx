import { CardFooter } from "../ui/card"
import { Button } from "../ui/button"
import { Input } from "../ui/input"
import { Paperclip, Send, X, Info } from "lucide-react"
import { useForm } from "@tanstack/react-form"
import type { UserRolesType, UserType } from "@/types/types"
import { type MessageCreateType } from "@/types/MessageType"
import { send_message, get_messages_by_ticket } from "@/Services/MessageServices"
import { useEffect, useState, useRef, useCallback } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { base_file_url } from "@/Services/FormServices"
import type { TicketFromAPI } from "@/Services/TicketService"
import { submitTicketRating, getTicketRating } from "@/Services/TicketRatingService"
import RatingModal from "./RatingModal"
import {
  ChatImage,
  ROLE_LABELS,
  formatDaySeparator,
  formatRelativeTime,
  formatTime,
  getAvatarColor,
  getInitials,
  isSameDay,
} from "@/utils/HelpFunctionsForChat"
import ShowWelcomeMessage from "./TicketCustomMessages/ShowWelcomeMessage"
import ShowTicketClosedMessage from "./TicketCustomMessages/ShowTicketClosedMessage"
import { USER_ROLES } from "@/consts/userRolesConsts"
import TicketStatusEnum from "@/enum/ticketStatusEnum"
import useAuthStore from "@/Store/auth.store"
import extractDetail from "@/utils/send_messages_error"
import { useTicketWebSocket } from "@/hooks/useTicketWebSocket"
import { useKeycloak } from "@react-keycloak/web"
import { useIsMobile } from "@/hooks/use-mobile"
import { motion, AnimatePresence } from "framer-motion"
import TicketDetails from "@/components/Ticket/TicketDetails"
import TicketActions from "@/components/Ticket/TicketActions"
import TicketHistory from "@/components/Ticket/TicketHistory"
import ErrorModal from "@/components/common/ErrorModal"

interface Message {
  _id: string
  ticketID: number
  senderID: string
  senderName: string
  senderRole: keyof UserRolesType
  content: string
  attachments: Array<{
    fileKey: string
    fileName: string
    mimeType: string
    size: number
  }>
  createdAt: string
  readAt: string | null
}

interface TicketChatProps {
  ticket: TicketFromAPI
  userDetails: UserType | null
  formSubmissionData?: any
  ticketHistory?: any[]
  userRole?: string
}

function MobileInfoSheet({
  ticket,
  formSubmissionData,
  userRole,
  ticketHistory,
  onClose,
}: {
  ticket: TicketFromAPI
  formSubmissionData: any
  userRole: string
  ticketHistory: any[]
  onClose: () => void
}) {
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
          className="bg-background rounded-t-3xl max-h-[88vh] flex flex-col"
        >
          <div className="flex justify-center pt-3 pb-1 shrink-0">
            <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
          </div>

          <div className="flex items-center justify-between px-5 py-3 border-b shrink-0">
            <h2 className="text-base font-bold">Ticket #{ticket.id} Info</h2>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-muted transition-colors"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="overflow-y-auto flex-1 pb-8">
            <TicketDetails
              ticketId={ticket.id}
              categoria={ticket.categoryName}
              prioridade={ticket.ticketPriority}
              createdAt={ticket.createdAt}
              assignedTo={ticket.assignedWorkerName ?? null}
              ticketStatus={ticket.ticketStatus}
              creatorName={ticket.creatorName}
            />
            <TicketActions
              ticket={ticket}
              userRole={userRole}
              formSubmissionData={formSubmissionData}
            />
            <div className="px-4 pt-2 pb-2">
              <TicketHistory history={ticketHistory} />
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

export default function TicketChat({
  ticket,
  userDetails,
  formSubmissionData,
  ticketHistory = [],
  userRole,
}: TicketChatProps) {
  if (!ticket || !userDetails) {
    return <div>Loading...</div>
  }

  const queryClient = useQueryClient()
  const isMobile = useIsMobile()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewModal, setPreviewModal] = useState<{
    url: string
    fileName: string
    mimeType: string
  } | null>(null)
  const [infoOpen, setInfoOpen] = useState(false)
  const [ratingModalOpen, setRatingModalOpen] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const { user } = useAuthStore()
  const [errorModal, setErrorModal] = useState<string | null>(null)
  const [isOtherTyping, setIsOtherTyping] = useState(false)
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inputTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [otherUserTypingName,setOtherUserTypingName] = useState<string | null>(null)
  const { keycloak } = useKeycloak()
  const effectiveUserRole = userRole ?? user?.role ?? USER_ROLES.USER

  // ── WebSocket real-time ────────────────────────────────────────────────────

  const handleTyping = useCallback(
    ({ user_id, is_typing }: { user_id: string; is_typing: boolean }) => {
      if (user_id === userDetails.userId) return
      setIsOtherTyping(is_typing)
      // Determine the display name for who is typing: prefer ticket creator or assigned worker
      let typingName: string | null = null
     
      if (user_id === ticket.userID) 
          typingName = ticket.creatorName!
     
      else if (user_id === ticket.assignedTo)
           typingName = ticket.assignedWorkerName ?? null
    
      
      setOtherUserTypingName(typingName)
      if (is_typing) {
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
        typingTimerRef.current = setTimeout(() => setIsOtherTyping(false), 4000)
      }
    },
    [userDetails.userId, ticket.userID, ticket.creatorName, ticket.assignedTo, ticket.assignedWorkerName]
  )

  const { sendTyping } = useTicketWebSocket({
    ticketId: ticket.id,
    token: user!.access_token,
    enabled: !!user!.access_token && ticket.ticketStatus !== TicketStatusEnum.CLOSED,
    getToken: async () => {
      await keycloak.updateToken(5);
      return keycloak.token ?? "";
    },
    onTyping: handleTyping,
  })

  // ─────────────────────────────────────────────────────────────────────────

  const onFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files?.[0]) setSelectedFile(event.target.files[0])
  }

  const openPreview = (url: string, fileName: string, mimeType: string) => {
    setPreviewModal({ url, fileName, mimeType })
  }

  const closePreview = () => {
    setPreviewModal(null)
  }

  const { data: ticketsMessages = [] } = useQuery({
    queryKey: ["ticketMessages", ticket.id],
    queryFn: async () =>
      (await get_messages_by_ticket(ticket.id)) as unknown as Message[],
    enabled: !!ticket.id,
  })

  const { data: existingRating } = useQuery({
    queryKey: ["ticketRating", ticket.id],
    queryFn: async () => await getTicketRating(ticket.id),
    enabled: !!ticket.id && ticket.ticketStatus === TicketStatusEnum.CLOSED,
  })

  // Auto-open rating modal when ticket is closed (only for USER role)
  useEffect(() => {
    if (
      ticket.ticketStatus === TicketStatusEnum.CLOSED &&
      effectiveUserRole === USER_ROLES.USER
    ) {
      // Always open when ticket is closed for USER, modal content will show form or confirmation
      setRatingModalOpen(true)
    }
  }, [ticket.id, ticket.ticketStatus, effectiveUserRole])

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior })
  }

  useEffect(() => {
    if (ticketsMessages.length > 0) scrollToBottom()
  }, [ticketsMessages.length])

  const sendMessageMutation = useMutation({
    mutationFn: send_message,
    onSuccess: () => {
      setErrorModal(null)
      queryClient.invalidateQueries({ queryKey: ["ticketMessages", ticket.id] })
      setSelectedFile(null)
      form.reset()
    },
    onError: (error: any) => {
      const detail = extractDetail(error)
      setErrorModal(detail ?? "Error sending message.")
      
    },
  })

  const submitRatingMutation = useMutation({
    mutationFn: ({ rating, description }: { rating: number; description?: string }) =>
      submitTicketRating(ticket.id, rating, description),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticketRating", ticket.id] })
      setTimeout(() => setRatingModalOpen(false), 1500)
    },
    onError: (error: any) => {
      const detail = extractDetail(error)
      setErrorModal(detail ?? "Error submitting rating.")
    },
  })

  const form = useForm({
    defaultValues: { message: "" },
    onSubmit: async (values) => {
      if (values.value.message.trim() === "" && !selectedFile) return

      const newMessage: MessageCreateType = {
        ticketID: ticket.id,
        content: values.value.message || "",
      }

      const formData = new FormData()
      formData.append("payload", JSON.stringify(newMessage))

      if (selectedFile) {
        formData.append("files", selectedFile)
      }

      await sendMessageMutation.mutateAsync(formData)
    },
  })

  const sortedMessages = [...ticketsMessages].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  )

  const groupedMessages = sortedMessages.reduce<
    Array<{ message: Message; isGrouped: boolean; showDaySeparator: boolean }>
  >((acc, msg, index) => {
    const prev = sortedMessages[index - 1]
    const isGrouped =
      !!prev &&
      prev.senderID === msg.senderID &&
      Math.abs(
        new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime()
      ) < 3 * 60 * 1000

    const showDaySeparator = !prev || !isSameDay(prev.createdAt, msg.createdAt)
    acc.push({ message: msg, isGrouped, showDaySeparator })
    return acc
  }, [])

  const showSendForm = () => (
    <>
      <div className="relative shrink-0 bg-orange-500 rounded-xl">
        <input
          type="file"
          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          id="file-upload"
          onChange={onFileChange}
          aria-label="Attach a file"
        />
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 dark:text-black text-white hover:text-orange-600 hover:bg-orange-50"
          asChild
        >
          <label htmlFor="file-upload" className="cursor-pointer flex items-center justify-center">
            <Paperclip className="w-5 h-5" />
          </label>
        </Button>
      </div>

      <form
        className="flex w-full gap-2 rounded-2xl"
        onSubmit={(e) => {
          e.preventDefault()
          form.handleSubmit()
        }}
      >
        <form.Field name="message">
          {(field) => (
            <Input
              placeholder="Write a message…"
              className="flex-1 bg-white dark:bg-background dark:text-white focus:ring-0 focus:ring-offset-0 border-0 focus-visible:ring-0 focus-visible:ring-offset-0 rounded-2xl"
              value={field.state.value}
              onChange={(e) => {
                field.handleChange(e.target.value)
                sendTyping(userDetails.userId, true)
                if (inputTypingTimerRef.current) clearTimeout(inputTypingTimerRef.current)
                inputTypingTimerRef.current = setTimeout(
                  () => sendTyping(userDetails.userId, false),
                  2000
                )
              }}
              disabled={sendMessageMutation.isPending}
              aria-label="Message input"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  form.handleSubmit()
                }
              }}
            />
          )}
        </form.Field>

        <Button
          type="submit"
          size="icon"
          className="shrink-0 bg-orange-500 hover:bg-orange-600 text-white rounded-xl"
          disabled={sendMessageMutation.isPending}
          aria-label="Send message"
        >
          {sendMessageMutation.isPending ? (
            <svg
              className="animate-spin w-4 h-4"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
            </svg>
          ) : (
            <Send className="w-4 h-4" />
          )}
        </Button>
      </form>
    </>
  )

  return (
    <>
      <ErrorModal
        message={errorModal}
        onClose={() => setErrorModal(null)}
        title="Error Sending Message"
      />

      {previewModal && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={closePreview}
          role="dialog"
          aria-modal="true"
          aria-label={`File preview: ${previewModal.fileName}`}
        >
          <button
            className="absolute top-4 right-4 h-12 w-12 rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors flex items-center justify-center shadow-lg backdrop-blur-sm"
            onClick={closePreview}
            aria-label="Close file preview"
          >
            <X className="w-6 h-6" />
          </button>

          <div
            className="max-w-7xl w-full max-h-full flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            {previewModal.mimeType.startsWith("image/") && (
              <ChatImage
                src={previewModal.url}
                alt={previewModal.fileName}
                className="max-w-full max-h-[85vh] object-contain rounded-lg"
              />
            )}

            {previewModal.mimeType === "application/pdf" && (
              <div className="w-full h-[85vh] bg-white mt-15 rounded-lg overflow-hidden">
                <object
                  data={previewModal.url}
                  type="application/pdf"
                  className="w-full h-full"
                >
                  <iframe
                    src={previewModal.url}
                    title={previewModal.fileName}
                    className="w-full h-full"
                  />
                </object>
              </div>
            )}

            {previewModal.mimeType.startsWith("video/") && (
              <div className="w-full max-w-5xl">
                <video
                  controls
                  autoPlay
                  className="w-full max-w-[100vw] max-h-[40vh] rounded-lg bg-black"
                  style={{ objectFit: 'contain' }}
                >
                  <source src={previewModal.url} type={previewModal.mimeType} />
                  Your browser does not support video preview.
                </video>
              </div>
            )}

            {!previewModal.mimeType.startsWith("image/") &&
              previewModal.mimeType !== "application/pdf" &&
              !previewModal.mimeType.startsWith("video/") && (
                <div className="bg-background rounded-lg p-6 text-center">
                  <p className="text-white mb-4">{previewModal.fileName}</p>
                  <a
                    href={previewModal.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-orange-400 hover:underline"
                  >
                    Open file
                  </a>
                </div>
              )}

            <p className="text-white text-sm break-all">{previewModal.fileName}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col w-full h-full min-h-0 overflow-hidden p-0 bg-gray-200 dark:bg-muted text-foreground">
        {isMobile && (
          <div className="flex items-center justify-end h-12 mt-2 bg-background border-b shrink-0">
            <button
              onClick={() => setInfoOpen(true)}
              className="flex items-center gap-1.5 px-2 py-2 rounded-full bg-orange-50 dark:bg-orange-900/20 text-orange-500 text-xs font-semibold hover:bg-orange-100 transition-colors"
              aria-label="View ticket info and actions"
            >
              <Info className="h-4 w-4" />
              Info &amp; Actions
            </button>
          </div>
        )}

        <main
          className="flex-1 min-h-0 overflow-y-auto p-4 space-y-0.5"
          role="log"
          aria-label="Conversation messages"
          aria-live="polite"
        >
          {groupedMessages.length === 0 &&
            ticket.ticketStatus !== TicketStatusEnum.CLOSED &&
            user?.role === USER_ROLES.USER && (
              <div className="flex items-center justify-center h-full min-h-0">
                <ShowWelcomeMessage />
              </div>
            )}

          {groupedMessages.map(({ message, isGrouped, showDaySeparator }) => {
            const isMyMessage = message.senderID === userDetails.userId
            const initials = getInitials(message.senderName)
            const avatarColor = getAvatarColor(message.senderName)
            const isStaff = message.senderRole !== USER_ROLES.USER

            return (
              <div key={message._id}>
                {showDaySeparator && (
                  <div className="flex items-center gap-3 my-4" role="separator">
                    <div className="flex-1 h-1 bg-orange-200 dark:bg-background/50 rounded-2xl" />
                    <span className="text-sm text-dark font-bold px-2">
                      {formatDaySeparator(message.createdAt)}
                    </span>
                    <div className="flex-1 h-1 bg-orange-200 dark:bg-background/50 rounded-2xl" />
                  </div>
                )}

                <div
                  className={`flex gap-2 ${isMyMessage ? "flex-row-reverse" : "flex-row"} ${
                    isGrouped ? "mt-0.5" : "mt-3"
                  }`}
                >
                  <div className="shrink-0 w-8">
                    {!isGrouped && (
                      <div
                        className={`w-8 h-8 rounded-full ${avatarColor} flex items-center justify-center text-white text-xs font-bold`}
                        aria-hidden="true"
                        title={message.senderName}
                      >
                        {initials}
                      </div>
                    )}
                  </div>

                  <div
                    className={`max-w-[70%] flex flex-col ${
                      isMyMessage ? "items-end" : "items-start"
                    }`}
                  >
                    {!isGrouped && !isMyMessage && (
                      <div className="flex items-center gap-2 mb-1 ml-1">
                        <span className="text-xs font-bold uppercase">{message.senderName}</span>
                        {isStaff && (
                          <span className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-medium">
                            {ROLE_LABELS[message.senderRole] ?? message.senderRole}
                          </span>
                        )}
                      </div>
                    )}

                    <div
                      className={`rounded-2xl px-3 py-2 ${
                        isMyMessage
                          ? "bg-background dark:bg-card text-foreground rounded-tr-sm max-w-[90%] "
                          : "bg-background dark:bg-background/50 dark:text-foreground text-foreground rounded-tl-sm shadow-sm max-w-[90%] "
                      }`}
                    >
                      {message.attachments && message.attachments.length > 0 && (
                        <div className="mb-2 space-y-2">
                          {message.attachments.map((attachment, index) => {
                            const mimeType = attachment.mimeType || ""
                            const fileUrl = `${base_file_url}/${attachment.fileKey}`
                            const isImage = mimeType.startsWith("image/")
                            const isPdf = mimeType === "application/pdf"
                            const isVideo = mimeType.startsWith("video/")

                            return (
                              <div key={index}>
                                {isImage ? (
                                  <div className="rounded-lg overflow-hidden p-1">
                                    <ChatImage
                                      src={fileUrl}
                                      alt={attachment.fileName}
                                      className="w-full h-auto max-h-64 rounded object-cover cursor-pointer hover:opacity-90 transition-opacity"
                                      onClick={() =>
                                        openPreview(fileUrl, attachment.fileName, mimeType)
                                      }
                                    />
                                    <p className="text-xs mt-1 px-1 opacity-75 break-all">
                                      {attachment.fileName}
                                    </p>
                                  </div>
                                ) : isPdf ? (
                                  <div className="space-y-2">
                                    <div className="rounded-lg overflow-hidden border bg-white">
                                      <object
                                        data={fileUrl}
                                        type="application/pdf"
                                        className="w-full h-[260px]"
                                      >
                                        <iframe
                                          src={fileUrl}
                                          title={attachment.fileName}
                                          className="w-full h-[260px]"
                                        />
                                      </object>
                                    </div>

                                    <Button
                                      type="button"
                                      variant="outline"
                                      className=" cursor-pointer text-sm text-orange-600 hover:underline"
                                      onClick={() =>
                                        openPreview(fileUrl, attachment.fileName, mimeType)
                                      }
                                    >
                                      Open larger preview
                                    </Button>

                                    <p className="text-xs mt-1 opacity-75 break-all">
                                      {attachment.fileName}
                                    </p>
                                  </div>
                                ) : isVideo ? (
                                 <div className="space-y-2">
                                 <div className="rounded-lg overflow-hidden border bg-black w-full max-w-full">
                                        <video
                                          controls
                                          playsInline
                                          preload="metadata"
                                          style={{
                                            display: 'block',
                                            width: '100%',
                                            maxWidth: '100%',
                                            height: 'auto',
                                            maxHeight: isMobile ? '240px' : '256px',
                                            objectFit: 'contain',
                                          }}
                                        >
                                          <source src={fileUrl} type={mimeType} />
                                          Your browser does not support video preview.
                                        </video>
                                      </div>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        className="cursor-pointer text-sm text-orange-600 hover:underline"
                                        onClick={() => openPreview(fileUrl, attachment.fileName, mimeType)}
                                      >
                                        Open larger preview
                                      </Button>
                                      <p className="text-xs mt-1 opacity-75 break-all">
                                        {attachment.fileName}
                                      </p>
                                    </div>
                                ) : (
                                  <button
                                    className="bg-white/20 rounded-lg p-2 flex items-center gap-2 hover:bg-white/30 transition-colors w-full text-left"
                                    onClick={() =>
                                      openPreview(fileUrl, attachment.fileName, mimeType)
                                    }
                                    aria-label={`Open ${attachment.fileName}`}
                                  >
                                    <Paperclip className="w-4 h-4 shrink-0" />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-xs font-medium truncate">{attachment.fileName}</p>
                                      <p className="text-xs opacity-75">
                                        {(attachment.size / 1024).toFixed(1)} KB
                                      </p>
                                    </div>
                                  </button>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}

                      {message.content && (
                        <p className="text-lg whitespace-pre-wrap wrap-break-word">{message.content}</p>
                      )}

                      <div
                        className={`text-xs mt-1 flex gap-1 text-foreground font-light ${
                          isMyMessage ? "justify-end" : "justify-start"
                        }`}
                      >
                        <time
                          dateTime={message.createdAt}
                          title={new Date(message.createdAt).toLocaleString("en-US")}
                        >
                          {formatTime(message.createdAt)}
                        </time>
                        <span>·</span>
                        <span>{formatRelativeTime(message.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}

          <div ref={messagesEndRef} />
        </main>

        {isOtherTyping && (
          <div className="px-4 pb-1 flex items-center gap-2" aria-live="polite" aria-label={`${otherUserTypingName} is typing`}>
            <div className="flex gap-1 items-center">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-bounce [animation-delay:0ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-bounce [animation-delay:150ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-bounce [animation-delay:300ms]" />
            </div>
            <span className="text-xs text-muted-foreground">{otherUserTypingName } is typing…</span>
          </div>
        )}

        <CardFooter className="pb-2 shrink-0">
          <div className="flex flex-col gap-2 w-full">
            {selectedFile && (
              <div className="flex items-center gap-2 bg-card dark:bg-background/20 rounded-lg px-3 py-2">
                <Paperclip className="w-4 h-4 text-foreground shrink-0" aria-hidden="true" />
                <span className="text-sm text-foreground font-light flex-1 truncate">
                  {selectedFile.name}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  className="text-foreground hover:text-orange-700 transition-colors cursor-pointer"
                  aria-label="Remove selected file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex gap-2 w-full items-center">
              {ticket.ticketStatus === TicketStatusEnum.CLOSED ? (
                <ShowTicketClosedMessage 
                  closedAt={ticket.closedAt ?? undefined}
                />
              ) : (
                showSendForm()
              )}
            </div>
          </div>
        </CardFooter>
      </div>

      {isMobile && infoOpen && (
        <MobileInfoSheet
          ticket={ticket}
          formSubmissionData={formSubmissionData}
          userRole={effectiveUserRole}
          ticketHistory={ticketHistory}
          onClose={() => setInfoOpen(false)}
        />
      )}

      <RatingModal
        ticketId={ticket.id}
        isOpen={ratingModalOpen}
        onClose={() => setRatingModalOpen(false)}
        onSubmit={(rating, description) =>
          submitRatingMutation.mutateAsync({ rating, description })
        }
        isLoading={submitRatingMutation.isPending}
        existingRating={existingRating}
      />
    </>
  )
}