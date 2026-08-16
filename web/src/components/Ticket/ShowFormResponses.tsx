import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "../ui/badge"
import {
  Calendar,
  FileText,
  X,
  Building2,
  FolderOpen,
  PlayCircle,
  FileImage,
  FileVideo,
  File as FileIcon,
} from "lucide-react"
import { useState } from "react"
import { createPortal } from "react-dom"
import { base_file_url } from "@/Services/FormServices"
import { useIsMobile } from "@/hooks/use-mobile"
import { motion, AnimatePresence } from "framer-motion"

interface ShowFormResponsesProps {
  formSubmissionData: any
  serviceName?: string
  categoryName?: string
  description?: string
  open: boolean
  onOpenChange: (v: boolean) => void
}

function ShowFormResponses({
  formSubmissionData,
  serviceName,
  categoryName,
  description,
  open,
  onOpenChange,
}: ShowFormResponsesProps) {
  const [previewModal, setPreviewModal] = useState<{
    url: string
    fileName: string
    mimeType: string
  } | null>(null)

  const isMobile = useIsMobile()

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleString("en-US", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })

  const openPreview = (fileUrl: string, fileName: string, mimeType: string) => {
    setPreviewModal({ url: fileUrl, fileName, mimeType })
    onOpenChange(false)
  }

  const closePreview = () => {
    setPreviewModal(null)
    onOpenChange(true)
  }

  const renderAttachmentCard = (
    fileUrl: string,
    fileName: string,
    mimeType: string,
    size: number
  ) => {
    const isImage = mimeType?.startsWith("image/")
    const isPdf = mimeType === "application/pdf"
    const isVideo = mimeType?.startsWith("video/")

    return (
      <div
        className="border rounded-lg p-3 hover:cursor-pointer hover:bg-muted transition-colors"
        onClick={() => openPreview(fileUrl, fileName, mimeType)}
      >
        <div className="flex items-center gap-2">
          {isImage ? (
            <FileImage className="w-4 h-4 shrink-0" />
          ) : isPdf ? (
            <FileText className="w-4 h-4 shrink-0" />
          ) : isVideo ? (
            <FileVideo className="w-4 h-4 shrink-0" />
          ) : (
            <FileIcon className="w-4 h-4 shrink-0" />
          )}

          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{fileName}</p>
            <p className="text-xs mt-0.5 text-muted-foreground">
              {mimeType} · {(size / 1024).toFixed(2)} KB
            </p>
          </div>
        </div>
      </div>
    )
  }

  const renderFieldValue = (response: any) => {
    if (typeof response.value === "object" && response.value !== null) {
      const mimeType = response.value.mimeType || ""
      const fileUrl = `${base_file_url}/${response.value.fileKey}`
      const fileName = response.value.fileName
      const size = response.value.size || 0

      const isImage = mimeType.startsWith("image/")
      const isPdf = mimeType === "application/pdf"
      const isVideo = mimeType.startsWith("video/")

      if (isImage) {
        return (
          <div className="rounded-lg overflow-hidden p-2">
            <img
              src={fileUrl}
              alt={fileName}
              className="w-full h-auto max-h-[300px] rounded object-contain cursor-pointer hover:opacity-90 transition-opacity"
              onClick={() => openPreview(fileUrl, fileName, mimeType)}
            />
            <p className="text-xs mt-2 break-all text-muted-foreground">{fileName}</p>
            <p className="text-xs mt-1 text-muted-foreground">
              {mimeType} · {(size / 1024).toFixed(2)} KB
            </p>
          </div>
        )
      }

      if (isPdf) {
        return (
          <div className="space-y-3">
            <div className="rounded-lg overflow-hidden border bg-muted/20">
              <object
                data={fileUrl}
                type="application/pdf"
                className="w-full h-[500px]"
              >
                <iframe
                  src={fileUrl}
                  title={fileName}
                  className="w-full h-[500px]"
                />
              </object>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-xs break-all text-muted-foreground">{fileName}</p>
                <p className="text-xs text-muted-foreground">
                  {mimeType} · {(size / 1024).toFixed(2)} KB
                </p>
              </div>

              <button
                type="button"
                onClick={() => openPreview(fileUrl, fileName, mimeType)}
                className="text-sm font-medium text-orange-600 hover:underline"
              >
                Open larger preview
              </button>
            </div>
          </div>
        )
      }

      if (isVideo) {
        return (
          <div className="space-y-3">
            <div className="rounded-lg overflow-hidden border bg-black">
              <video
                controls
                className="w-full max-h-[320px]"
                preload="metadata"
              >
                <source src={fileUrl} type={mimeType} />
                Your browser does not support video preview.
              </video>
            </div>

            <div
              className="flex items-center gap-2 text-sm text-orange-600 cursor-pointer hover:underline"
              onClick={() => openPreview(fileUrl, fileName, mimeType)}
            >
              <PlayCircle className="w-4 h-4" />
              Open larger preview
            </div>

            <p className="text-xs break-all text-muted-foreground">{fileName}</p>
            <p className="text-xs text-muted-foreground">
              {mimeType} · {(size / 1024).toFixed(2)} KB
            </p>
          </div>
        )
      }

      return renderAttachmentCard(fileUrl, fileName, mimeType, size)
    }

    return (
      <p className="text-foreground whitespace-pre-wrap text-sm leading-relaxed">
        {response.value}
      </p>
    )
  }

  const previewPortal =
    previewModal &&
    createPortal(
      <div
        className="fixed inset-0 z-[9999] bg-black/90 flex items-center justify-center p-4"
        onClick={closePreview}
      >
        <button
          className="absolute top-4 right-4 h-12 w-12 rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors flex items-center justify-center shadow-lg backdrop-blur-sm"
          onClick={closePreview}
          aria-label="Close preview"
        >
          <X className="w-6 h-6" />
        </button>

        <div
          className="max-w-7xl w-full max-h-full flex flex-col items-center gap-4"
          onClick={(e) => e.stopPropagation()}
        >
          {previewModal.mimeType.startsWith("image/") && (
            <img
              src={previewModal.url}
              alt={previewModal.fileName}
              className="max-w-full max-h-[85vh] object-contain rounded-lg"
            />
          )}

          {previewModal.mimeType === "application/pdf" && (
            <div className="w-full h-[85vh] bg-white rounded-lg overflow-hidden">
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
                className="w-full max-h-[85vh] rounded-lg bg-black"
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
      </div>,
      document.body
    )

  const content = (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl border p-4 grid grid-cols-2 gap-4">
        {serviceName && (
          <MetaRow icon={<Building2 className="w-4 h-4" />} label="Service" value={serviceName} />
        )}
        {categoryName && (
          <MetaRow icon={<FolderOpen className="w-4 h-4" />} label="Category" value={categoryName} />
        )}
        {description && (
          <MetaRow icon={<FileText className="w-4 h-4" />} label="Description" value={description} />
        )}
        <MetaRow
          icon={<Calendar className="w-4 h-4" />}
          label="Submitted at"
          value={formatDate(formSubmissionData?.submittedAt)}
        />
      </div>

      <div>
        <div className="flex items-center gap-2 pb-3 border-b mb-4">
          <div className="w-1 h-5 bg-orange-600 rounded-full" />
          <h3 className="font-bold text-sm uppercase tracking-wider">Responses</h3>
        </div>

        {formSubmissionData?.responses?.length > 0 ? (
          <div className="space-y-3">
            {formSubmissionData.responses.map((response: any, index: number) => (
              <div
                key={response.fieldID}
                className="border rounded-xl p-4 hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-2 mb-2">
                  <Badge className="bg-muted text-foreground hover:bg-orange-600 hover:text-white text-xs px-2 py-0.5">
                    {index + 1}
                  </Badge>
                  <h4 className="font-semibold text-sm capitalize">
                    {response.fieldName.replace(/_/g, " ")}
                  </h4>
                </div>
                <div>{renderFieldValue(response)}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm text-center py-8">No responses available</p>
        )}
      </div>
    </div>
  )

  if (isMobile) {
    return (
      <>
        {previewPortal}
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col justify-end"
              onClick={() => onOpenChange(false)}
            >
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 28, stiffness: 300 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-background rounded-t-3xl max-h-[92vh] flex flex-col"
              >
                <div className="flex justify-center pt-3 pb-1 shrink-0">
                  <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
                </div>

                <div className="flex items-center justify-between px-5 py-3 border-b shrink-0">
                  <h2 className="text-base font-bold">Ticket Submission</h2>
                  <button
                    onClick={() => onOpenChange(false)}
                    className="h-10 w-10 rounded-full bg-orange-500 text-white hover:bg-orange-600 transition-colors flex items-center justify-center shadow-md"
                    aria-label="Close submission preview"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="overflow-y-auto flex-1 px-5 py-4 pb-8">
                  {content}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    )
  }

  return (
    <>
      {previewPortal}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          showCloseButton={false}
          className="min-w-[60vw] max-h-[85vh] p-0 overflow-y-auto"
        >
          <div className="relative flex flex-col gap-6 p-8">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="absolute top-5 right-5 h-11 w-11 rounded-full bg-orange-500 text-white hover:bg-orange-600 transition-all shadow-md hover:shadow-lg flex items-center justify-center z-10"
              aria-label="Close submission preview"
            >
              <X className="h-5 w-5" />
            </button>

            <DialogHeader className="pr-14">
              <DialogTitle className="text-xl font-bold">Ticket Submission</DialogTitle>
            </DialogHeader>

            {content}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function MetaRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="shrink-0 mt-0.5 text-orange-500">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground leading-none mb-0.5">
          {label}
        </p>
        <p className="text-sm break-words">{value}</p>
      </div>
    </div>
  )
}

export default ShowFormResponses