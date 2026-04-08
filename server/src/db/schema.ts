import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  real,
  uuid,
  pgEnum,
  jsonb,
} from "drizzle-orm/pg-core";
import {
  DEFAULT_VIDEO_CALL_RATE,
  DEFAULT_VOICE_CALL_RATE,
} from "../constants/callRates.js";

// ─── Enums ──────────────────────────────────────────────────────
export const presenceStateEnum = pgEnum("presence_state", [
  "online",
  "busy",
  "offline",
]);

export const sessionStateEnum = pgEnum("session_state", [
  "initiated",
  "active",
  "ended",
  "declined",
  "timeout",
]);

export const callTypeEnum = pgEnum("call_type", ["voice", "video"]);
export const userRoleEnum = pgEnum("user_role", ["user", "companion", "admin"]);
export const transactionTypeEnum = pgEnum("transaction_type", [
  "credit_recharge",
  "debit_call",
  "payout",
  "bonus",
]);
export const transactionStatusEnum = pgEnum("transaction_status", [
  "pending",
  "success",
  "failed",
]);
export const walletTxTypeEnum = pgEnum("wallet_tx_type", [
  "credit_purchase",
  "debit_call",
  "payout",
  "bonus",
  "refund",
]);
export const walletTxStatusEnum = pgEnum("wallet_tx_status", [
  "pending",
  "success",
  "failed",
]);
export const verificationStatusEnum = pgEnum("verification_status", [
  "pending",
  "approved",
  "rejected",
]);
export const userStatusEnum = pgEnum("user_status", [
  "active",
  "suspended",
  "banned",
]);
export const payoutStatusEnum = pgEnum("payout_status", [
  "pending",
  "processing",
  "completed",
  "failed",
]);

// ─── Better Auth Tables ─────────────────────────────────────────
// These tables are managed by better-auth migrations.
// We define them here so Drizzle can query them.

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: userRoleEnum("role").default("user").notNull(),
  status: userStatusEnum("status").default("active").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ─── Application Tables ─────────────────────────────────────────

/**
 * Extended user profile for the app.
 * References the better-auth `user` table.
 */
export const profile = pgTable("profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  bio: text("bio"),
  avatar: text("avatar"),
  gender: text("gender"),
  languages: text("languages").array(),
  interests: text("interests").array(),
  dob: timestamp("dob"),
  address: text("address"),
  phone: text("phone"),
  city: text("city"),
  country: text("country"),
  tags: text("tags").array(),
  priceVoice: integer("price_voice").default(DEFAULT_VOICE_CALL_RATE),
  priceVideo: integer("price_video").default(DEFAULT_VIDEO_CALL_RATE),
  priceChat: integer("price_chat").default(0),
  rating: real("rating").default(0),
  reviewCount: integer("review_count").default(0),
  verified: boolean("verified").default(false),
  verificationStatus: verificationStatusEnum("verification_status").default(
    "pending",
  ),
  balance: real("balance").default(0),
  earningsTotal: real("earnings_total").default(0),
  earningsPending: real("earnings_pending").default(0),
  isOnline: boolean("is_online").default(false),
  lastSeen: timestamp("last_seen"),
  presenceState: presenceStateEnum("presence_state").default("offline"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Call sessions between two users.
 */
export const callSession = pgTable("call_session", {
  id: uuid("id").primaryKey().defaultRandom(),
  callerId: text("caller_id")
    .notNull()
    .references(() => user.id),
  calleeId: text("callee_id")
    .notNull()
    .references(() => user.id),
  state: sessionStateEnum("state").notNull().default("initiated"),
  callType: callTypeEnum("call_type").notNull().default("voice"),
  roomId: text("room_id"), // Agora channel name
  channelName: text("channel_name"), // Agora channel name (explicit)
  startTime: timestamp("start_time").notNull().defaultNow(),
  endTime: timestamp("end_time"),
  duration: integer("duration"), // in seconds
  perMinuteRate: real("per_minute_rate"), // rate charged per minute
  cost: real("cost"), // calculated total cost
  totalAmount: real("total_amount"), // total amount charged
  status: sessionStateEnum("status").default("initiated"),
});

/**
 * User blocks — if A blocks B, B cannot call A.
 */
export const block = pgTable("block", {
  id: uuid("id").primaryKey().defaultRandom(),
  blockerId: text("blocker_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  blockedId: text("blocked_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const transaction = pgTable("transaction", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
  amount: real("amount").notNull(),
  type: transactionTypeEnum("type").notNull(),
  status: transactionStatusEnum("status").notNull().default("pending"),
  referenceId: text("reference_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const review = pgTable("review", {
  id: uuid("id").primaryKey().defaultRandom(),
  callSessionId: uuid("call_session_id").references(() => callSession.id),
  reviewerId: text("reviewer_id")
    .notNull()
    .references(() => user.id),
  targetId: text("target_id")
    .notNull()
    .references(() => user.id),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Wallet — one per user, tracks credit balance.
 */
export const wallet = pgTable("wallet", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  balance: real("balance").notNull().default(0),
  totalCredited: real("total_credited").notNull().default(0),
  totalDebited: real("total_debited").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Wallet transactions — detailed log of every wallet operation
 * with payment gateway references and credit conversion info.
 */
export const walletTransaction = pgTable("wallet_transaction", {
  id: uuid("id").primaryKey().defaultRandom(),
  walletId: uuid("wallet_id")
    .notNull()
    .references(() => wallet.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
  gatewayProvider: text("gateway_provider").notNull().default("razorpay"),
  gatewayOrderId: text("gateway_order_id").unique(),
  gatewayPaymentId: text("gateway_payment_id"),
  gatewaySignature: text("gateway_signature"),
  gatewayCurrency: text("gateway_currency").notNull().default("INR"),
  gatewayAmountSubunit: integer("gateway_amount_subunit"),
  gatewayReceipt: text("gateway_receipt"),
  gatewayStatus: text("gateway_status"),
  amountInr: real("amount_inr").notNull(),
  credits: integer("credits").notNull(),
  type: walletTxTypeEnum("type").notNull(),
  status: walletTxStatusEnum("status").notNull().default("pending"),
  description: text("description"),
  metadata: jsonb("metadata"),
  verifiedAt: timestamp("verified_at"),
  failedAt: timestamp("failed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Payment gateway events - append-only audit trail for every observed
 * gateway lifecycle event tied to wallet recharge transactions.
 */
export const paymentGatewayEvent = pgTable("payment_gateway_event", {
  id: uuid("id").primaryKey().defaultRandom(),
  walletTransactionId: uuid("wallet_transaction_id").references(
    () => walletTransaction.id,
    { onDelete: "set null" },
  ),
  userId: text("user_id").references(() => user.id),
  provider: text("provider").notNull().default("razorpay"),
  eventType: text("event_type").notNull(),
  gatewayOrderId: text("gateway_order_id"),
  gatewayPaymentId: text("gateway_payment_id"),
  gatewaySignature: text("gateway_signature"),
  gatewayStatus: text("gateway_status"),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─── Admin Tables ────────────────────────────────────────────────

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
