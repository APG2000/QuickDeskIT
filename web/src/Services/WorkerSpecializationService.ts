import { apiClient } from "@/lib/api-client"
import type {
  WorkerAvailabilityUpdate,
  WorkerProfileCreate,
  WorkerProfileRead,
  WorkerProfileUpdate,
  WorkerSpecializationCreate,
  WorkerSpecializationRead,
  WorkerWithSpecializations,
} from "@/types/workerProfile"

const BASE = "/worker-specializations"

export async function createWorkerProfile(
  data: WorkerProfileCreate
): Promise<WorkerProfileRead> {
  return apiClient.post<WorkerProfileRead>(`${BASE}/profile`, data)
}

export async function getMyWorkerProfile(): Promise<WorkerProfileRead> {
  return apiClient.get<WorkerProfileRead>(`${BASE}/profile/me`)
}

/** Admin reads any worker's profile by UUID. */
export async function getWorkerProfile(
  workerId: string
): Promise<WorkerProfileRead> {
  return apiClient.get<WorkerProfileRead>(`${BASE}/profile/${workerId}`)
}

export async function updateWorkerProfile(
  workerId: string,
  data: WorkerProfileUpdate
): Promise<WorkerProfileRead> {
  return apiClient.patch<WorkerProfileRead>(`${BASE}/profile/${workerId}`, data)
}

export async function updateWorkerAvailability(
  workerId: string,
  data: WorkerAvailabilityUpdate
): Promise<WorkerProfileRead> {
  return apiClient.patch<WorkerProfileRead>(
    `${BASE}/profile/${workerId}/availability`,
    data
  )
}

export async function deleteWorkerProfile(workerId: string): Promise<void> {
  return apiClient.delete(`${BASE}/profile/${workerId}`)
}


export async function addSpecialization(
  data: WorkerSpecializationCreate
): Promise<WorkerSpecializationRead> {
  return apiClient.post<WorkerSpecializationRead>(`${BASE}/specialization`, data)
}

export async function setWorkerSpecializations(
  workerId: string,
  categoryIds: number[]
): Promise<WorkerSpecializationRead[]> {
  return apiClient.put<WorkerSpecializationRead[]>(
    `${BASE}/worker/${workerId}/specializations`,
    categoryIds
  )
}

export async function removeSpecialization(
  specializationId: number
): Promise<void> {
  return apiClient.delete(`${BASE}/specialization/${specializationId}`)
}


export async function getWorkerWithSpecializations(
  workerId: string
): Promise<WorkerWithSpecializations> {
  return apiClient.get<WorkerWithSpecializations>(`${BASE}/worker/${workerId}`)
}


export async function getAllWorkersWithSpecializations(
  orgId: number
): Promise<WorkerWithSpecializations[]> {
  return apiClient.get<WorkerWithSpecializations[]>(`${BASE}/organization/${orgId}`)
}

export async function getWorkersByCategory(
  categoryId: number
): Promise<WorkerSpecializationRead[]> {
  return apiClient.get<WorkerSpecializationRead[]>(`${BASE}/category/${categoryId}`)
}