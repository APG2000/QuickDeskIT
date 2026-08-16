
export interface WorkerProfileRead {
  id: number
  workerID: string
  workerName: string
  organizationID: number
  available: boolean
  unavailableUntil: string | null   
  maxWorkload: number | null
  updatedAt: string
}

export interface WorkerSpecializationRead {
  id: number
  workerID: string
  categoryID: number
  categoryName: string              
  createdAt: string
}

export interface WorkerWithSpecializations {
  profile: WorkerProfileRead
  specializations: WorkerSpecializationRead[]
  currentWorkload: number           
}


export interface WorkerProfileCreate {
  workerID: string
  workerName: string
  organizationID: number
  maxWorkload?: number | null
}

export interface WorkerAvailabilityUpdate {
  available: boolean
  unavailableUntil?: string | null  
}

export interface WorkerProfileUpdate {
  maxWorkload?: number | null      
}

export interface WorkerSpecializationCreate {
  workerID: string
  categoryID: number
}

export function getWorkerStatus(profile: WorkerProfileRead): {
  label: string
  variant: "available" | "unavailable"
} {
  if (!profile.available) {
    if (profile.unavailableUntil) {
      const until = new Date(profile.unavailableUntil)
      if (until < new Date()) {
        return { label: "Available", variant: "available" }
      }
      const date = until.toLocaleDateString("en-US", {
        day: "2-digit",
        month: "short",
      })
      return { label: `Unavailable until ${date}`, variant: "unavailable" }
    }
    return { label: "Unavailable", variant: "unavailable" }
  }
  return { label: "Available", variant: "available" }
}