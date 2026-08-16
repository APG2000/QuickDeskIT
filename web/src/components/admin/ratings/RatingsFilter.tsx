import { ChevronDown, X, Filter } from "lucide-react"
import { useState, type MouseEvent } from "react"

// Add styles at the top
const filterStyles = `
  @keyframes fadeInUp {
    from {
      opacity: 0;
      transform: translateY(-8px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes scaleIn {
    from {
      opacity: 0;
      transform: scale(0.95) translate(0, -20px);
    }
    to {
      opacity: 1;
      transform: scale(1) translate(0, 0);
    }
  }

  .animate-fade-in {
    animation: fadeInUp 0.4s ease-out forwards;
    opacity: 0;
  }

  .animate-scale-in {
    animation: scaleIn 0.3s ease-out;
  }
`

export type RatingsFilterState = {
  minRating: number | null
  maxRating: number | null
  startDate: string | null
  endDate: string | null
  creatorName: string | null
  technicianName: string | null
  sortBy: "newest" | "oldest" | "highest-rating" | "lowest-rating" | "name-asc" | "name-desc"
}

type RatingsFilterProps = {
  onFilterChange: (filters: RatingsFilterState) => void
  allCreators: string[]
  allTechnicians: string[]
}

const SORT_OPTIONS = [
  { value: "newest" as const, label: "Newest First" },
  { value: "oldest" as const, label: "Oldest First" },
  { value: "highest-rating" as const, label: "Highest Rating" },
  { value: "lowest-rating" as const, label: "Lowest Rating" },
  { value: "name-asc" as const, label: "Name (A-Z)" },
  { value: "name-desc" as const, label: "Name (Z-A)" },
]

