import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(50).optional(),
  email: z.string().email("Invalid email address").optional(),
  bio: z.string().max(500, "Bio must be under 500 characters").optional(),
  avatar: z.string().url("Invalid avatar URL").or(z.string().length(0)).optional(),
  gender: z.string().optional(),
  languages: z.array(z.string()).optional(),
  interests: z.array(z.string()).optional(),
  dob: z.string().datetime().or(z.date()).optional(),
  address: z.string().max(200).optional(),
  phone: z.string().max(20).optional(),
  city: z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  tags: z.array(z.string()).max(10, "Maximum 10 tags").optional(),
  priceVoice: z.number().min(0).max(10000).optional(),
  priceVideo: z.number().min(0).max(10000).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
