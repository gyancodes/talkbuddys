import { z } from "zod";

export const createSessionSchema = z.object({
  calleeId: z.string().uuid("Invalid callee ID format").trim(),
  callType: z.enum(["voice", "video"]).default("voice"),
});

export const acceptSessionSchema = z.object({
  sessionId: z.string().min(1, "sessionId is required").trim(),
});

export const endSessionSchema = z.object({
  sessionId: z.string().min(1, "sessionId is required").trim(),
});

export const declineSessionSchema = z.object({
  sessionId: z.string().min(1, "sessionId is required").trim(),
});

export type CreateSessionInput = z.infer<typeof createSessionSchema>;
export type AcceptSessionInput = z.infer<typeof acceptSessionSchema>;
export type EndSessionInput = z.infer<typeof endSessionSchema>;
export type DeclineSessionInput = z.infer<typeof declineSessionSchema>;
