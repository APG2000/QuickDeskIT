import { MessageCircle, Clock, User, CheckSquare, ArrowDown } from "lucide-react"

const ShowWelcomeMessage = () => (
  <div className="bg-background w-full max-w-sm lg:max-w-md mx-auto flex flex-col items-center px-4 lg:px-8 py-6 lg:py-12 text-center border rounded-2xl">
    {/* Icon */}
    <div className="relative mb-4 lg:mb-6">
      <div className="w-12 h-12 lg:w-16 lg:h-16 rounded-full bg-secondary border border-border flex items-center justify-center">
        <MessageCircle className="w-5 h-5 lg:w-7 lg:h-7 text-muted-foreground" strokeWidth={1.5} />
      </div>
      <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-background border border-border flex items-center justify-center">
        <div className="w-2.5 h-2.5 rounded-full bg-orange-500" />
      </div>
    </div>

    {/* Title */}
    <p className="font-bold text-base lg:text-xl text-foreground mb-1">
      Talk directly to your technician
    </p>
    <p className="text-xs lg:text-base text-foreground font-light max-w-xs leading-relaxed mb-4 lg:mb-8">
      Ask questions, track progress, and stay up to date — all in one place.
    </p>

    {/* Benefit cards */}
    <div className="flex flex-col gap-2 w-full mb-4 lg:mb-8">
      <div className="flex items-start gap-3 bg-secondary border border-border rounded-xl px-3 py-2.5 lg:px-4 lg:py-3 text-left">
        <div className="w-7 h-7 rounded-full bg-background border border-border flex items-center justify-center shrink-0 mt-0.5">
          <Clock className="w-3.5 h-3.5 text-muted-foreground" />
        </div>
        <div>
          <p className="text-xs lg:text-base font-bold text-foreground mb-0.5">Track your ticket in real time</p>
          <p className="text-xs lg:text-sm font-light text-foreground leading-relaxed">See status, updates, and next steps as they happen.</p>
        </div>
      </div>

      <div className="flex items-start gap-3 bg-secondary border border-border rounded-xl px-3 py-2.5 lg:px-4 lg:py-3 text-left">
        <div className="w-7 h-7 rounded-full bg-background border border-border flex items-center justify-center shrink-0 mt-0.5">
          <User className="w-3.5 h-3.5 text-muted-foreground" />
        </div>
        <div>
          <p className="text-xs lg:text-base font-bold text-foreground mb-0.5">Talk directly to the technician</p>
          <p className="text-xs lg:text-sm font-light text-foreground leading-relaxed">No intermediaries. Straight to who solves your problem.</p>
        </div>
      </div>

      <div className="flex items-start gap-3 bg-secondary border border-border rounded-xl px-3 py-2.5 lg:px-4 lg:py-3 text-left">
        <div className="w-7 h-7 rounded-full bg-background border border-border flex items-center justify-center shrink-0 mt-0.5">
          <CheckSquare className="w-3.5 h-3.5 text-muted-foreground" />
        </div>
        <div>
          <p className="text-xs lg:text-base font-bold text-foreground mb-0.5">Everything recorded and organized</p>
          <p className="text-xs lg:text-sm font-light text-foreground leading-relaxed">History saved with the ticket — nothing gets lost.</p>
        </div>
      </div>
    </div>

    {/* Arrow */}
    <div className="flex flex-col items-center gap-1 lg:gap-1.5 text-orange-500">
      <p className="text-xs lg:text-base">Start by sending a message</p>
      <ArrowDown className="w-4 h-4 lg:w-5 lg:h-5 animate-bounce" />
    </div>
  </div>
)

export default ShowWelcomeMessage