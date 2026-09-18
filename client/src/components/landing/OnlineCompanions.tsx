import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { BadgeCheck } from "lucide-react";
import { api } from "@/lib/api";
import {
  DISPLAY_VIDEO_CALL_RATE,
  DISPLAY_VOICE_CALL_RATE,
  getDisplayedRate,
} from "@/lib/callRates";
import { CONTAINER, SectionLabel } from "./Primitives";

interface OnlineCompanion {
  id: string;
  name?: string;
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

const voiceRate = getDisplayedRate("voice");
const videoRate = getDisplayedRate("video");

// ── Companion card (flat, calm) ───────────────────────────────

function CompanionCard({
  companion,
  onCall,
}: {
  companion: OnlineCompanion;
  onCall: (id: string, type: "voice" | "video") => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const name = companion.name?.trim() || "companion";
  const imgSrc =
    companion.avatar || `https://i.pravatar.cc/400?u=${companion.id}`;

  return (
    <div className="group w-44 shrink-0 sm:w-48">
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card">
        {imgFailed ? (
          <div className="grid aspect-[3/4] w-full place-items-center bg-secondary text-3xl text-muted-foreground">
            {name.charAt(0)}
          </div>
        ) : (
          <img
            src={imgSrc}
            alt={`${name}, a verified companion on TalkBuddys`}
            loading="lazy"
            decoding="async"
            width={400}
            height={533}
            onError={() => setImgFailed(true)}
            className="aspect-[3/4] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          />
        )}

        <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-background/85 px-2.5 py-1 text-[10px] font-medium text-foreground backdrop-blur-sm">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
          </span>
          online
        </span>

        <p className="absolute inset-x-3 bottom-2.5 flex items-center gap-1 text-sm font-semibold text-white drop-shadow-md">
          <span className="truncate">{name}</span>
          {companion.verified !== false && (
            <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-sky-300" />
          )}
        </p>
      </div>

      <div className="mt-2.5 flex items-center justify-between px-0.5">
        <button
          onClick={() => onCall(companion.id, "voice")}
          className="text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          voice ₹{voiceRate}*/min
        </button>
        <button
          onClick={() => onCall(companion.id, "video")}
          className="text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          video ₹{videoRate}*/min
        </button>
      </div>
    </div>
  );
}

// ── Scrolling row ─────────────────────────────────────────────

function CompanionRow({
  companions,
  onCall,
}: {
  companions: OnlineCompanion[];
  onCall: (id: string, type: "voice" | "video") => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const items = [...companions, ...companions];

  return (
    <div className="mask-fade-x pause-on-hover overflow-hidden">
      <div
        ref={rowRef}
        className="animate-ticker flex w-max gap-5 px-2 py-1"
        onMouseEnter={() => {
          if (rowRef.current)
            rowRef.current.style.animationPlayState = "paused";
        }}
        onMouseLeave={() => {
          if (rowRef.current)
            rowRef.current.style.animationPlayState = "running";
        }}
      >
        {items.map((c, i) => (
          <CompanionCard key={`${c.id}-${i}`} companion={c} onCall={onCall} />
        ))}
      </div>
    </div>
  );
}

// ── Section ───────────────────────────────────────────────────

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
        // Quietly fall back to showcase profiles
      } finally {
        setIsLoading(false);
      }
    };

    fetchCompanions();
    const interval = setInterval(fetchCompanions, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleCall = () => {
    // Sign-up required before a call can be placed
    void navigate({ to: "/login" });
  };

  const showcase = useMemo<OnlineCompanion[]>(
    () => [
      { id: "s1", name: "Aisha", avatar: "https://i.pravatar.cc/400?img=47", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
      { id: "s2", name: "Rohan", avatar: "https://i.pravatar.cc/400?img=11", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
      { id: "s3", name: "Priya", avatar: "https://i.pravatar.cc/400?img=44", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
      { id: "s4", name: "Kabir", avatar: "https://i.pravatar.cc/400?img=53", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
      { id: "s5", name: "Neha", avatar: "https://i.pravatar.cc/400?img=49", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
      { id: "s6", name: "Arjun", avatar: "https://i.pravatar.cc/400?img=60", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
      { id: "s7", name: "Simran", avatar: "https://i.pravatar.cc/400?img=32", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
      { id: "s8", name: "Vikram", avatar: "https://i.pravatar.cc/400?img=68", priceVoice: DISPLAY_VOICE_CALL_RATE, priceVideo: DISPLAY_VIDEO_CALL_RATE, isOnline: true },
    ],
    [],
  );

  const displayList = useMemo(() => {
    const online = companions.filter(
      (c) => c.isOnline || c.presenceState === "online",
    );
    const pool =
      online.length >= 4
        ? online
        : [...online, ...companions.filter((c) => !c.isOnline)];
    if (pool.length >= 6) return pool;
    return [...pool, ...showcase.slice(0, 6 - pool.length)];
  }, [companions, showcase]);

  const onlineCount = companions.filter(
    (c) => c.isOnline || c.presenceState === "online",
  ).length;

  return (
    <section
      id="live-now"
      className="scroll-mt-20 border-y border-border py-16 md:py-20"
    >
      <div className={CONTAINER}>
        <div className="flex items-end justify-between gap-6">
          <SectionLabel>
            live right now
            {onlineCount > 0 ? ` · ${onlineCount} online` : ""}
          </SectionLabel>
          <Link
            to="/login"
            className="text-sm text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
          >
            join to call →
          </Link>
        </div>
      </div>

      <div className="mt-9">
        {isLoading ? (
          <div className="flex gap-5 overflow-hidden px-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-[300px] w-44 shrink-0 animate-pulse rounded-2xl bg-secondary sm:w-48"
              />
            ))}
          </div>
        ) : (
          <CompanionRow companions={displayList} onCall={handleCall} />
        )}
      </div>

      <p className="mt-8 px-6 text-center text-xs leading-relaxed text-muted-foreground">
        profiles shown are illustrative until you sign in · rates marked * are
        promotional — see the{" "}
        <Link
          to="/payment-policy"
          className="underline decoration-border underline-offset-2 hover:decoration-foreground"
        >
          payment policy
        </Link>
      </p>
    </section>
  );
}