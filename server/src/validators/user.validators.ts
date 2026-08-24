import { z } from "zod";

const trimmedString = (min = 1, max = 255) =>
  z.string().trim().min(min).max(max);

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(50).optional(),
  email: z.string().trim().email("Invalid email address").optional(),
  bio: z.string().trim().max(500, "Bio must be under 500 characters").optional(),
  avatar: z.string().url("Invalid avatar URL").or(z.string().length(0)).optional(),
  gender: z.string().trim().max(50).optional(),
  languages: z.array(trimmedString(1, 50)).max(10).optional(),
  interests: z.array(trimmedString(1, 50)).max(20).optional(),
  dob: z.string().datetime().or(z.date()).optional(),
  address: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(20).optional(),
  city: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  tags: z.array(trimmedString(1, 40)).max(10, "Maximum 10 tags").optional(),
  priceVoice: z.number().min(0).max(10000).optional(),
  priceVideo: z.number().min(0).max(10000).optional(),
}).strict();

export const updateStatusSchema = z.object({
  isOnline: z.boolean(),
}).strict();

export const userIdParamSchema = z.object({
  userId: z.string().trim().min(1, "userId is required").max(128),
}).strict();

export const checkEmailQuerySchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .max(255)
    .email("Invalid email address"),
}).strict();

const strongPasswordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password must be at most 128 characters")
  .refine((password) => /[a-z]/.test(password), {
    message: "Password must include a lowercase letter",
  })
  .refine((password) => /[A-Z]/.test(password), {
    message: "Password must include an uppercase letter",
  })
  .refine((password) => /[0-9]/.test(password), {
    message: "Password must include a number",
  })
  .refine((password) => /[\W_]/.test(password), {
    message: "Password must include a symbol",
  });

export const signupOtpRequestSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Invalid email address").max(255),
  password: strongPasswordSchema,
  role: z.enum(["user", "companion"]).default("user"),
}).strict();

export const signupOtpVerifySchema = signupOtpRequestSchema.extend({
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Verification code must be 6 digits"),
}).strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
