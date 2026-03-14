import { Video, Phone, MessageCircle, Star } from "lucide-react";
import { cn } from "@/lib/utils";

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
  onChat,
  disabled = false,
}: CompanionCardProps) {
  const isBusy = companion.presenceState === "busy";
  const isOffline = !companion.isOnline;
  const cardDisabled = disabled || isOffline || isBusy;

  return (
    <div
      className={cn(
        "relative rounded-2xl border-2 border-black bg-white p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all duration-200",
        cardDisabled
          ? "opacity-50 grayscale"
          : "hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-1",
      )}
    >
      {/* Status indicator */}
      {isBusy ? (
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <span className="relative flex h-3 w-3">
            <span className="relative inline-flex rounded-full h-3 w-3 bg-yellow-500" />
          </span>
          <span className="text-xs font-semibold text-yellow-600">On Call</span>
        </div>
      ) : companion.isOnline ? (
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
          </span>
          <span className="text-xs font-semibold text-green-600">Online</span>
        </div>
      ) : null}

      {/* Profile section */}
      <div className="flex items-start gap-3 mb-3">
        <div className="relative">
          <div className="w-16 h-16 rounded-xl border-2 border-black overflow-hidden bg-gradient-to-br from-purple-200 to-pink-200 flex-shrink-0">
            {companion.avatar ? (
              <img
                src={companion.avatar}
                alt={companion.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-purple-600">
                {companion.name.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          {companion.verified && (
            <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-blue-500 rounded-full border-2 border-white flex items-center justify-center">
              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-lg truncate">{companion.name}</h3>
          {companion.rating !== undefined && companion.rating > 0 && (
            <div className="flex items-center gap-1 mt-0.5">
              <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
              <span className="text-sm font-semibold">{companion.rating.toFixed(1)}</span>
              {companion.reviewCount !== undefined && companion.reviewCount > 0 && (
                <span className="text-xs text-gray-500">({companion.reviewCount})</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bio */}
      {companion.bio && (
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{companion.bio}</p>
      )}

      {/* Tags */}
      {companion.tags && companion.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {companion.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 text-xs font-medium rounded-full bg-purple-100 text-purple-700 border border-purple-200"
            >
              {tag}
            </span>
          ))}
          {companion.tags.length > 4 && (
            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-500">
              +{companion.tags.length - 4}
            </span>
          )}
        </div>
      )}

      {/* Languages */}
      {companion.languages && companion.languages.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {companion.languages.map((lang) => (
            <span
              key={lang}
              className="px-2 py-0.5 text-xs font-medium rounded-full bg-blue-50 text-blue-600"
            >
              {lang}
            </span>
          ))}
        </div>
      )}

      {/* Call action buttons */}
      <div className="grid grid-cols-3 gap-2 mt-auto">
        <button
          onClick={() => onVideoCall(companion)}
          disabled={cardDisabled}
          className={cn(
            "flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border-2 border-black font-semibold text-xs transition-all",
            cardDisabled
              ? "bg-gray-100 text-gray-400 cursor-not-allowed"
              : "bg-purple-500 text-white hover:bg-purple-600 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:shadow-none active:translate-x-[2px] active:translate-y-[2px]",
          )}
        >
          <Video className="w-4 h-4" />
          <span>Video</span>
          <span className="text-[10px] opacity-80">
            ₹{companion.priceVideo || 0}/min
          </span>
        </button>

        <button
          onClick={() => onVoiceCall(companion)}
          disabled={cardDisabled}
          className={cn(
            "flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border-2 border-black font-semibold text-xs transition-all",
            cardDisabled
              ? "bg-gray-100 text-gray-400 cursor-not-allowed"
              : "bg-green-500 text-white hover:bg-green-600 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:shadow-none active:translate-x-[2px] active:translate-y-[2px]",
          )}
        >
          <Phone className="w-4 h-4" />
          <span>Voice</span>
          <span className="text-[10px] opacity-80">
            ₹{companion.priceVoice || 0}/min
          </span>
        </button>

        <button
          onClick={() => onChat?.(companion)}
          disabled={cardDisabled}
          className={cn(
            "flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border-2 border-black font-semibold text-xs transition-all",
            cardDisabled
              ? "bg-gray-100 text-gray-400 cursor-not-allowed"
              : "bg-blue-500 text-white hover:bg-blue-600 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:shadow-none active:translate-x-[2px] active:translate-y-[2px]",
          )}
        >
          <MessageCircle className="w-4 h-4" />
          <span>Chat</span>
          <span className="text-[10px] opacity-80">
            ₹{companion.priceChat || 0}/min
          </span>
        </button>
      </div>
    </div>
  );
}
