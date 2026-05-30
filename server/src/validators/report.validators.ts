import { z } from "zod";

export const createReportSchema = z.object({
  reportedUserId: z.string().trim().min(1).max(128),
  reason: z.enum([
    "harassment",
    "inappropriate_content",
    "spam",
    "underage",
    "other",
  ]),
  description: z.string().trim().max(1000).optional(),
  callSessionId: z.string().uuid().optional(),
}).strict();

export const reportQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  status: z.enum(["pending", "resolved", "dismissed"]).optional(),
}).strict();

export const reportIdParamSchema = z.object({
  id: z.string().uuid().trim().min(1),
}).strict();
