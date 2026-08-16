import React from 'react'
import type { Service } from "@/types/types"
import { Search } from "lucide-react"
import { useEffect } from "react"
import { Input } from "@/components/ui/input"
interface catalogSearchBaProps {
  searchTerm: string
  setSearchTerm: React.Dispatch<React.SetStateAction<string>>
}

export default function CatalogSearchBar({
  searchTerm,
  setSearchTerm
}: catalogSearchBaProps) {
  return (
    
    <div className="relative  ">
      <Input
        type="text"
        placeholder="What do you need help with? e.g. 'Reset Password', 'Payment Problem'"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="border-5  pl-12 w-full h-12 text-base rounded-2xl shadow-sm transition-all duration-200 placeholder:text-gray-600 placeholder:font-medium"
      />
      <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
        <Search className="text-gray-500 h-5 w-5" />
      </div>
      {searchTerm && (
        <button
          onClick={() => setSearchTerm("")}
          className="absolute inset-y-0 right-0 flex items-center pr-4 text-gray-400 hover:text-gray-600 transition-colors"
          aria-label="Clear search"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      )}
    </div>
  )
}
