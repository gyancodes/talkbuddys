import { Phone, Video, Star } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { getDisplayedRate } from "@/lib/callRates";

export interface Companion {
  id: string;
  name: string;
  avatar?: string;
  bio?: string;
  tags?: string[];
  languages?: string[];
  priceVoice?: number;
  priceVideo?: number;
  priceChat?: number;
  rating?: number;
  reviewCount?: number;
  isOnline?: boolean;
  presenceState?: "online" | "busy" | "offline";
  verified?: boolean;
}

interface CompanionCardProps {
  companion: Companion;
  onVideoCall: (companion: Companion) => void;
  onVoiceCall: (companion: Companion) => void;
  onChat?: (companion: Companion) => void;
  disabled?: boolean;
}

export function CompanionCard({
  companion,
  onVideoCall,
  onVoiceCall,
  disabled = false,
}: CompanionCardProps) {
  const isBusy = companion.presenceState === "busy";
  const isOnline = companion.isOnline && !isBusy;
  const isOffline = !companion.isOnline;
  const cardDisabled = disabled || isOffline || isBusy;

  const imgSrc =
    companion.avatar || `https://i.pravatar.cc/400?u=${companion.id}`;
  const voiceRate = getDisplayedRate("voice");
  const videoRate = getDisplayedRate("video");

  return (
    <div
      className={cn(
        "group relative rounded-2xl overflow-hidden border shadow-sm transition-all duration-300",
        "bg-card dark:bg-[#1a1a2e] border-border/50 dark:border-white/5",
        cardDisabled
          ? "opacity-60 grayscale-[50%]"
          : "hover:scale-[1.02] hover:shadow-xl hover:shadow-primary/5",
      )}
    >
      {/* Image Section */}
      <div className="relative h-[200px] sm:h-[240px] overflow-hidden">
        <img
          src={imgSrc}
          alt={companion.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          loading="lazy"
        />

        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

        {/* Status Badge */}
        {isBusy ? (
          <div className="absolute top-3 right-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-yellow-500/20 backdrop-blur-sm text-[11px] font-bold text-yellow-300 border border-yellow-500/30">
              <span className="h-2 w-2 rounded-full bg-yellow-400" />
              ON CALL
            </span>
          </div>
        ) : isOnline ? (
          <div className="absolute top-3 right-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-sm text-[11px] font-bold text-white border border-white/10">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
              </span>
              LIVE
            </span>
          </div>
        ) : (
          <div className="absolute top-3 right-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-sm text-[11px] font-bold text-muted-foreground border border-white/10">
              <span className="h-2 w-2 rounded-full bg-muted-foreground" />
              OFFLINE
            </span>
          </div>
        )}

        {/* Verified Badge */}
        {companion.verified && (
          <div className="absolute top-3 left-3">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-blue-500/20 backdrop-blur-sm text-[10px] font-bold text-blue-300 border border-blue-500/30">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              Verified
            </span>
          </div>
        )}

        {/* Name & Bio Overlay */}
        <div className="absolute bottom-3 left-3 right-3">
          <h3 className="text-white font-bold text-lg leading-tight drop-shadow-lg truncate">
            {companion.name}
          </h3>
          {companion.bio && (
            <p className="text-white/60 text-xs mt-0.5 line-clamp-1 drop-shadow">
              {companion.bio}
            </p>
          )}
          {(companion.rating ?? 0) > 0 && (
            <div className="flex items-center gap-1 mt-1">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              <span className="text-white/80 text-xs font-medium">
                {companion.rating?.toFixed(1)}
              </span>
              {companion.reviewCount ? (
                <span className="text-white/40 text-[10px]">
                  ({companion.reviewCount})
                </span>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Call Buttons */}
      <div className="p-3 space-y-2 bg-muted dark:bg-[#12121f]">
        <button
          onClick={() => onVoiceCall(companion)}
          disabled={cardDisabled}
          className={cn(
            "w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all",
            cardDisabled
              ? "bg-muted/80 text-muted-foreground cursor-not-allowed"
              : "bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-600 dark:text-emerald-400 active:scale-[0.98]",
          )}
        >
          <div className="w-7 h-7 rounded-lg bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
            <Phone className="w-3.5 h-3.5" />
          </div>
          <span>Voice Call</span>
          <span className="ml-auto text-emerald-500/70 dark:text-emerald-300/70 text-[12px]">
            ₹{voiceRate}*/min
          </span>
        </button>

        <button
          onClick={() => onVideoCall(companion)}
          disabled={cardDisabled}
          className={cn(
            "w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all",
            cardDisabled
              ? "bg-muted/80 text-muted-foreground cursor-not-allowed"
              : "bg-purple-500/15 hover:bg-purple-500/30 text-purple-600 dark:text-purple-400 active:scale-[0.98]",
          )}
        >
          <div className="w-7 h-7 rounded-lg bg-purple-500/20 flex items-center justify-center flex-shrink-0">
            <Video className="w-3.5 h-3.5" />
          </div>
          <span>Video Call</span>
          <span className="ml-auto text-purple-500/70 dark:text-purple-300/70 text-[12px]">
            ₹{videoRate}*/min
          </span>
        </button>
      </div>

      {/* Promotional-rate disclosure */}
      <p className="px-3 pb-3 bg-muted dark:bg-[#12121f] text-center text-[10px] text-muted-foreground -mt-1">
        *Promotional price. Actual rate &amp; coin value apply — see{" "}
        <Link
          to="/payment-policy"
          className="underline text-primary hover:opacity-80"
        >
          Payment Policy
        </Link>
      </p>
    </div>
  );
}
