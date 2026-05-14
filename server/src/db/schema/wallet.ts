/**
 * Wallet, transactions, and payment gateway tables.
 */
import {
  pgTable,
  text,
  timestamp,
  integer,
  real,
  uuid,
  jsonb,
} from "drizzle-orm/pg-core";
import {
  transactionTypeEnum,
  transactionStatusEnum,
  walletTxTypeEnum,
  walletTxStatusEnum,
} from "./enums.js";
import { user } from "./auth.js";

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
 * Legacy transaction table (simple ledger).
 */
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
 * Payment gateway events — append-only audit trail for every observed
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
