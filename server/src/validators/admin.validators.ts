import { z } from "zod";

const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
}).strict();

export const adminIdParamSchema = z.object({
  id: z.string().trim().min(1).max(128),
}).strict();

export const adminUserIdParamSchema = z.object({
  userId: z.string().trim().min(1).max(128),
}).strict();

export const adminSettingKeyParamSchema = z.object({
  key: z.string().trim().min(1).max(100),
}).strict();

export const adminUsersQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  role: z.enum(["user", "companion", "admin"]).optional(),
  status: z.enum(["active", "suspended", "banned"]).optional(),
  sortBy: z.enum(["createdAt", "name", "email", "role", "status"]).optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
}).strict();

export const adminModerationBodySchema = z.object({
  reason: z.string().trim().min(1).max(500).optional(),
}).strict();

export const adminRoleBodySchema = z.object({
  role: z.enum(["user", "companion", "admin"]),
}).strict();

export const adminCompanionsQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  verificationStatus: z.enum(["pending", "approved", "rejected", "verified", "unverified"]).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  maxRating: z.coerce.number().min(0).max(5).optional(),
}).strict();

export const adminPeriodQuerySchema = z.object({
  period: z.enum(["day", "week", "month", "year"]).default("month"),
}).strict();

export const adminTransactionQuerySchema = paginationSchema.extend({
  userId: z.string().trim().min(1).max(128).optional(),
  type: z.enum(["credit_purchase", "debit_call", "payout", "bonus", "refund"]).optional(),
  status: z.enum(["pending", "success", "failed"]).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
}).strict();

export const adminPayoutsQuerySchema = paginationSchema.extend({
  status: z.enum(["pending", "processing", "success", "failed"]).optional(),
}).strict();

export const adminPaginationQuerySchema = paginationSchema;

export const adminReviewDocumentBodySchema = z.object({
  status: z.enum(["approved", "rejected"]),
  notes: z.string().trim().max(1000).optional(),
}).strict();

export const adminAnalyticsPeriodQuerySchema = z.object({
  period: z.enum(["day", "week", "month"]).default("day"),
  days: z.coerce.number().int().min(1).max(365).default(30),
}).strict();

export const adminAnalyticsDaysQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
}).strict();

export const adminLeaderboardQuerySchema = z.object({
  metric: z.enum(["rating", "sessions", "earnings"]).default("rating"),
  limit: z.coerce.number().int().min(1).max(100).default(10),
}).strict();

export const adminMonitoringErrorsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
}).strict();

export const adminSettingBodySchema = z.object({
  value: z.unknown(),
}).strict();
