import { createFileRoute, useLocation, useNavigate } from "@tanstack/react-router"
import { motion } from "framer-motion"
import * as LucideIcons from "lucide-react"
import { useForm } from "@tanstack/react-form"
import { useState, useEffect } from "react"
import { get_Form_By_Category, submit_form_response } from "@/Services/FormServices"
import { get_category_by_id } from "@/Services/CategoryService"
import { useIsMobile } from "@/hooks/use-mobile"
import useAuthStore from "@/Store/auth.store"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { CheckCircle2 } from "lucide-react"
import { FormPreview } from "@/components/FormViews/FormPreview"
import { useMutation, useQuery } from "@tanstack/react-query"
import type { Formulario } from "@/types/types"
import { Button } from "@/components/ui/button"

import ErrorModal from "@/components/common/ErrorModal"
import extractDetail from "@/utils/send_messages_error"

interface Category {
  id: number
  serviceID: number
  parentID?: number | null
  name: string
  description?: string | null
  icon?: string | null
  color?: string | null
  children?: Category[]
}

export const Route = createFileRoute("/tickets/createTicket")({
  component: CreateTicketPage,
  validateSearch: (search: Record<string, unknown>): { categoryId?: number } => {
    return {
      categoryId: Number(search.categoryId),
    }
  },
})

