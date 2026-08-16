import { Star } from "lucide-react"
import React from "react"


export function StarRating({ rating, total }: { rating: number; total: number }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const fill = Math.min(Math.max(rating - (star - 1), 0), 1) // 0 a 1
          return (
            <div key={star} className="relative h-5 w-5">
              {/* Estrela vazia (base) */}
              <Star className="absolute inset-0 h-5 w-5 text-gray-300" />
              {/* Estrela preenchida (clip pela percentagem) */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
              </div>
            </div>
          )
        })}
      </div>
      <p className="text-sm text-muted-foreground">
        <span className="font-bold text-foreground">{rating.toFixed(1)}</span> / 5
        <span className="ml-1 text-xs">({total} rating{total !== 1 ? "s" : ""})</span>
      </p>
    </div>
  )
}