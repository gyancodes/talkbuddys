/**
 * Shared Postgres enums used across multiple schema modules.
 * This file has ZERO table dependencies — safe to import from anywhere.
 */
import { pgEnum } from "drizzle-orm/pg-core";

// ─── User & Presence ────────────────────────────────────────────
export const userRoleEnum = pgEnum("user_role", ["user", "companion", "admin"]);
export const userStatusEnum = pgEnum("user_status", [
  "active",
  "suspended",
  "banned",
]);
export const presenceStateEnum = pgEnum("presence_state", [
  "online",
  "busy",
  "offline",
]);

// ─── Calls ──────────────────────────────────────────────────────
export const sessionStateEnum = pgEnum("session_state", [
  "initiated",
  "active",
  "ended",
  "declined",
  "timeout",
]);
export const callTypeEnum = pgEnum("call_type", ["voice", "video"]);

// ─── Transactions & Wallet ──────────────────────────────────────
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

// ─── Verification & Admin ───────────────────────────────────────
export const verificationStatusEnum = pgEnum("verification_status", [
  "pending",
  "approved",
  "rejected",
]);
export const payoutStatusEnum = pgEnum("payout_status", [
  "pending",
  "processing",
  "completed",
  "failed",
]);

// ─── Reports ────────────────────────────────────────────────────
export const reportStatusEnum = pgEnum("report_status", [
  "pending",
  "resolved",
  "dismissed",
]);

// ─── Deletion Requests ──────────────────────────────────────────
export const deletionRequestStatusEnum = pgEnum("deletion_request_status", [
  "pending",
  "approved",
  "rejected",
]);
