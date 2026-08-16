
import { createFileRoute } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import type { UserResponse } from "@/types/types"
import {
  WorkersManagementTable,
  type Worker,
} from "@/components/admin/Workers/WorkersManagementTable"
import { WorkerProfileModal } from "@/components/admin/Workers/WorkerProfileModal"
import { Button } from "@/components/ui/button"
import GenericModal from "@/components/genericModal"
import { get_all_roles } from "@/Services/RolesService"
import { getUsersByOrgId, updateUserRole } from "@/Services/UserServices"
import { getAllWorkersWithSpecializations } from "@/Services/WorkerSpecializationService"
import type { WorkerWithSpecializations } from "@/types/workerProfile"


const ORG_ID = 1

// ── Route ─────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin/organization/workers")({
  component: WorkersPage,
})

// ── Mapper ───────────────────────────────────────────────────────────────────

function mapUserToWorker(u: UserResponse): Worker {
  const name = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim()
  return {
    id: u.userID,
    name: name || u.username,
    email: u.email ?? "",
    active: u.enabled,
    role: String(u.role),
  }
}

// ── Page component ────────────────────────────────────────────────────────────

export default function WorkersPage() {
  const queryClient = useQueryClient()

  // ── State ──────────────────────────────────────────────────────────────────
  const [workerList, setWorkerList] = useState<Worker[]>([])
  const [profiles, setProfiles] = useState<WorkerWithSpecializations[]>([])
  const [profilesLoading, setProfilesLoading] = useState(false)

  // Change-role modal state
  const [roleModalOpen, setRoleModalOpen] = useState(false)
  const [userToEdit, setUserToEdit] = useState<Worker | null>(null)
  const [newRole, setNewRole] = useState<string>("")

  // Profile modal state
  const [profileModal, setProfileModal] = useState<{
    open: boolean
    workerId: string
    workerName: string
  }>({ open: false, workerId: "", workerName: "" })

  // ── Queries ────────────────────────────────────────────────────────────────

  const rolesQuery = useQuery({
    queryKey: ["AllRoles"],
    queryFn: get_all_roles,
  })

  const workersQuery = useQuery({
    queryKey: ["organizationWorkers"],
    queryFn: () => getUsersByOrgId(ORG_ID),
  })

  // ── Load worker profiles from worker-specializations API ──────────────────

  const loadProfiles = () => {
    setProfilesLoading(true)
    getAllWorkersWithSpecializations(ORG_ID)
      .then(setProfiles)
      .catch((e) => {
        console.error("[WorkersPage] failed to load worker profiles:", e)
        // Non-fatal — table degrades gracefully without profile columns
      })
      .finally(() => setProfilesLoading(false))
  }

  useEffect(() => { loadProfiles() }, [])

  // Sync Keycloak users into workerList state
  useEffect(() => {
    if (workersQuery.data) {
      setWorkerList(workersQuery.data.map(mapUserToWorker))
    }
  }, [workersQuery.data])

  // Sync current role when the user-to-edit changes
  useEffect(() => {
    if (userToEdit && rolesQuery.data?.length) {
      const current = rolesQuery.data.find((r: any) => r.name === userToEdit.role)
      setNewRole(current?.name ?? rolesQuery.data[0].name)
    }
  }, [userToEdit, rolesQuery.data])

  // ── Mutations ──────────────────────────────────────────────────────────────

  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      updateUserRole(userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizationWorkers"] })
      setRoleModalOpen(false)
      toast.success("User role updated successfully!", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      })
    },
    onError: (error) => {
      console.error("Error updating user role:", error)
      toast.error("Error updating user role. Please try again.", {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      })
    },
  })

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleChangeRole = (worker: Worker) => {
    setUserToEdit(worker)
    setRoleModalOpen(true)
  }

  const handleViewProfile = (workerId: string, workerName: string) => {
    setProfileModal({ open: true, workerId, workerName })
  }

  const handleProfileSaved = () => {
    // Reload profiles to refresh the table
    loadProfiles()
  }

  const handleSaveRole = (role: string) => {
    if (role === userToEdit?.role) {
      setRoleModalOpen(false)
      return
    }
    if (userToEdit && role) {
      updateRoleMutation.mutate({ userId: userToEdit.id, role })
    }
  }

  // ── Role modal content ─────────────────────────────────────────────────────

  const RoleModalContent = () => {
    if (!userToEdit) return null
    return (
      <div className="flex flex-col">
        <div className="flex items-center gap-3 bg-amber-50 p-4 rounded-lg shadow-sm">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-amber-200 text-amber-700 text-xl font-bold">
            {userToEdit.name?.[0] ?? "?"}
          </span>
          <div>
            <div className="font-semibold text-amber-900">{userToEdit.name}</div>
            <div className="text-sm text-amber-700">
              <span className="font-medium">Role:</span> {userToEdit.role}
            </div>
            <div className="text-xs text-amber-600 mt-1">
              Status:{" "}
              <span className={userToEdit.active ? "text-green-600" : "text-red-600"}>
                {userToEdit.active ? "Active" : "Inactive"}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4">
          <label className="mb-2 font-semibold text-amber-700 flex items-center gap-2">
            Select New Role:
          </label>
          <select
            className="w-full p-2 border border-amber-300 rounded-lg focus:ring-2 focus:ring-amber-400 transition-all bg-white shadow-sm"
            value={newRole}
            onChange={(e) => setNewRole(e.target.value)}
          >
            {rolesQuery.data?.map((role: any) => (
              <option key={role.id} value={role.name}>
                {role.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="flex items-center justify-center h-full">
      <WorkersManagementTable
        workers={workerList}
        workerProfiles={profiles}
        profilesLoading={profilesLoading}
        onChangeRole={handleChangeRole}
        onViewProfile={handleViewProfile}
      />

      {/* Worker profile + specializations modal */}
      <WorkerProfileModal
        isOpen={profileModal.open}
        onClose={() => setProfileModal((s) => ({ ...s, open: false }))}
        workerId={profileModal.workerId}
        workerName={profileModal.workerName}
        organizationId={ORG_ID}
        onSaved={handleProfileSaved}
      />

      {/* Change role modal (unchanged) */}
      <GenericModal
        isOpen={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title="Change Worker Role"
        description="Select a new role for the worker."
        footer={
          <div className="flex flex-row justify-around gap-4">
            <Button
              className="px-4 py-2 bg-black text-white rounded cursor-pointer"
              onClick={() => setRoleModalOpen(false)}
            >
              Close
            </Button>
            {newRole !== userToEdit?.role && (
              <Button
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 cursor-pointer"
                onClick={() => handleSaveRole(newRole)}
                disabled={updateRoleMutation.isPending}
              >
                {updateRoleMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            )}
          </div>
        }
      >
        <RoleModalContent />
      </GenericModal>
    </div>
  )
}