export function RatingsFilter({ onFilterChange, allCreators, allTechnicians }: RatingsFilterProps) {
  const [filters, setFilters] = useState<RatingsFilterState>({
    minRating: null,
    maxRating: null,
    startDate: null,
    endDate: null,
    creatorName: null,
    technicianName: null,
    sortBy: "newest",
  })

  const [isExpanded, setIsExpanded] = useState(false)

  const handleRatingChange = (min: number | null, max: number | null) => {
    const newFilters = { ...filters, minRating: min, maxRating: max }
    setFilters(newFilters)
    onFilterChange(newFilters)
  }

  const handleDateChange = (field: "startDate" | "endDate", value: string) => {
    const newFilters = { ...filters, [field]: value || null }
    setFilters(newFilters)
    onFilterChange(newFilters)
  }

  const handleCreatorChange = (creator: string | null) => {
    const newFilters = { ...filters, creatorName: creator }
    setFilters(newFilters)
    onFilterChange(newFilters)
  }

  const handleTechnicianChange = (technician: string | null) => {
    const newFilters = { ...filters, technicianName: technician }
    setFilters(newFilters)
    onFilterChange(newFilters)
  }

  const handleSortChange = (sort: RatingsFilterState["sortBy"]) => {
    const newFilters = { ...filters, sortBy: sort }
    setFilters(newFilters)
    onFilterChange(newFilters)
  }

  const handleReset = () => {
    const defaultFilters: RatingsFilterState = {
      minRating: null,
      maxRating: null,
      startDate: null,
      endDate: null,
      creatorName: null,
      technicianName: null,
      sortBy: "newest",
    }
    setFilters(defaultFilters)
    onFilterChange(defaultFilters)
  }

  const hasActiveFilters =
    filters.minRating !== null ||
    filters.maxRating !== null ||
    filters.startDate !== null ||
    filters.endDate !== null ||
    filters.creatorName !== null ||
    filters.technicianName !== null ||
    filters.sortBy !== "newest"

  return (
    <div className="relative">
      {/* Filter Button */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="inline-flex items-center gap-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white px-4 py-2.5 text-sm font-semibold transition-colors duration-200 cursor-pointer"
      >
        <Filter className="h-4 w-4" />
        Filters
        {hasActiveFilters && (
          <span className="ml-1 inline-flex h-2 w-2 rounded-full bg-yellow-300"></span>
        )}
      </button>

      {/* Animated Filter Panel */}
      <div
        className={`fixed inset-0 z-40 transition-opacity duration-300 ${
          isExpanded ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setIsExpanded(false)}
      >
        <div className="absolute inset-0 bg-black/20"></div>
      </div>

      <div
        className={`absolute top-0 left-0 z-50 rounded-2xl border border-gray-200 bg-white shadow-lg transition-all duration-300 origin-top-left ${
          isExpanded
            ? "opacity-100 scale-100 visible animate-scale-in"
            : "opacity-0 scale-95 invisible"
        }`}
        style={{
          width: "clamp(300px, 90vw, 600px)",
        }}
        onClick={(e: any) => e.stopPropagation()}
      >
        <div className="p-5">
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-semibold text-gray-900">Filters</h3>
            <button
              onClick={() => setIsExpanded(false)}
              className="rounded-lg p-1 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>

          {/* Filters Content */}
          <div className="space-y-5 max-h-[calc(100vh-200px)] overflow-y-auto">
          {/* Rating Filter */}
          <div className="animate-fade-in" style={{ animationDelay: "0ms" }}>
            <label className="block text-sm font-semibold text-gray-900 mb-3">
              Rating (Stars)
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleRatingChange(null, null)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                  filters.minRating === null && filters.maxRating === null
                    ? "bg-orange-600 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                All
              </button>
              {[5, 4, 3, 2, 1].map((stars) => (
                <button
                  key={stars}
                  onClick={() => handleRatingChange(stars, stars)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                    filters.minRating === stars && filters.maxRating === stars
                      ? "bg-amber-500 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {stars}★
                </button>
              ))}
            </div>
          </div>

          {/* Date Range Filter */}
          <div className="animate-fade-in" style={{ animationDelay: "50ms" }}>
            <label className="block text-sm font-semibold text-gray-900 mb-3">
              Date Range
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-gray-600 mb-1">From</label>
                <input
                  type="date"
                  value={filters.startDate || ""}
                  onChange={(e) => handleDateChange("startDate", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1">To</label>
                <input
                  type="date"
                  value={filters.endDate || ""}
                  onChange={(e) => handleDateChange("endDate", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Creator Filter */}
          {allCreators.length > 0 && (
            <div className="animate-fade-in" style={{ animationDelay: "100ms" }}>
              <label className="block text-sm font-semibold text-gray-900 mb-3">
                Created By
              </label>
              <select
                value={filters.creatorName || ""}
                onChange={(e) => handleCreatorChange(e.target.value || null)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200 cursor-pointer"
              >
                <option value="">All Creators</option>
                {allCreators.map((creator) => (
                  <option key={creator} value={creator}>
                    {creator}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Technician Filter */}
          {allTechnicians.length > 0 && (
            <div className="animate-fade-in" style={{ animationDelay: "150ms" }}>
              <label className="block text-sm font-semibold text-gray-900 mb-3">
                Assigned To
              </label>
              <select
                value={filters.technicianName || ""}
                onChange={(e) => handleTechnicianChange(e.target.value || null)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200 cursor-pointer"
              >
                <option value="">All Technicians</option>
                {allTechnicians.map((tech) => (
                  <option key={tech} value={tech}>
                    {tech}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Sort Filter */}
          <div className="animate-fade-in" style={{ animationDelay: "200ms" }}>
            <label className="block text-sm font-semibold text-gray-900 mb-3">
              Sort By
            </label>
            <select
              value={filters.sortBy}
              onChange={(e) => handleSortChange(e.target.value as RatingsFilterState["sortBy"])}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200 cursor-pointer"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Button */}
          {hasActiveFilters && (
            <button
              onClick={handleReset}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 transition animate-fade-in cursor-pointer"
              style={{ animationDelay: "250ms" }}
            >
              <X className="h-4 w-4" />
              Clear All Filters
            </button>
          )}
          </div>
        </div>
      </div>
    </div>
  )
}

<style>{`
  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: translateY(-8px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .animate-fade-in {
    animation: fadeIn 0.4s ease-out forwards;
    opacity: 0;
  }
`}</style>