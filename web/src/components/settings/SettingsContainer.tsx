import { Button } from "../ui/button"
import { Card, CardTitle } from "../ui/card"
import { useState } from "react"
import { TriangleAlert, Shield, Trash2, ShieldOff, Download } from "lucide-react"
import keycloak from "@/lib/keycloak"
import { useMutation } from "@tanstack/react-query"
import { changeUserPassword, updateUserData } from "@/Services/UserServices"
import { requestDataDeletion, downloadUserData } from "@/Services/GdprService"
import useAuthStore from "@/Store/auth.store"
import GenericModal from "../genericModal"
import { toast } from "sonner"


const DeactivateAccountModal = ({ isOpen, onClose, onConfirm }: { isOpen: boolean, onClose: () => void, onConfirm: () => void }) => (
  <GenericModal
    title="Confirm Account Deactivation"
    isOpen={isOpen}
    children={
      <span className="text-xl text-foreground font-light">
        Are you sure you want to deactivate your account?
      </span>
    }
    footer={
      <div className="flex justify-end gap-4">
        <Button variant="outline" onClick={onClose} className="cursor-pointer">
          Cancel
        </Button>
        <Button variant="destructive" onClick={onConfirm} className="cursor-pointer">
          Deactivate Account
        </Button>
      </div>
    }
  />
)

const DataDeletionModal = ({ isOpen, onClose, onConfirm, isPending }: {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  isPending: boolean
}) => (
  <GenericModal
    title="Request Data Deletion"
    isOpen={isOpen}
    onClose={onClose}
    showCloseButton={false}
    description="This action is permanent and cannot be undone."
    children={
      <div className="flex flex-col gap-3">
        <span className="text-lg bg-muted p-4 rounded-md text-foreground border border-muted">
          The following personal data will be anonymized or deleted:
        </span>
        <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-1">
          <li>Your name will be replaced with <strong>[Deleted User]</strong> on all tickets you created</li>
          <li>Your identity will be removed from all messages you sent</li>
          <li>All file attachments you uploaded in messages will be permanently deleted</li>
          <li>Your profile picture will be deleted</li>
          <li>Your account will be permanently removed</li>
        </ul>
        <p className="text-sm text-muted-foreground mt-1">
          Ticket content, message text, and operational history are preserved for platform integrity.
          You will be logged out after this operation completes.
        </p>
      </div>
    }
    footer={
      <div className="flex justify-end gap-4">
        <Button
          variant="outline"
          onClick={onClose}
          hidden={isPending}
          className="cursor-pointer"
        >
          Cancel
        </Button>
        <Button
          variant="destructive"
          onClick={onConfirm}
          disabled={isPending}
          className={isPending ? "bg-gray-400 cursor-not-allowed" : "cursor-pointer"}
        >
          {isPending ? "Processing..." : "Delete My Data"}
        </Button>
      </div>
    }
  />
)

