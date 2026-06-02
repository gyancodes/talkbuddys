export const DEFAULT_VOICE_CALL_RATE = 5;
export const DEFAULT_VIDEO_CALL_RATE = 10;

export function getCallRate(callType: "voice" | "video"): number {
  return callType === "video"
    ? DEFAULT_VIDEO_CALL_RATE
    : DEFAULT_VOICE_CALL_RATE;
}
