// ─── Actual per-minute rates (deducted from the caller's wallet) ───
export const DEFAULT_VOICE_CALL_RATE = 4;
export const DEFAULT_VIDEO_CALL_RATE = 10;

// ─── Companion earnings per minute ──────────────────────────────
export const COMPANION_VOICE_CALL_RATE = 1.5;
export const COMPANION_VIDEO_CALL_RATE = 5;

export function getCallRate(callType: "voice" | "video"): number {
  return callType === "video"
    ? DEFAULT_VIDEO_CALL_RATE
    : DEFAULT_VOICE_CALL_RATE;
}

export function getCompanionCallRate(callType: "voice" | "video"): number {
  return callType === "video"
    ? COMPANION_VIDEO_CALL_RATE
    : COMPANION_VOICE_CALL_RATE;
}