export default function SettingsContainer() {
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false)
  const [showDataDeletionModal, setShowDataDeletionModal] = useState(false)
  const { user } = useAuthStore()

  const handleLogOut = () => {
    keycloak.logout();
  }

  const updatePasswordMutation = useMutation({
    mutationFn: ({ userId }: { userId: string }) => changeUserPassword(userId),
    onSuccess: () => {
      setShowChangePasswordModal(false)
      handleLogOut()
    },
    onError: () => {
      toast.error("Failed to change password. Invalid credentials.", {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      })
    }
  })

  const ChangePasswordModal = ({ onClose }: { onClose: () => void }) => (
    <GenericModal
      title="Change Password"
      isOpen={true}
      description="Are you sure you want to change your password? An email with instructions to reset your password will be sent to your registered email address"
      onClose={onClose}
      showCloseButton={false}
      children={
        <div className="flex">
          <span className="text-lg bg-muted p-4 rounded-md text-foreground border border-muted">
            You will be logged out. Please log in again after resetting your password.
          </span>
        </div>
      }
      footer={
        <div className="flex justify-end gap-4">
          <Button
            variant="outline"
            hidden={updatePasswordMutation.isPending}
            onClick={() => { onClose(); }}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            hidden={updatePasswordMutation.isPending}
            onClick={() => updatePasswordMutation.mutate({ userId: useAuthStore.getState().user!.userId })}
            className={updatePasswordMutation.isPending ? "bg-gray-400 cursor-not-allowed" : "bg-chart-1 hover:bg-green-500 cursor-pointer dark:bg-orange-500 dark:text-white"}
          >
            Change Password
          </Button>
        </div>
      }
    />
  )

  const deactivateAccountMutation = useMutation({
    mutationFn: () => updateUserData(user!.userId, { "enabled": false }),
    onSuccess: () => keycloak.logout(),
    onError: () => toast.error("Error deactivating account"),
  })

  const dataDeletionMutation = useMutation({
    mutationFn: () => requestDataDeletion(user!.userId),
    onSuccess: () => {
      setShowDataDeletionModal(false)
      toast.success("Your data has been anonymized. You will now be logged out.")
      setTimeout(() => keycloak.logout(), 2000)
    },
    onError: () => {
      setShowDataDeletionModal(false)
      toast.error("An error occurred while processing your request. Please try again.")
    },
  })


  const downloadMutation = useMutation({
    mutationFn: () => downloadUserData(user!.userId),
    onSuccess: () => {
      toast.success("Your data export is ready. Check your downloads folder.", {
        duration: 5000,
      })
    },
    onError: () => {
      toast.error("An error occurred while exporting your data. Please try again.")
    },
  })

  return (
    <div>
      <span className="font-extralight text-2xl">Manage your account settings and preferences</span>

      <Card className="mt-6 p-6 bg-card max-w-4xl">
        <CardTitle className="flex flex-row items-center gap-1 text-lg font-semibold">
          <Shield className="text-chart-1 dark:text-orange-500" />
          Security Settings
        </CardTitle>
        <div className="flex flex-col gap-6 mt-4">
          <div className="flex flex-col items-start">
            <span className="font-medium">Password</span>
            <span className="text-sm font-light text-muted-foreground">
              Change your account password regularly to keep your account secure.
            </span>
            <Button
              className="mt-5 bg-chart-1 hover:bg-chart-1 cursor-pointer dark:bg-orange-500 dark:text-white"
              size="sm"
              onClick={() => setShowChangePasswordModal(true)}
            >
              Change Password
            </Button>
          </div>
        </div>
      </Card>

      <Card className="mt-6 p-6 bg-destructive-foreground/50 max-w-4xl">
        <CardTitle className="flex flex-row items-center gap-1 text-lg font-semibold">
          <TriangleAlert className="text-destructive dark:text-foreground" />
          <span className="text-destructive dark:text-foreground font-bold">Danger Zone</span>
        </CardTitle>

        <div className="flex flex-col gap-6 mt-4">
          <div className="flex flex-col items-start">
            <span className="font-medium text-foreground">Deactivate Account</span>
            <span className="text-sm text-foreground font-light">
              Deactivating your account will remove your access to the system.
            </span>
            <Button
              className="mt-5 cursor-pointer dark:bg-red-500"
              size="sm"
              variant="destructive"
              onClick={() => setShowDeleteModal(true)}
            >
              <Trash2 className="h-4 w-4" />
              Deactivate Account
            </Button>
          </div>


          <div className="flex flex-col items-start border-t border-border pt-6">
            <span className="font-medium text-foreground">Download My Data</span>
            <span className="text-sm text-foreground font-light">
              Download a copy of all personal data the platform holds about you,
              in accordance with GDPR (Right of Access — Art. 15).
            </span>
            <Button
              className="mt-5 cursor-pointer dark:bg-orange-500 dark:text-white"
              size="sm"
              variant="outline"
              disabled={downloadMutation.isPending}
              onClick={() => downloadMutation.mutate()}
            >
              <Download className="h-4 w-4" />
              {downloadMutation.isPending ? "Preparing..." : "Download My Data"}
            </Button>
          </div>

          <div className="flex flex-col items-start border-t border-border pt-6">
            <span className="font-medium text-foreground">Request Data Deletion</span>
            <span className="text-sm text-foreground font-light">
              Permanently remove your personal data from the platform in accordance with GDPR
              (Right to be Forgotten). This action is irreversible.
            </span>
            <Button
              className="mt-5 cursor-pointer"
              size="sm"
              variant="destructive"
              onClick={() => setShowDataDeletionModal(true)}
            >
              <ShieldOff className="h-4 w-4" />
              Delete My Data
            </Button>
          </div>
        </div>
      </Card>

      {showDeleteModal && (
        <DeactivateAccountModal
          isOpen={showDeleteModal}
          onClose={() => setShowDeleteModal(false)}
          onConfirm={() => deactivateAccountMutation.mutate()}
        />
      )}

      {showChangePasswordModal && (
        <ChangePasswordModal onClose={() => setShowChangePasswordModal(false)} />
      )}

      {showDataDeletionModal && (
        <DataDeletionModal
          isOpen={showDataDeletionModal}
          onClose={() => setShowDataDeletionModal(false)}
          onConfirm={() => dataDeletionMutation.mutate()}
          isPending={dataDeletionMutation.isPending}
        />
      )}
    </div>
  )
}