import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { X, Star } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import type { TicketRatingFromAPI } from "@/Services/TicketRatingService";

interface RatingModalProps {
  ticketId: number;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (rating: number, description?: string) => Promise<void>;
  isLoading?: boolean;
  existingRating?: TicketRatingFromAPI | null;
  viewerRole?: string;
}

const starButtonVariants = {
  rest: {
    scale: 1,
    y: 0,
  },
  hover: {
    scale: 1.04,
    y: -1,
    transition: {
      type: "spring",
      stiffness: 500,
      damping: 28,
      mass: 0.8,
    },
  },
  tap: {
    scale: 0.97,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 600,
      damping: 30,
      mass: 0.7,
    },
  },
};

export default function RatingModal({
  ticketId,
  isOpen,
  onClose,
  onSubmit,
  isLoading = false,
  existingRating,
  viewerRole,
}: RatingModalProps) {
  const [rating, setRating] = useState<number>(existingRating?.rating || 0);
  const [description, setDescription] = useState<string>(existingRating?.description || "");
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [submitted, setSubmitted] = useState(!!existingRating);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setRating(existingRating?.rating || 0);
    setDescription(existingRating?.description || "");
    setSubmitted(!!existingRating);
    setHoveredRating(0);
  }, [existingRating, isOpen, ticketId]);

  const handleSubmit = async () => {
    if (rating === 0) return;

    try {
      setIsSubmitting(true);
      await onSubmit(rating, description);
      setSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentPreviewRating = hoveredRating || rating;

  const getStarColor = (starIndex: number) => {
    if (starIndex <= currentPreviewRating) {
      if (currentPreviewRating <= 2) return "from-red-500 to-orange-500";
      if (currentPreviewRating <= 3) return "from-orange-500 to-yellow-500";
      if (currentPreviewRating <= 4) return "from-yellow-500 to-lime-500";
      return "from-green-500 to-emerald-500";
    }

    return "from-gray-300 to-gray-400";
  };

  const getRatingLabel = (value: number) => {
    switch (value) {
      case 1:
        return "Poor";
      case 2:
        return "Fair";
      case 3:
        return "Good";
      case 4:
        return "Very good";
      case 5:
        return "Excellent";
      default:
        return "Select your rating";
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rating-modal-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.985, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.985, y: 6 }}
        transition={{
          duration: 0.2,
          ease: [0.22, 1, 0.36, 1],
        }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm sm:max-w-md overflow-hidden rounded-2xl bg-background shadow-xl max-h-[95vh] sm:max-h-none flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b p-4 sm:p-6 shrink-0">
          <h2 id="rating-modal-title" className="text-lg sm:text-xl font-bold">
            {submitted && !isLoading ? "Rating Submitted" : "Rate This Ticket"}
          </h2>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 transition-colors hover:bg-muted hover:cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 p-4 sm:p-6">
          {submitted && !isLoading ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className="space-y-3 text-center"
            >
              <div className="flex justify-center gap-1">
                {Array.from({ length: 5 }).map((_, index) => {
                  const star = index + 1;
                  const isFilled = star <= rating;
                  return (
                    <motion.div
                      key={star}
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{
                        delay: index * 0.04,
                        type: "spring",
                        stiffness: 350,
                        damping: 22,
                      }}
                    >
                      <Star
                        className={
                          isFilled
                            ? "h-8 w-8 fill-yellow-400 text-yellow-400"
                            : "h-8 w-8 fill-none text-gray-300 dark:text-gray-600"
                        }
                        aria-hidden="true"
                      />
                    </motion.div>
                  );
                })}
              </div>

              {viewerRole && viewerRole !== "USER" ? (
                description ? (
                  <p className="text-sm italic text-foreground/80">"{description}"</p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">
                    No comment was left for this rating.
                  </p>
                )
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Thank you for rating! Your feedback helps us improve.
                  </p>
                  {description && (
                    <p className="text-sm italic text-foreground/80">"{description}"</p>
                  )}
                </>
              )}
            </motion.div>
          ) : (
            <div className="space-y-6">
              {/* Star Rating */}
              <div className="space-y-3">
                <div className="flex h-16 items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const isActive = star <= currentPreviewRating;

                    return (
                      <motion.button
                        key={star}
                        type="button"
                        variants={starButtonVariants}
                        initial="rest"
                        animate="rest"
                        whileHover="hover"
                        whileTap="tap"
                        onMouseEnter={() => setHoveredRating(star)}
                        onMouseLeave={() => setHoveredRating(0)}
                        onFocus={() => setHoveredRating(star)}
                        onBlur={() => setHoveredRating(0)}
                        onClick={() => setRating(star)}
                        className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60"
                        aria-label={`Rate ${star} stars`}
                        aria-pressed={rating === star}
                      >
                        <div className="relative h-12 w-12 overflow-visible">
                          {/* Base star */}
                          <Star
                            className="absolute inset-0 h-12 w-12 text-gray-300 transition-colors duration-200"
                            aria-hidden="true"
                          />

                          {/* Active gradient star */}
                          <motion.div
                            initial={false}
                            animate={{
                              opacity: isActive ? 1 : 0,
                              scale: isActive ? 1 : 0.96,
                            }}
                            transition={{
                              duration: 0.16,
                              ease: "easeOut",
                            }}
                            className="absolute inset-0"
                          >
                            <div
                              className={`flex h-12 w-12 items-center justify-center rounded-sm bg-gradient-to-r ${getStarColor(
                                star,
                              )}`}
                            >
                              <Star
                                className="h-12 w-12 fill-current text-white"
                                aria-hidden="true"
                              />
                            </div>
                          </motion.div>

                          {/* Soft glow */}
                          <motion.div
                            initial={false}
                            animate={{
                              opacity: isActive ? 0.12 : 0,
                              scale: isActive ? 1.08 : 0.96,
                            }}
                            transition={{ duration: 0.18 }}
                            className={`pointer-events-none absolute inset-0 rounded-full bg-gradient-to-r blur-sm ${getStarColor(
                              star,
                            )}`}
                            aria-hidden="true"
                          />
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Rating text - fixed height so modal never grows */}
                <div className="flex h-[56px] flex-col items-center justify-center text-center">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={currentPreviewRating || 0}
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -3 }}
                      transition={{ duration: 0.14 }}
                      className="flex h-full flex-col items-center justify-center"
                    >
                      {currentPreviewRating ? (
                        <>
                          <p className="leading-none text-sm font-medium text-muted-foreground">
                            <span className="text-lg font-bold text-foreground">
                              {currentPreviewRating}
                            </span>
                            <span className="text-muted-foreground"> / 5 stars</span>
                          </p>
                          <p className="mt-2 text-xs leading-none text-muted-foreground">
                            {getRatingLabel(currentPreviewRating)}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="leading-none text-sm font-medium text-muted-foreground">
                            Select your rating
                          </p>
                          <p className="mt-2 text-xs leading-none opacity-0">placeholder</p>
                        </>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <label htmlFor="rating-description" className="text-sm font-medium">
                  Comments (optional)
                </label>
                <Textarea
                  id="rating-description"
                  placeholder="Share your feedback about this ticket..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={500}
                  rows={4}
                  disabled={isSubmitting}
                  className="resize-none"
                />
                <p className="text-right text-xs text-muted-foreground">
                  {description.length}/500
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {!submitted || isLoading ? (
          <div className="flex gap-3 border-t bg-muted/30 p-4 sm:p-6 shrink-0">
            <Button
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting || isLoading}
              className="flex-1 border-gray-300 hover:bg-gray-100 hover:cursor-pointer dark:border-gray-600 dark:hover:bg-gray-700"
            >
              Cancel
            </Button>

            <Button
              onClick={handleSubmit}
              disabled={rating === 0 || isSubmitting || isLoading}
              className="flex-1 bg-orange-500 hover:bg-orange-600 hover:cursor-pointer disabled:bg-orange-300 disabled:hover:bg-orange-300"
            >
              {isSubmitting || isLoading ? (
                <div className="flex items-center gap-2">
                  <svg
                    className="h-4 w-4 animate-spin"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 0 1 8-8v8z"
                    />
                  </svg>
                  Submitting...
                </div>
              ) : (
                "Submit Rating"
              )}
            </Button>
          </div>
        ) : (
          <div className="border-t bg-muted/30 p-4 sm:p-6 shrink-0">
            <Button onClick={onClose} className="w-full bg-orange-500 hover:bg-orange-600 hover:cursor-pointer">
              Close
            </Button>
          </div>
        )}
      </motion.div>
    </div>
  );
}