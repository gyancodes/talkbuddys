import { z } from "zod";

export const createReviewSchema = z.object({
  targetId: z.string().trim().min(1, "Target user ID is required"),
  rating: z.coerce.number().int().min(1, "Rating must be at least 1").max(5, "Rating must be at most 5"),
  comment: z.string().trim().max(1000).optional(),
  callSessionId: z.string().uuid().optional(),
}).strict();

export const reviewsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
}).strict();

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
