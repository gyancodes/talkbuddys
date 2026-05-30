/**
 * Admin-specific tables — audit log, verification docs, payouts, settings.
 */
import {
  pgTable,
  text,
  timestamp,
  real,
  uuid,
  jsonb,
} from "drizzle-orm/pg-core";
import { verificationStatusEnum, payoutStatusEnum } from "./enums.js";
import { user } from "./auth.js";

/**
 * Audit log — tracks all admin actions for compliance and debugging.
 */
export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  adminId: text("admin_id")
    .notNull()
    .references(() => user.id),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id"),
  details: jsonb("details"),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Verification documents — stores document references for companion verification.
 */
export const verificationDocument = pgTable("verification_document", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  documentType: text("document_type").notNull(), // id_front, id_back, selfie, background_check
  documentUrl: text("document_url").notNull(),
  status: verificationStatusEnum("status").notNull().default("pending"),
  reviewedBy: text("reviewed_by").references(() => user.id),
  reviewNotes: text("review_notes"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Payouts — tracks companion payouts separately from wallet transactions.
 */
export const payout = pgTable("payout", {
  id: uuid("id").primaryKey().defaultRandom(),
  companionId: text("companion_id")
    .notNull()
    .references(() => user.id),
  amount: real("amount").notNull(),
  status: payoutStatusEnum("status").notNull().default("pending"),
  paymentMethod: text("payment_method"), // bank_transfer, upi, etc.
  paymentDetails: jsonb("payment_details"), // bank account info, UPI ID, etc.
  processedBy: text("processed_by").references(() => user.id),
  processedAt: timestamp("processed_at"),
  referenceId: text("reference_id"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Admin settings — global configuration for commission rates, fees, etc.
 */
export const adminSettings = pgTable("admin_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  value: jsonb("value").notNull(),
  updatedBy: text("updated_by").references(() => user.id),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
