// ─── Actual per-minute rates (deducted from the caller's wallet) ───
export const ACTUAL_VOICE_CALL_RATE = 4;
export const ACTUAL_VIDEO_CALL_RATE = 10;

// ─── Promotional display rates (shown to users; see Payment Policy) ───
export const DISPLAY_VOICE_CALL_RATE = 1;
export const DISPLAY_VIDEO_CALL_RATE = 5;

export function getActualRate(callType: "voice" | "video"): number {
  return callType === "video"
    ? ACTUAL_VIDEO_CALL_RATE
    : ACTUAL_VOICE_CALL_RATE;
}

export function getDisplayedRate(callType: "voice" | "video"): number {
  return callType === "video"
    ? DISPLAY_VIDEO_CALL_RATE
    : DISPLAY_VOICE_CALL_RATE;
}
