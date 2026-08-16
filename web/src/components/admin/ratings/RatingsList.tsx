import { RatingListItem } from "@/components/admin/ratings/RatingListItem"
import { RatingsFilter, type RatingsFilterState } from "@/components/admin/ratings/RatingsFilter"
import type { TicketRatingFromAPI } from "@/Services/TicketRatingService"
import { useState, useMemo } from "react"

type RatingsListProps = {
  ratings: TicketRatingFromAPI[]
}

export function RatingsList({ ratings }: RatingsListProps) {
  const [filters, setFilters] = useState<RatingsFilterState>({
    minRating: null,
    maxRating: null,
    startDate: null,
    endDate: null,
    creatorName: null,
    technicianName: null,
    sortBy: "newest",
  })

  // Extract unique creators and technicians
  const allCreators = useMemo(
    () => [...new Set(ratings.map((r) => r.creatorName).filter(Boolean))].sort(),
    [ratings]
  )
  const allTechnicians = useMemo(
    () => [...new Set(ratings.map((r) => r.technicianName).filter(Boolean))].sort(),
    [ratings]
  )

  // Apply filters and sorting
  const filteredRatings = useMemo(() => {
    let result = [...ratings]

    // Filter by rating
    if (filters.minRating !== null && filters.maxRating !== null) {
      result = result.filter((r) => r.rating >= filters.minRating! && r.rating <= filters.maxRating!)
    }

    // Filter by date range
    if (filters.startDate) {
      const startDate = new Date(filters.startDate).getTime()
      result = result.filter((r) => new Date(r.createdAt).getTime() >= startDate)
    }
    if (filters.endDate) {
      const endDate = new Date(filters.endDate).getTime()
      result = result.filter((r) => new Date(r.createdAt).getTime() <= endDate)
    }

    // Filter by creator
    if (filters.creatorName) {
      result = result.filter((r) => r.creatorName === filters.creatorName)
    }

    // Filter by technician
    if (filters.technicianName) {
      result = result.filter((r) => r.technicianName === filters.technicianName)
    }

    // Apply sorting
    switch (filters.sortBy) {
      case "newest":
        result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        break
      case "oldest":
        result.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        break
      case "highest-rating":
        result.sort((a, b) => b.rating - a.rating)
        break
      case "lowest-rating":
        result.sort((a, b) => a.rating - b.rating)
        break
      case "name-asc":
        result.sort((a, b) => a.serviceName.localeCompare(b.serviceName))
        break
      case "name-desc":
        result.sort((a, b) => b.serviceName.localeCompare(a.serviceName))
        break
    }

    return result
  }, [ratings, filters])

  if (ratings.length === 0) {
    return <p className="text-sm text-gray-500">No ratings available for this organization yet.</p>
  }

  return (
    <div className="space-y-5">
      <RatingsFilter
        onFilterChange={setFilters}
        allCreators={allCreators}
        allTechnicians={allTechnicians}
      />

      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-600">
          Showing <span className="font-semibold text-gray-900">{filteredRatings.length}</span> of{" "}
          <span className="font-semibold text-gray-900">{ratings.length}</span> ratings
        </p>
      </div>

      {filteredRatings.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <p className="text-gray-500">No ratings match your filters. Try adjusting your criteria.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRatings.map((rating) => (
            <RatingListItem key={`${rating.ticketId}-${rating.createdAt}`} {...rating} />
          ))}
        </div>
      )}
    </div>
  )
}
