import { z } from "zod";

export const companionListQuerySchema = z.object({
  gender: z.string().trim().min(1).max(50).optional(),
  language: z.string().trim().min(1).max(50).optional(),
  minPrice: z.coerce.number().min(0).max(10000).optional(),
  maxPrice: z.coerce.number().min(0).max(10000).optional(),
  isOnline: z.enum(["true", "false"]).optional(),
}).strict().refine(
  (value) =>
    value.minPrice === undefined ||
    value.maxPrice === undefined ||
    value.minPrice <= value.maxPrice,
  {
    message: "minPrice must be less than or equal to maxPrice",
    path: ["minPrice"],
  },
);

export const companionIdParamSchema = z.object({
  id: z.string().trim().min(1, "id is required").max(128),
}).strict();
