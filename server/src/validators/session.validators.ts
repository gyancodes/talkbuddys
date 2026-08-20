import { z } from "zod";

export const createSessionSchema = z.object({
  calleeId: z.string().trim().min(1, "Callee ID is required").max(128),
  callType: z.enum(["voice", "video"]).default("voice"),
}).strict();

export const acceptSessionSchema = z.object({
  sessionId: z.string().trim().min(1, "sessionId is required").max(128),
}).strict();

export const endSessionSchema = z.object({
  sessionId: z.string().trim().min(1, "sessionId is required").max(128),
}).strict();

export const declineSessionSchema = z.object({
  sessionId: z.string().trim().min(1, "sessionId is required").max(128),
}).strict();

export const switchCallTypeSchema = z.object({
  sessionId: z.string().trim().min(1, "sessionId is required").max(128),
  callType: z.enum(["voice", "video"]),
}).strict();

export const refreshTokenSchema = z.object({
  channelName: z.string().trim().min(1, "channelName is required").max(128),
  uid: z.coerce.number().int().min(1, "uid must be a positive integer"),
}).strict();

export const sessionHistoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
}).strict();

export const sessionIdParamSchema = z.object({
  sessionId: z.string().trim().min(1, "sessionId is required").max(128),
}).strict();

export type CreateSessionInput = z.infer<typeof createSessionSchema>;
export type AcceptSessionInput = z.infer<typeof acceptSessionSchema>;
export type EndSessionInput = z.infer<typeof endSessionSchema>;
export type DeclineSessionInput = z.infer<typeof declineSessionSchema>;
export type SwitchCallTypeInput = z.infer<typeof switchCallTypeSchema>;
