import { toast } from "sonner"
import * as z from "zod"
import { useForm } from "@tanstack/react-form"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Mail } from "lucide-react"
import { sendVerificationEmail, UpdateUserProfile } from "@/Services/UserServices"
import useAuthStore from "@/Store/auth.store"
import { useMutation } from "@tanstack/react-query"
import keycloak from "@/lib/keycloak"
import GenericModal from "../genericModal"
import { useState } from "react"
import { useIsMobile } from "@/hooks/use-mobile"
export function EditProfileForm(props: { user_id?: string }) {
  const { setUser, user } = useAuthStore()
  const [updateEmailModalOpen, setUpdateEmailModalOpen] = useState(false)
  const [pendingEmail, setPendingEmail] = useState("")
  const isMobile = useIsMobile()
  const handleLogOut = () => {
    keycloak.logout();
  }
  const userInforMutations = useMutation({
    mutationFn: ({ userId, data }: { userId: string; data: object }) =>
      UpdateUserProfile(userId, data),
    onSuccess: () => {
      toast.success("Profile updated successfully!", {
        style: {
          backgroundColor: "green",
          color: "white",
          fontSize: "16px",
        },
      })

    },
    onError: () => {
      toast.error("Error updating Profile.", {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      })
    },
  })

  const updateEmailMutation = useMutation({
    mutationFn: ({ userId, email }: { userId: string; email: string }) =>
      sendVerificationEmail(userId, email),
    onSuccess: () => {
      toast.success("Verification email sent! Please check your inbox.", {
        style: {
          backgroundColor: "green",
          color: "white",
          fontSize: "16px",
        },
      })
      handleLogOut()

    },

    onError: () => {
      toast.error("Error sending verification email. Please try again.", {
        style: {
          backgroundColor: "red",
          color: "white",
          fontSize: "16px",
        },
      })
    },
  })
  const handleUpdateEmail = (email) => {
    setPendingEmail(email)
    setUpdateEmailModalOpen(true)
  }

  const ChangeEmailModalConfirmModal = () => {
    return (
      <GenericModal
        title="Confirm Email Change"
        children="Changing your email will require you to verify the new email address. You will be logged out and need to log in again after verifying."
        isOpen={updateEmailModalOpen}
        showCloseButton={false}
        footer={(
          <div className="flex justify-end gap-4">
            <Button variant="outline" onClick={() => setUpdateEmailModalOpen(false)} className="cursor-pointer">
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="cursor-pointer"
              onClick={() => {
                updateEmailMutation.mutate({ userId: props.user_id!, email: pendingEmail })
                setUpdateEmailModalOpen(false)
                setPendingEmail("")
              }}
            >
              Confirm
            </Button>
          </div>
        )}
      />
    )
  }



  const form = useForm({
    defaultValues: {
      name: "",
      last_name: "",
      email: "",
    },
    onSubmit: async ({ value }) => {
      const payload: Record<string, string> = {}

      if (value.email){
        // updateEmailMutation.mutate({ userId: props.user_id!, email: value.email })
        handleUpdateEmail(value.email)
        return

      }

      if (value.name) payload.firstName = value.name
      if (value.last_name) payload.lastName = value.last_name
      if (value.email) payload.email = value.email

      if (Object.keys(payload).length === 0) {
        toast.error("No changes to update.")
        return
      }

      if (!props.user_id) {
        toast.error("User ID is missing. Cannot update profile.")
        return
      }

      userInforMutations.mutate(
        { userId: props.user_id, data: payload },
        {
          onSuccess: () => {
            if (user) setUser({ ...user, ...payload })
            form.reset()
          },
        }
      )
    },
  })

  return (
    <>

    <Card className="w-full border-0 shadow-none">
      <CardContent>
        <form
          id="update-profile-form"
          onSubmit={(e) => {
            e.preventDefault()
            form.handleSubmit()
          }}
        >
          <span className="flex text-xl mb-5">Edit your Account</span>
          <FieldGroup className={`${isMobile ? 'flex-col' : 'flex-row'} gap-4`}>
            <form.Field
              name="name"
              validators={{
                onChange: ({ value }) => {
                  if (value && value.length > 0 && value.length < 3) {
                    return { message: "Invalid name" }
                  }
                  return undefined
                },
              }}
              children={(field) => {
                const isInvalid =
                  field.state.meta.isTouched && !field.state.meta.isValid
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor={field.name}>Name</FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="Your Name"
                      aria-invalid={isInvalid}
                    />
                    {isInvalid && (
                      <FieldError errors={field.state.meta.errors} />
                    )}
                  </Field>
                )
              }}
            />
            <form.Field
              name="last_name"
              validators={{
                onChange: ({ value }) => {
                  if (value && value.length > 0 && value.length < 5) {
                    return { message: "Invalid last name" }
                  }
                  return undefined
                },
              }}
              children={(field) => {
                const isInvalid =
                  field.state.meta.isTouched && !field.state.meta.isValid
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor={field.name}>Last Name</FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="Your last name"
                      aria-invalid={isInvalid}
                    />
                    {isInvalid && (
                      <FieldError errors={field.state.meta.errors} />
                    )}
                  </Field>
                )
              }}
            />
          </FieldGroup>

          <FieldGroup className="flex flex-row mt-5 max-w-md">
            <form.Field
              name="email"
              validators={{
                onChange: ({ value }) => {
                  if (
                    value &&
                    value.length > 0 &&
                    !z.string().email().safeParse(value).success
                  ) {
                    return { message: "Invalid email address" }
                  }
                  return undefined
                },
              }}
              children={(field) => {
                const isInvalid =
                  field.state.meta.isTouched && !field.state.meta.isValid
                return (
                  <Field data-invalid={isInvalid}>
                    <div className="items-center flex flex-row">
                      <Mail className="inline mr-2 h-4 w-4 text-muted-foreground" />
                      <FieldLabel htmlFor={field.name}>Email</FieldLabel>
                    </div>
                    <Input
                      id={field.name}
                      name={field.name}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="email@example.com"
                      aria-invalid={isInvalid}
                    />
                    {isInvalid && (
                      <FieldError errors={field.state.meta.errors} />
                    )}
                  </Field>
                )
              }}
            />
            
          </FieldGroup>
          
        </form>
      </CardContent>
      <CardFooter>
        <Field orientation="horizontal">
          <Button
            type="button"
            variant="outline"
            className="cursor-pointer"
            onClick={() => form.reset()}
          >
            Reset
          </Button>
          <Button
            type="submit"
            className="bg-chart-1 dark:bg-orange-500 dark:text-white hover:bg-green-500 cursor-pointer"
            form="update-profile-form"
            disabled={userInforMutations.isPending}
          >
            {userInforMutations.isPending ? "Saving..." : "Submit"}
          </Button>
        </Field>
      </CardFooter>
    </Card>

    
    <ChangeEmailModalConfirmModal />
    </>
  )
}