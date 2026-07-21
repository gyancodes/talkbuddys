/**
 * Schema barrel — re-exports every table and enum from domain modules.
 *
 * Consumers keep importing from `../db/schema.js` (this file) and
 * get everything. When you need to scope an import, go to the
 * domain file directly (e.g. `../db/schema/wallet.js`).
 *
 * Module layout:
 *   enums.ts    — all pgEnum definitions (no table deps)
 *   auth.ts     — Better Auth managed tables (user, session, account, verification)
 *   profile.ts  — profile, block, review
 *   calls.ts    — callSession
 *   wallet.ts   — wallet, transaction, walletTransaction, paymentGatewayEvent
 *   admin.ts    — auditLog, verificationDocument, payout, adminSettings
 */

// Enums
export {
  presenceStateEnum,
  sessionStateEnum,
  callTypeEnum,
  userRoleEnum,
  transactionTypeEnum,
  transactionStatusEnum,
  walletTxTypeEnum,
  walletTxStatusEnum,
  verificationStatusEnum,
  userStatusEnum,
  payoutStatusEnum,
  reportStatusEnum,
  deletionRequestStatusEnum,
} from "./enums.js";

// Auth (Better Auth managed)
export { user, session, account, verification } from "./auth.js";

// User profile & social
export { profile, block, review } from "./profile.js";

// Call sessions
export { callSession } from "./calls.js";

// Wallet & payments
export {
  wallet,
  transaction,
  walletTransaction,
  paymentGatewayEvent,
} from "./wallet.js";

// Admin
export {
  auditLog,
  verificationDocument,
  payout,
  adminSettings,
} from "./admin.js";

// Push notifications
export { pushSubscription } from "./push.js";

// Reports
export { report } from "./report.js";

// Deletion Requests
export { deletionRequest } from "./deletionRequest.js";
