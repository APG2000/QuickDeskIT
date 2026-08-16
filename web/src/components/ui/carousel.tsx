import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronLeft, ChevronRight } from "lucide-react"

interface CarouselItem {
  id: number
  title: string
  image: string
  description?: string
}

interface CarouselProps {
  items: CarouselItem[]
  autoPlayInterval?: number
}

export function Carousel({ items, autoPlayInterval = 5000 }: CarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const total = items.length

  const handlePrev = () => setActiveIndex((prev) => (prev === 0 ? total - 1 : prev - 1))
  const handleNext = () => setActiveIndex((prev) => (prev === total - 1 ? 0 : prev + 1))

  useEffect(() => {
    const interval = setInterval(() => {
      handleNext()
    }, autoPlayInterval)

    return () => clearInterval(interval)
  }, [activeIndex, autoPlayInterval])

  return (
    <div className="relative w-full max-w-7xl mx-auto h-[500px] rounded-2xl overflow-hidden shadow-2xl bg-gray-900">
      {/* Slides */}
      <AnimatePresence mode="wait">
        <motion.div
          key={items[activeIndex].id}
          className="absolute inset-0 w-full h-full"
          initial={{ opacity: 0, x: 100 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -100 }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
        >
          <img
            src={items[activeIndex].image}
            alt={items[activeIndex].title}
            className="w-full h-full object-cover"
          />

          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

          {/* Content */}
          <motion.div
            className="absolute bottom-0 left-0 right-0 p-8 md:p-12"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
          >
            <h2 className="text-white text-4xl md:text-5xl font-bold mb-3 drop-shadow-lg">
              {items[activeIndex].title}
            </h2>
            {items[activeIndex].description && (
              <p className="text-white/90 text-lg md:text-xl max-w-2xl drop-shadow-md">
                {items[activeIndex].description}
              </p>
            )}
          </motion.div>
        </motion.div>
      </AnimatePresence>

      {/* Navigation Buttons */}
      <button
        onClick={handlePrev}
        className="absolute top-1/2 left-4 -translate-y-1/2 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white rounded-full p-3 shadow-lg transition-all duration-200 hover:scale-110"
        aria-label="Previous slide"
      >
        <ChevronLeft className="w-6 h-6" />
      </button>

      <button
        onClick={handleNext}
        className="absolute top-1/2 right-4 -translate-y-1/2 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white rounded-full p-3 shadow-lg transition-all duration-200 hover:scale-110"
        aria-label="Next slide"
      >
        <ChevronRight className="w-6 h-6" />
      </button>

      {/* Indicators */}
      <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-2">
        {items.map((_, i) => (
          <button
            key={i}
            onClick={() => setActiveIndex(i)}
            className={`transition-all duration-300 rounded-full ${
              activeIndex === i
                ? "bg-orange-500 w-8 h-2"
                : "bg-white/50 hover:bg-white/70 w-2 h-2"
            }`}
            aria-label={`Go to slide ${i + 1}`}
          />
        ))}
      </div>
    </div>
  )
}
