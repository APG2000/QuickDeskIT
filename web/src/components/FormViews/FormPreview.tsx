import { motion } from "framer-motion"
import { FileQuestion } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import type { fieldResponse } from "@/types/fieldTypes"
import type { Formulario } from "@/types/types"
import { useIsMobile } from "@/hooks/use-mobile"

interface FormPreviewProps {
  formData: Formulario | null
  onSubmit: (e: React.FormEvent) => void
  form: any
  onFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void
  isError: boolean
  isSubmitting?: boolean
}

export function FormPreview({ formData, onSubmit, form, onFileChange, isError, isSubmitting }: FormPreviewProps) {
  const isMobile = useIsMobile();

 


  if (!formData ||isError ) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className={isMobile ? "p-3  rounded-2xl flex flex-col items-center justify-center min-h-[200px] w-full" : "md:w-2/3 p-8 rounded-2xl flex flex-col items-center justify-center min-h-[400px]"}
      >
        <FileQuestion className={isMobile ? "w-8 h-8 text-foreground font-light mb-2" : "w-16 h-16 text-foreground font-light mb-4"} />
        <h3 className={isMobile ? "text-base font-bold mb-1" : "text-xl font-bold mb-2"}>
          This Service is Not Available Yet
        </h3>
        <p className={isMobile ? "text-foreground font-light text-center text-xs" : "text-foreground font-light text-center"}>
          The form for this service has not been created yet. Please check back later or contact support for assistance.
        </p>
      </motion.div>
    )
  }

  return (
    <motion.form
      onSubmit={onSubmit}
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className={isMobile ? "w-full mt-10 border-2 rounded-2xl shadow-lg max-h-[80vh] overflow-y-auto" : "md:w-2/3 border-2 rounded-2xl shadow-2xl max-h-[80vh] overflow-y-auto"}
    >
      {/* Header with gradient */}
      <div className={isMobile ? "p-3" : "p-6"}>
        <h3 className={isMobile ? "text-lg font-bold mb-1" : "text-2xl font-bold mb-2"}>{formData.name}</h3>
        {formData.description && (
          <p className={isMobile ? "text-foreground font-light text-xs" : "text-foreground font-light text-lg"}>{formData.description}</p>
        )}
      </div>

      {/* Form fields */}
      <div className={isMobile ? "p-3 space-y-4" : "p-8 space-y-6"}>
        {formData.fields
          .slice()
          .sort((a: fieldResponse, b: fieldResponse) => (a.order ?? 0) - (b.order ?? 0))
          .map((field: fieldResponse, index: number) => (
            <form.Field key={field._id} name={field.name}>
              {(fieldApi: any) => (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.05 }}
                  className="space-y-2"
                >
                  <label className={isMobile ? "block text-base font-bold" : "block text-xl font-bold"}>
                    {field.label}
                    {field.required && <span className="text-red-500 ml-1">*</span>}
                  </label>

                  {field.description && (
                    <p className={isMobile ? "text-xs text-foreground font-light mb-1" : "text-lg text-foreground font-light mb-2"}>{field.description}</p>
                  )}

                  {/* Text Input */}
                  {field.type === "text" && (
                    <Input
                      placeholder={field.placeholder}
                      value={fieldApi.state.value || ""}
                      onChange={(e) => fieldApi.handleChange(e.target.value)}
                      required={field.required}
                      className={isMobile ? "text-xs h-8 px-2 focus:border-orange-500 focus:ring-orange-500" : "focus:border-orange-500 focus:ring-orange-500"}
                    />
                  )}

                  {/* Number Input */}
                  {field.type === "number" && (
                    <Input
                      type="number"
                      placeholder={field.placeholder}
                      value={fieldApi.state.value || ""}
                      onChange={(e) => fieldApi.handleChange(e.target.value)}
                      required={field.required}
                      className={isMobile ? "text-xs h-8 px-2 focus:border-orange-500 focus:ring-orange-500" : "focus:border-orange-500 focus:ring-orange-500"}
                    />
                  )}

                  {/* Email Input */}
                  {field.type === "email" && (
                    <Input
                      type="email"
                      placeholder={field.placeholder}
                      value={fieldApi.state.value || ""}
                      onChange={(e) => fieldApi.handleChange(e.target.value)}
                      required={field.required}
                      className={isMobile ? "text-xs h-8 px-2 focus:border-orange-500 focus:ring-orange-500" : "focus:border-orange-500 focus:ring-orange-500"}
                    />
                  )}

                  {/* Phone Input */}
                  {field.type === "phone" && (
                    <Input
                      type="tel"
                      placeholder={field.placeholder}
                      value={fieldApi.state.value || ""}
                      onChange={(e) => fieldApi.handleChange(e.target.value)}
                      required={field.required}
                      className={isMobile ? "text-xs h-8 px-2 focus:border-orange-500 focus:ring-orange-500" : "focus:border-orange-500 focus:ring-orange-500"}
                    />
                  )}

                  {/* Textarea */}
                  {field.type === "textarea" && (
                    <Textarea
                      placeholder={field.placeholder}
                      value={fieldApi.state.value || ""}
                      onChange={(e) => fieldApi.handleChange(e.target.value)}
                      required={field.required}
                      rows={isMobile ? 3 : 4}
                      className={isMobile ? "text-xs px-2 focus:border-orange-500 focus:ring-orange-500 resize-none" : "focus:border-orange-500 focus:ring-orange-500 resize-none"}
                    />
                  )}

                  {/* Select Dropdown */}
                  {field.type === "select" && (
                    <select
                      className={isMobile ? "w-full border rounded-md p-2 h-8 text-xs focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none transition-all" : "w-full border rounded-md p-2.5 h-10 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none transition-all"}
                      value={fieldApi.state.value || ""}
                      onChange={(e) => fieldApi.handleChange(e.target.value)}
                      required={field.required}
                    >
                      <option value="">Select one option</option>
                      {field.options?.map((opt: string) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}

                  {/* Radio Buttons */}
                  {field.type === "radio" && field.options && (
                    <div className={isMobile ? "space-y-1" : "space-y-2"}>
                      {field.options.map((option: string) => (
                        <label
                          key={option}
                          className={isMobile ? "flex items-center gap-2 p-2 border rounded-lg cursor-pointer transition-colors text-xs" : "flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors"}
                        >
                          <input
                            type="radio"
                            name={field.name}
                            value={option}
                            checked={fieldApi.state.value === option}
                            onChange={(e) => fieldApi.handleChange(e.target.value)}
                            required={field.required}
                            className={isMobile ? "w-3 h-3 text-orange-600 focus:ring-orange-500" : "w-4 h-4 text-orange-600 focus:ring-orange-500"}
                          />
                          <span className="text-xs">{option}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {/* Checkbox */}
                  {field.type === "checkbox" && (
                    <label className={isMobile ? "flex items-center gap-2 p-2 border rounded-lg cursor-pointer transition-colors text-xs" : "flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors"}>
                      <input
                        type="checkbox"
                        checked={fieldApi.state.value || false}
                        onChange={(e) => fieldApi.handleChange(e.target.checked)}
                        required={field.required}
                        className={isMobile ? "w-3 h-3 text-orange-600 rounded focus:ring-orange-500" : "w-4 h-4 text-orange-600 rounded focus:ring-orange-500"}
                      />
                      <span className="text-xs">{field.label}</span>
                    </label>
                  )}

                  {/* Date Input */}
                  {field.type === "date" && (
                    <Input
                      type="date"
                      value={fieldApi.state.value || ""}
                      onChange={(e) => fieldApi.handleChange(e.target.value)}
                      required={field.required}
                      className={isMobile ? "text-xs h-8 px-2 focus:border-orange-500 focus:ring-orange-500" : "focus:border-orange-500 focus:ring-orange-500"}
                    />
                  )}

                  {/* File Input */}
                  {field.type === "file" && (
                    <Input
                      type="file"
                      multiple
                      onChange={onFileChange}
                      required={field.required}
                      className={isMobile ? "cursor-pointer text-xs" : "cursor-pointer"}
                    />
                  )}
                </motion.div>
              )}
            </form.Field>
          ))}

        {/* Submit Button */}
        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className={isMobile ? "pt-2" : "pt-4"}
        >
          <Button
            type="submit"
            disabled={isSubmitting}
            className={
              (isMobile
                ? "w-full cursor-pointer bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-semibold py-3 text-base shadow-md hover:shadow-lg transition-all"
                : "w-full cursor-pointer bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-semibold py-6 text-lg shadow-lg hover:shadow-xl transition-all"
              ) + (isSubmitting ? " opacity-60 cursor-not-allowed" : "")
            }
          >
            {isSubmitting ? "Creating Ticket..." : "Create Ticket"}
          </Button>
        </motion.div>
      </div>
    </motion.form>
  )
}