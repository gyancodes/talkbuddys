import { useState, useEffect, useCallback, useRef } from "react";
import { Clock, AlertTriangle, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

interface BillingDisplayProps {
  /** Per-minute rate in credits/INR */
  ratePerMinute: number;
  /** User's current wallet balance */
  walletBalance: number;
  /** Whether the call is active (timer running) */
  isActive: boolean;
  /** Callback when balance runs low (< 2 minutes remaining) */
  onLowBalance?: (remainingMinutes: number) => void;
  /** Callback when balance reaches zero */
  onBalanceExhausted?: () => void;
  /** Call type label */
  callType: "video" | "voice" | "chat";
  /** Whether to hide balance and cost (for companion view) */
  hideCoins?: boolean;
}

export function BillingDisplay({
  ratePerMinute,
  walletBalance,
  isActive,
  onLowBalance,
  onBalanceExhausted,
  callType,
  hideCoins = false,
}: BillingDisplayProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isLowBalance, setIsLowBalance] = useState(false);
  const lowBalanceNotifiedRef = useRef(false);
  const exhaustedNotifiedRef = useRef(false);
  // Rate segments so a mid-call voice→video switch charges the correct
  // per-minute rate for each portion of the call in the live estimate.
  const [rateSegments, setRateSegments] = useState<
    { rate: number; startElapsed: number }[]
  >([{ rate: ratePerMinute, startElapsed: 0 }]);
  const prevRateRef = useRef(ratePerMinute);
  const elapsedRef = useRef(0);

  // Timer — also detects mid-call rate changes to split billing segments.
  useEffect(() => {
    if (!isActive) return;

    const interval = setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSeconds(elapsedRef.current);
      if (prevRateRef.current !== ratePerMinute) {
        prevRateRef.current = ratePerMinute;
        setRateSegments((prev) => [
          ...prev,
          { rate: ratePerMinute, startElapsed: elapsedRef.current },
        ]);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive, ratePerMinute]);

  // Check balance and notify
  useEffect(() => {
    if (hideCoins) return;

    const remainingMinutes =
      ratePerMinute > 0 ? Math.floor(walletBalance / ratePerMinute) : Infinity;

    // Low balance warning (< 2 minutes remaining)
    if (
      remainingMinutes <= 2 &&
      remainingMinutes > 0 &&
      !lowBalanceNotifiedRef.current
    ) {
      setIsLowBalance(true);
      lowBalanceNotifiedRef.current = true;
      onLowBalance?.(remainingMinutes);
    }

    // Balance exhausted
    if (walletBalance <= 0 && !exhaustedNotifiedRef.current && isActive) {
      exhaustedNotifiedRef.current = true;
      onBalanceExhausted?.();
    }
  }, [
    walletBalance,
    ratePerMinute,
    onLowBalance,
    onBalanceExhausted,
    isActive,
    hideCoins,
  ]);

  // Reset on new call
  useEffect(() => {
    if (isActive) {
      elapsedRef.current = 0;
      setElapsedSeconds(0);
      setIsLowBalance(false);
      lowBalanceNotifiedRef.current = false;
      exhaustedNotifiedRef.current = false;
      setRateSegments([{ rate: ratePerMinute, startElapsed: 0 }]);
      prevRateRef.current = ratePerMinute;
    }
  }, [isActive, ratePerMinute]);

  const formatDuration = useCallback((seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    }
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }, []);

  // Sum the cost across rate segments: each segment is charged at the rate
  // that was active during that portion of the call (accurate for voice→video).
  const estimatedCostSoFar = rateSegments.reduce((acc, seg, i) => {
    const segEnd =
      i < rateSegments.length - 1 ? rateSegments[i + 1].startElapsed : elapsedSeconds;
    const segSeconds = Math.max(0, segEnd - seg.startElapsed);
    return acc + Math.max(0, Math.ceil(segSeconds / 60)) * seg.rate;
  }, 0);

  return (
    <div
      className={cn(
        "flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-medium transition-colors",
        !hideCoins && isLowBalance
          ? "bg-red-100 border-2 border-red-300 text-red-700"
          : "bg-black/20 backdrop-blur-sm text-white border border-white/20",
      )}
    >
      {/* Duration */}
      <div className="flex items-center gap-1.5 text-green-400">
        <Clock className="w-4 h-4" />
        <span className="font-mono font-bold tabular-nums">
          {formatDuration(elapsedSeconds)}
        </span>
      </div>

      {!hideCoins && (
        <>
          <div className="w-px h-4 bg-current opacity-30" />

          {/* Cost */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs opacity-70 capitalize">{callType}</span>
            <span className="font-bold">₹{estimatedCostSoFar.toFixed(0)}</span>
            <span className="text-xs opacity-70">@ ₹{ratePerMinute}/min</span>
          </div>

          <div className="w-px h-4 bg-current opacity-30" />

          {/* Balance */}
          <div className="flex items-center gap-1.5">
            {isLowBalance ? (
              <AlertTriangle className="w-4 h-4 text-red-500 animate-pulse" />
            ) : (
              <Wallet className="w-4 h-4" />
            )}
            <span
              className={cn("font-bold", walletBalance <= 0 && "text-red-500")}
            >
              ₹{Math.max(0, walletBalance).toFixed(0)}
            </span>
            <span className="text-xs opacity-70">left</span>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Hook to track call billing state
 */
export function useCallBilling(
  ratePerMinute: number,
  walletBalance: number,
  isActive: boolean,
) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isActive) {
      startTimeRef.current = null;
      return;
    }

    startTimeRef.current = Date.now();
    const interval = setInterval(() => {
      if (startTimeRef.current) {
        setElapsedSeconds(
          Math.floor((Date.now() - startTimeRef.current) / 1000),
        );
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive]);

  const minutes = Math.ceil(elapsedSeconds / 60);
  const currentCost = minutes * ratePerMinute;
  const remainingBalance = walletBalance - currentCost;
  const remainingMinutes =
    ratePerMinute > 0 ? Math.floor(remainingBalance / ratePerMinute) : Infinity;

  return {
    elapsedSeconds,
    currentCost,
    remainingBalance,
    remainingMinutes,
    isLowBalance: remainingMinutes <= 2 && remainingMinutes > 0,
    isBalanceExhausted: remainingBalance <= 0,
  };
}