function CreateTicketPage() {
  const { user } = useAuthStore()
  const { categoryId } = Route.useSearch()
  const location = useLocation()
  const navigate = useNavigate()

  const categoryFromState = (location.state as { category?: Category })?.category

  const { data: category } = useQuery({
    queryKey: ["category", categoryId],
    queryFn: () => get_category_by_id(Number(categoryId)),
    initialData: categoryFromState,
    enabled: !!categoryId,
    staleTime: 1000 * 60 * 5,
  })

  const isMobile = useIsMobile()
  const IconComponent =
    (category?.icon &&
      (LucideIcons[category.icon as keyof typeof LucideIcons] as React.ComponentType<{ className?: string }>)) ||
    LucideIcons.HelpCircle

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [errorModal, setErrorModal] = useState<string | null>(null)

  const onfileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      setSelectedFile(event.target.files[0])
    }
  }

  useEffect(() => {
    if (!selectedFile) return
    const url = URL.createObjectURL(selectedFile)
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [selectedFile])

  const {
    data: formData,
    isLoading: isFormDataLoading,
    isError,
  } = useQuery<Formulario | null, Error>({
    queryKey: ["formData", categoryId],
    queryFn: async () => {
      const response = await get_Form_By_Category(categoryId as number)
      if (Array.isArray(response)) {
        return response[0] ?? null
      }
      return response
    },
    enabled: categoryId !== undefined,
  })

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submittedData, setSubmittedData] = useState<{
    categoryName: string
    fields: { label: string; value: string }[]
  } | null>(null)

  const form = useForm({
    defaultValues: Object.fromEntries(
      (formData?.fields || []).map((f: any) => [f.name, f.default_value || ""])
    ),
    onSubmit: async ({ value }) => {
      if (!formData) return

      const fd = new FormData()

      const nonFileResponses = Object.entries(value)
        .filter(([key]) => {
          const field = formData.fields.find((f: any) => f.name === key)
          return field?.type !== "file"
        })
        .map(([key, val]) => {
          const field = formData.fields.find((f: any) => f.name === key)
          return { fieldID: field?._id, value: val }
        })

      const fileFields = formData.fields.filter((f: any) => f.type === "file")
      fileFields.forEach((field: any) => {
        if (selectedFile) {
          nonFileResponses.push({ fieldID: field._id, value: "" })
        }
      })

      fd.append(
        "payload",
        JSON.stringify({
          formID: formData._id,
          organizationID: formData.organizationID,
          serviceID: category?.serviceID,
          categoryID: categoryId,
          userID: user?.userId || 1,
          items: nonFileResponses,
        })
      )

      if (selectedFile) {
        fd.append("files", selectedFile)
      }

      CreatTicketMutation.mutate(fd)
    },
  })

  const CreatTicketMutation = useMutation({
    mutationFn: (submission: FormData) => submit_form_response(submission),
    onSuccess: (_, submission) => {
      setErrorModal(null)

      const payload = JSON.parse(submission.get("payload") as string)
      const fields = payload.items.map((item: { fieldID: string; value: string }) => {
        const field = formData?.fields.find((f: any) => f._id === item.fieldID)
        return { label: field?.label || field?.name || item.fieldID, value: item.value }
      })
      setSubmittedData({ categoryName: category?.name || "Service", fields })
      setConfirmOpen(true)
    },
    onError: (error: any) => {
      const detail = extractDetail(error)
      setErrorModal(detail ?? "Form submission failed.")
    },
  })

  if (isFormDataLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-orange-600 border-r-transparent mb-4" />
          <p className="text-foreground text-2xl">Loading Form...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <ErrorModal
        message={errorModal}
        onClose={() => setErrorModal(null)}
        title="Form Submission Error"
      />

      <Dialog open={confirmOpen}>
        <DialogContent
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
          showCloseButton={false}
        >
          <DialogHeader>
            <div className="flex flex-col items-center gap-3 mb-2">
              <CheckCircle2 className="text-green-500 w-12 h-12" />
              <DialogTitle className="text-xl text-center font-bold">Ticket submitted!</DialogTitle>
              <p className="text-sm text-foreground font-light text-center">
                Your request has been received. We'll get back to you shortly.
              </p>
            </div>
          </DialogHeader>

          <div className="rounded-lg border bg-muted/40 p-4 space-y-2 text-sm">
            <div className="flex justify-between font-medium border-b pb-2 mb-3">
              <span className="text-foreground font-bold">Service</span>
              <span className="text-foreground font-light">{submittedData?.categoryName}</span>
            </div>
            {submittedData?.fields.map((f, i) => (
              <div key={i} className="flex justify-between gap-4">
                <span className="text-foreground font-bold shrink-0">{f.label}</span>
                <span className="text-right font-light text-foreground truncate max-w-[200px]">
                  {f.value || "—"}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-col">
            <Button
              className="w-full mt-2 text-lg bg-orange-600 hover:bg-orange-800 text-white dark:text-white font-bold border-none shadow-sm cursor-pointer transition-colors duration-150"
              onClick={() => {
                setConfirmOpen(false)
                navigate({ to: "/services/indexServices" })
              }}
            >
              Back to Services
            </Button>
            <Button
              className="w-full mt-2 text-lg bg-white dark:bg-zinc-900 text-black cursor-pointer dark:text-white font-bold border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 hover:border-zinc-400 dark:hover:bg-zinc-800 dark:hover:border-zinc-500 shadow-sm transition-colors duration-150"
              onClick={() => {
                setConfirmOpen(false)
                navigate({ to: "/tickets/myTickets" })
              }}
            >
              Go to My Tickets
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div
        className={
          isMobile
            ? "min-h-screen flex flex-col py-30  px-3 gap-6"
            : "min-h-screen flex py-30 px-6 items-center justify-around fixed top-0 left-0 w-full"
        }
      >
        <div
          className={
            isMobile
              ? "flex flex-col w-full"
              : "flex flex-col md:flex-row gap-12 w-full max-w-6xl"
          }
        >
          <motion.div
            initial={{ x: isMobile ? 0 : -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.5 }}
            className={
              isMobile
                ? "flex flex-col items-center pb-4 border-b mb-2"
                : "md:w-1/3 flex flex-col justify-start p-6 border-r"
            }
          >
            <div className={isMobile ? "flex items-center gap-2 mb-1" : "flex items-center gap-3 mb-4"}>
              <IconComponent
                className={`${category?.color || "text-orange-600"} ${isMobile ? "w-7 h-7" : "w-10 h-10"}`}
              />
              <h2 className={isMobile ? "text-lg font-bold" : "text-2xl font-bold"}>
                {category?.name || "Loading..."}
              </h2>
            </div>
            {category?.description && (
              <p
                className={
                  isMobile
                    ? "text-foreground text-sm font-light text-center"
                    : "text-foreground text-lg font-light"
                }
              >
                {category.description}
              </p>
            )}
          </motion.div>

          <FormPreview
            formData={formData ?? null}
            onSubmit={(e) => {
              e.preventDefault()
              form.handleSubmit()
            }}
            form={form}
            onFileChange={onfileChange}
            isError={isError}
            isSubmitting={CreatTicketMutation.isPending}
          />
        </div>
      </div>
    </>
  )
}