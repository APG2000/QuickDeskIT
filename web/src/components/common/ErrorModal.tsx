import { AlertCircle, X } from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"

interface ErrorModalProps {
  message: string | null
  onClose: () => void
  title?: string
  closeLabel?: string
}

export default function ErrorModal({
  message,
  onClose,
  title = "Error",
  closeLabel = "Close",
}: ErrorModalProps) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden"
            initial={{ scale: 0.95, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <div className="border-b border-zinc-200 dark:border-zinc-800 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-500/10">
                  <AlertCircle className="h-6 w-6 text-red-600" />
                </div>

                <div>
                  <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                    {title}
                  </h2>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    Please review the issue below
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-6">
              <p className="text-base leading-7 text-zinc-700 dark:text-zinc-200 break-words">
                {message}
              </p>
            </div>

            <div className="px-6 pb-6 flex justify-end">
              <button
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-medium px-5 py-2.5 transition-colors"
                onClick={onClose}
                autoFocus
              >
                <X className="h-4 w-4" />
                {closeLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}