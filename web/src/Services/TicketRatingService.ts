import { apiClient } from "@/lib/api-client";

export interface TicketRatingFromAPI {
  ticketId: number;
  rating: number;
  description: string | null;
  createdAt: string;
  category: string;
  serviceName: string;
  creatorName: string;
  technicianName: string;
  ticketCreatedAt: string;
  ticketResolvedAt: string;
}
 
export interface RatingBreakdownEntry {
  stars: number;
  count: number;
}

export interface TicketRatingOverviewFromAPI {
  organization_id: number;
  average_rating: number | null;
  total_ratings: number;
  ratings_by_star: RatingBreakdownEntry[];
  this_month_average: number | null;
  this_month_total: number;
  last_week_average: number | null;
  last_week_total: number;
  ratings: TicketRatingFromAPI[];
}

export const getTicketRating = async (ticketId: number): Promise<TicketRatingFromAPI | null> => {
  try {
    return await apiClient.get(`/tickets/${ticketId}/rating`);
  } catch (error: any) {
    if (error?.status === 404) return null;
    console.error("Error fetching ticket rating:", error);
    throw error;
  }
};

export const submitTicketRating = async (
  ticketId: number,
  rating: number,
  description?: string,
): Promise<TicketRatingFromAPI> => {
  try {
    return await apiClient.post(`/tickets/${ticketId}/rating`, {
      rating,
      description: description || null,
    });
  } catch (error) {
    console.error("Error submitting ticket rating:", error);
    throw error;
  }
};

export const getWorkerRatingSummary = async (workerId: string): Promise<{
  worker_id: string
  average_rating: number | null
  total_ratings: number
}> => {
  try {
    return await apiClient.get(`/tickets/worker/${workerId}/rating-summary`)
  } catch (error) {
    console.error("Error fetching worker rating summary:", error)
    throw error
  }
}

export const getOrganizationRatingOverview = async (
  orgId: number | string,
): Promise<TicketRatingOverviewFromAPI> => {
  try {
    return await apiClient.get(`/tickets/organization/${orgId}/rating-overview`)
  } catch (error) {
    console.error("Error fetching organization rating overview:", error)
    throw error
  }
}