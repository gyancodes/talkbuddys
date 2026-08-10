import { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import { Phone, Video } from "lucide-react";
import { api } from "@/lib/api";
import {
  DISPLAY_VIDEO_CALL_RATE,
  DISPLAY_VOICE_CALL_RATE,
  getDisplayedRate,
} from "@/lib/callRates";

interface OnlineCompanion {
  id: string;
  name: string;
  avatar?: string;
  bio?: string;
  priceVoice?: number;
  priceVideo?: number;
  isOnline?: boolean;
  presenceState?: string;
  rating?: number;
  verified?: boolean;
  tags?: string[];
  languages?: string[];
}

// ─── Single Online Card ───────────────────────────────────────────

function OnlineCard({
  companion,
  onCall,
}: {
  companion: OnlineCompanion;
  onCall: (id: string, type: "voice" | "video") => void;
}) {
  const imgSrc =
    companion.avatar ||
    `https://i.pravatar.cc/400?u=${companion.id}`;
  const voiceRate = getDisplayedRate("voice");
  const videoRate = getDisplayedRate("video");

  return (
    <div className="group relative flex-shrink-0 w-[180px] sm:w-[200px] rounded-2xl overflow-hidden bg-[#1a1a2e] border border-white/5 shadow-lg transition-transform duration-300 hover:scale-[1.03]">
      {/* Image */}
      <div className="relative h-[220px] sm:h-[250px] overflow-hidden">
        <img
          src={imgSrc}
          alt={companion.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          loading="lazy"
        />

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />

        {/* ONLINE badge */}
        <div className="absolute top-3 right-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-[11px] font-bold text-white">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
            </span>
ONLINE
          </span>
        </div>

        {/* Name overlay */}
        <div className="absolute bottom-3 left-3 right-3">
          <h3 className="text-white font-bold text-lg leading-tight drop-shadow-lg truncate">
            {companion.name}
          </h3>
        </div>
      </div>

      {/* Call Buttons */}
      <div className="p-2.5 space-y-1.5">
        <button
          onClick={() => onCall(companion.id, "voice")}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-[13px] font-semibold transition-colors"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>Voice Call</span>
          <span className="ml-auto text-emerald-300/80 text-[12px]">
            • ₹{voiceRate}*/min
          </span>
        </button>
        <button
          onClick={() => onCall(companion.id, "video")}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-400 text-[13px] font-semibold transition-colors"
        >
          <Video className="w-3.5 h-3.5" />
          <span>Video Call</span>
          <span className="ml-auto text-purple-300/80 text-[12px]">
            • ₹{videoRate}*/min
          </span>
        </button>
      </div>
    </div>
  );
}

// ─── Marquee Row ────────────────────────────────────────────────

function MarqueeRow({
  companions,
  direction = "left",
  speed = 30,
  onCall,
}: {
  companions: OnlineCompanion[];
  direction?: "left" | "right";
  speed?: number;
  onCall: (id: string, type: "voice" | "video") => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Duplicate items for seamless loop
  const items = [...companions, ...companions];

  const animDir = direction === "left" ? "marquee-left" : "marquee-right";
  const duration = `${companions.length * speed}s`;

  return (
    <div className="overflow-hidden py-2 relative">
      {/* Fade edges */}
      <div className="absolute left-0 top-0 bottom-0 w-12 sm:w-20 bg-gradient-to-r from-[#0a0a0f] to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-12 sm:w-20 bg-gradient-to-l from-[#0a0a0f] to-transparent z-10 pointer-events-none" />

      <div
        ref={scrollRef}
        className={`flex gap-4 ${animDir}`}
        style={{
          animationDuration: duration,
          width: "max-content",
        }}
        onMouseEnter={() => {
          if (scrollRef.current) scrollRef.current.style.animationPlayState = "paused";
        }}
        onMouseLeave={() => {
          if (scrollRef.current) scrollRef.current.style.animationPlayState = "running";
        }}
      >
        {items.map((c, i) => (
          <OnlineCard key={`${c.id}-${i}`} companion={c} onCall={onCall} />
        ))}
      </div>
    </div>
  );
}

// ─── Main Export ────────────────────────────────────────────────

export function OnlineCompanions() {
  const navigate = useNavigate();
  const [companions, setCompanions] = useState<OnlineCompanion[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchCompanions = async () => {
      try {
        const data = await api.companions.search({});
        const list = (data.companions || data || []) as OnlineCompanion[];
        setCompanions(list);
      } catch {
        // Silently fail
      } finally {
        setIsLoading(false);
      }
    };

    fetchCompanions();
    // Refresh every 60 seconds
    const interval = setInterval(fetchCompanions, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleCall = (_id: string, _type: "voice" | "video") => {
    // Redirect to login — user must sign up to call
    navigate({ to: "/login" });
  };

  const dummyCompanions: OnlineCompanion[] = [
    { id: "dummy-1", name: "Aisha", avatar: "https://i.pravatar.cc/400?img=47", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
    { id: "dummy-2", name: "Rohan", avatar: "https://i.pravatar.cc/400?img=11", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
    { id: "dummy-3", name: "Priya", avatar: "https://i.pravatar.cc/400?img=44", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
    { id: "dummy-4", name: "Kabir", avatar: "https://i.pravatar.cc/400?img=53", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
    { id: "dummy-5", name: "Neha", avatar: "https://i.pravatar.cc/400?img=49", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
    { id: "dummy-6", name: "Arjun", avatar: "https://i.pravatar.cc/400?img=60", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
    { id: "dummy-7", name: "Simran", avatar: "https://i.pravatar.cc/400?img=32", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
    { id: "dummy-8", name: "Vikram", avatar: "https://i.pravatar.cc/400?img=68", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
  ];

  const onlineCompanions = companions.filter(
    (c) => c.isOnline || c.presenceState === "online",
  );
  const allCompanions = companions.length > 0 ? companions : [];

  // Show online first, then pad with offline ones, and finally add dummy data if we don't have enough real ones
  let displayList =
    onlineCompanions.length >= 4
      ? onlineCompanions
      : [...onlineCompanions, ...allCompanions.filter((c) => !c.isOnline)];
      
  // if we still have less than 6 items, pad with dummy data
  if (displayList.length < 6) {
    const needed = 6 - displayList.length;
    displayList = [...displayList, ...dummyCompanions.slice(0, needed)];
  }

  if (isLoading) {
    return (
      <section className="py-12 bg-[#0a0a0f]">
        <div className="container mx-auto px-6">
          <div className="flex items-center gap-3 mb-8">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
            </span>
            <h2 className="text-2xl font-bold text-white">Online Now</h2>
          </div>
          <div className="flex gap-4 overflow-hidden">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="flex-shrink-0 w-[180px] sm:w-[200px] h-[320px] rounded-2xl bg-white/5 animate-pulse"
              />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (displayList.length === 0) return null;

  return (
    <section className="py-12 md:py-16 bg-[#0a0a0f] relative overflow-hidden">
      {/* Ambient Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[200px] bg-pink-600/8 rounded-full blur-[100px] pointer-events-none" />

      <div className="container mx-auto px-6 relative z-10">
        {/* Section Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
            </span>
            <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
              Online Now
            </h2>
            {onlineCompanions.length > 0 && (
              <span className="text-sm text-gray-400 font-medium hidden sm:block">
                {onlineCompanions.length} online
              </span>
            )}
          </div>
          <button
            onClick={() => navigate({ to: "/signup" })}
            className="text-sm font-semibold text-purple-400 hover:text-purple-300 transition-colors"
          >
            Join to call →
          </button>
        </div>

        {/* Marquee Row */}
        <div className="space-y-4">
          <MarqueeRow companions={displayList} direction="left" speed={25} onCall={handleCall} />
        </div>

        {/* Promotional-rate disclosure */}
        <p className="text-center text-xs text-gray-500 mt-5">
          *Promotional rates shown. Actual per-minute charges &amp; coin value
          apply as per{" "}
          <Link
            to="/payment-policy"
            className="underline text-purple-400 hover:text-purple-300"
          >
            Payment Policy
          </Link>
        </p>
      </div>
    </section>
  );
}
