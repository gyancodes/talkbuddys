export const DEFAULT_VOICE_CALL_RATE = 5;
export const DEFAULT_VIDEO_CALL_RATE = 12;

export function getCallRate(callType: "voice" | "video"): number {
  return callType === "video"
    ? DEFAULT_VIDEO_CALL_RATE
    : DEFAULT_VOICE_CALL_RATE;
}

export function getDisplayedRate(
  callType: "voice" | "video",
  rate?: number | null,
): number {
  if (typeof rate === "number" && rate > 0) {
    return rate;
  }

  return getCallRate(callType);
}
