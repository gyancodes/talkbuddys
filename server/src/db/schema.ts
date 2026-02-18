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
  priceVoice: integer("price_voice").default(0),
  priceVideo: integer("price_video").default(0),
  rating: real("rating").default(0),
  reviewCount: integer("review_count").default(0),
  verified: boolean("verified").default(false),
  verificationStatus: verificationStatusEnum("verification_status").default(
    "pending",
  ),
  balance: integer("balance").default(0),
  earningsTotal: integer("earnings_total").default(0),
  earningsPending: integer("earnings_pending").default(0),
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
  roomId: text("room_id"),
  startTime: timestamp("start_time").notNull().defaultNow(),
  endTime: timestamp("end_time"),
  duration: integer("duration"), // in seconds
  cost: real("cost"), // calculated cost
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
  balance: integer("balance").notNull().default(0),
  totalCredited: integer("total_credited").notNull().default(0),
  totalDebited: integer("total_debited").notNull().default(0),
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
  gatewayOrderId: text("gateway_order_id").unique(),
  gatewayPaymentId: text("gateway_payment_id"),
  amountInr: real("amount_inr").notNull(),
  credits: integer("credits").notNull(),
  type: walletTxTypeEnum("type").notNull(),
  status: walletTxStatusEnum("status").notNull().default("pending"),
  description: text("description"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
