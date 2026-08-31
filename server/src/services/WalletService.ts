import { eq, desc, asc, sql, and } from "drizzle-orm";
import { db } from "../lib/db.js";
import {
  wallet,
  walletTransaction,
  profile,
  paymentGatewayEvent,
  payout,
  adminSettings,
} from "../db/schema.js";
import { config } from "../config/index.js";
import { logger } from "../lib/logger.js";
import { logAudit } from "../lib/logger.js";
import { NotificationService } from "./NotificationService.js";
import { getPaymentGateway } from "./PaymentGateway.js";
import { AnalyticsService } from "./AnalyticsService.js";
import type { GatewayOrder, GatewayWebhookEvent } from "../types/index.js";

export class WalletService {
  private static createGatewayReceipt(userId: string): string {
    // Razorpay receipts must be 40 chars or fewer.
    return `w_${userId.slice(0, 12)}_${Date.now().toString(36)}`;
  }

  private static async logPaymentGatewayEvent(
    executor: typeof db | any,
    event: {
      walletTransactionId?: string | null;
      userId?: string | null;
      eventType: string;
      gatewayOrderId?: string | null;
      gatewayPaymentId?: string | null;
      gatewaySignature?: string | null;
      gatewayStatus?: string | null;
      payload?: Record<string, unknown> | null;
    },
  ) {
    await executor.insert(paymentGatewayEvent).values({
      walletTransactionId: event.walletTransactionId ?? null,
      userId: event.userId ?? null,
      provider: "razorpay",
      eventType: event.eventType,
      gatewayOrderId: event.gatewayOrderId ?? null,
      gatewayPaymentId: event.gatewayPaymentId ?? null,
      gatewaySignature: event.gatewaySignature ?? null,
      gatewayStatus: event.gatewayStatus ?? null,
      payload: event.payload ?? null,
    });
  }

  // ─── Credit Conversion ──────────────────────────────────────────

  /**
   * Convert INR amount to wallet credits using the configured rate.
   * Default: 1 INR = 1 credit (configurable via CREDIT_CONVERSION_RATE)
   */
  static convertToCredits(amountInr: number): number {
    return Math.floor(amountInr * config.wallet.creditConversionRate);
  }

  // ─── Wallet CRUD ────────────────────────────────────────────────

  /**
   * Get or create a wallet for the given user.
   * Lazily creates the wallet on first access.
   */
  static async getOrCreateWallet(userId: string) {
    const existing = await db.query.wallet.findFirst({
      where: eq(wallet.userId, userId),
    });

    if (existing) return existing;

    const [newWallet] = await db
      .insert(wallet)
      .values({
        userId,
        balance: 0,
        totalCredited: 0,
        totalDebited: 0,
      })
      .onConflictDoNothing({ target: wallet.userId })
      .returning();

    // If onConflictDoNothing returned nothing (race condition), re-fetch
    if (!newWallet) {
      const refetched = await db.query.wallet.findFirst({
        where: eq(wallet.userId, userId),
      });
      return refetched!;
    }

    logger.info({ userId, walletId: newWallet.id }, "Wallet created");
    return newWallet;
  }

  /**
   * Get wallet balance for a user.
   */
  static async getBalance(userId: string) {
    const w = await this.getOrCreateWallet(userId);
    return {
      balance: w.balance,
      totalCredited: w.totalCredited,
      totalDebited: w.totalDebited,
    };
  }

  // ─── Payment Order Flow ─────────────────────────────────────────

  /**
   * Create a payment order via the gateway and record a pending transaction.
   */
  static async createOrder(userId: string, amountInr: number) {
    // Validate amount
    if (amountInr < config.wallet.minRechargeAmount) {
      throw new Error(
        `Minimum recharge amount is ₹${config.wallet.minRechargeAmount}`,
      );
    }
    if (amountInr > config.wallet.maxRechargeAmount) {
      throw new Error(
        `Maximum recharge amount is ₹${config.wallet.maxRechargeAmount}`,
      );
    }

    const w = await this.getOrCreateWallet(userId);
    const credits = this.convertToCredits(amountInr);
    const gateway = getPaymentGateway();

    // Create order with gateway
    const receipt = this.createGatewayReceipt(userId);
    const amountInSubunit = Math.round(amountInr * 100);
    const order: GatewayOrder = await gateway.createOrder(
      amountInr,
      "INR",
      receipt,
    );

    // Record pending transaction
    const [tx] = await db
      .insert(walletTransaction)
      .values({
        walletId: w.id,
        userId,
        gatewayProvider: "razorpay",
        gatewayOrderId: order.orderId,
        gatewayCurrency: "INR",
        gatewayAmountSubunit: amountInSubunit,
        gatewayReceipt: receipt,
        gatewayStatus: order.status,
        amountInr,
        credits,
        type: "credit_purchase",
        status: "pending",
        description: "Wallet top-up",
        metadata: { receipt, gatewayStatus: order.status },
      })
      .returning();

    await this.logPaymentGatewayEvent(db, {
      walletTransactionId: tx.id,
      userId,
      eventType: "order_created",
      gatewayOrderId: order.orderId,
      gatewayStatus: order.status,
      payload: {
        amountInr,
        amountInSubunit,
        currency: "INR",
        credits,
        receipt,
      },
    });

    logger.info(
      { userId, orderId: order.orderId, amountInr, credits },
      "Payment order created",
    );

    void AnalyticsService.trackPayment("recharge_order_created", {
      userId,
      orderId: order.orderId,
      amountInr,
      credits,
    });

    return {
      orderId: order.orderId,
      amount: amountInr,
      currency: "INR",
      credits,
      transactionId: tx.id,
      gatewayConfig: {
        key: gateway.getPublicKey(),
        name: "TalkBuddys",
        description: `Add ${credits} credits`,
        amount: amountInSubunit,
        currency: "INR",
        prefill: {},
      },
    };
  }

  // ─── Payment Verification ───────────────────────────────────────

  /**
   * Verify a payment and credit the wallet atomically.
   * Uses a DB transaction with rollback on failure.
   */
  static async verifyPayment(
    userId: string,
    orderId: string,
    paymentId: string,
    signature: string,
  ) {
    const gateway = getPaymentGateway();
    const [existingTx] = await db
      .select()
      .from(walletTransaction)
      .where(eq(walletTransaction.gatewayOrderId, orderId))
      .limit(1);

    // 1. Verify with gateway
    const isValid = await gateway.verifyPayment(orderId, paymentId, signature);
    if (!isValid) {
      // Mark transaction as failed
      await db
        .update(walletTransaction)
        .set({
          status: "failed",
          gatewayPaymentId: paymentId,
          gatewaySignature: signature,
          gatewayStatus: "signature_verification_failed",
          metadata: sql`COALESCE(metadata, '{}'::jsonb) || '{"failureReason": "signature_mismatch"}'::jsonb`,
          failedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(walletTransaction.gatewayOrderId, orderId));

      await this.logPaymentGatewayEvent(db, {
        walletTransactionId: existingTx?.id ?? null,
        userId,
        eventType: "signature_verification_failed",
        gatewayOrderId: orderId,
        gatewayPaymentId: paymentId,
        gatewaySignature: signature,
        gatewayStatus: "signature_verification_failed",
        payload: {
          reason: "signature_mismatch",
        },
      });

      throw new Error("Payment verification failed — invalid signature");
    }

    await this.logPaymentGatewayEvent(db, {
      walletTransactionId: existingTx?.id ?? null,
      userId,
      eventType: "signature_verified",
      gatewayOrderId: orderId,
      gatewayPaymentId: paymentId,
      gatewaySignature: signature,
      gatewayStatus: "signature_verified",
    });

    // 2. Credit wallet atomically
    return await this.creditWalletForOrder(userId, orderId, paymentId, signature);
  }

  /**
   * Credit wallet for a verified order. Idempotent — safe to call multiple times.
   * Used by both verify-payment endpoint and webhook handler.
   */
  static async creditWalletForOrder(
    userId: string,
    orderId: string,
    paymentId: string,
    signature?: string,
  ) {
    // Use a DB transaction for atomicity
    return await db.transaction(async (tx) => {
      // Find the pending transaction
      const [pendingTx] = await tx
        .select()
        .from(walletTransaction)
        .where(eq(walletTransaction.gatewayOrderId, orderId))
        .limit(1);

      if (!pendingTx) {
        throw new Error(`No transaction found for order ${orderId}`);
      }

      // Idempotency: if already processed, return current state
      if (pendingTx.status === "success") {
        const w = await tx.query.wallet.findFirst({
          where: eq(wallet.userId, userId),
        });
        return {
          success: true,
          credits: pendingTx.credits,
          newBalance: w?.balance ?? 0,
          transactionId: pendingTx.id,
          alreadyProcessed: true,
        };
      }

      if (pendingTx.status === "failed") {
        throw new Error(`Transaction ${pendingTx.id} already marked as failed`);
      }

      // Verify the transaction belongs to this user
      if (pendingTx.userId !== userId) {
        throw new Error("Transaction does not belong to this user");
      }

      // Update transaction status
      await tx
        .update(walletTransaction)
        .set({
          status: "success",
          gatewayPaymentId: paymentId,
          gatewaySignature: signature ?? pendingTx.gatewaySignature ?? null,
          gatewayStatus: "verified",
          verifiedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(walletTransaction.id, pendingTx.id));

      await this.logPaymentGatewayEvent(tx, {
        walletTransactionId: pendingTx.id,
        userId,
        eventType: "wallet_credited",
        gatewayOrderId: orderId,
        gatewayPaymentId: paymentId,
        gatewaySignature: signature ?? pendingTx.gatewaySignature ?? null,
        gatewayStatus: "verified",
        payload: {
          credits: pendingTx.credits,
          amountInr: pendingTx.amountInr,
        },
      });

      // Credit wallet balance
      const [updatedWallet] = await tx
        .update(wallet)
        .set({
          balance: sql`${wallet.balance} + ${pendingTx.credits}`,
          totalCredited: sql`${wallet.totalCredited} + ${pendingTx.credits}`,
          updatedAt: new Date(),
        })
        .where(eq(wallet.id, pendingTx.walletId))
        .returning();

      // Also sync profile.balance for backward compatibility
      await tx
        .update(profile)
        .set({
          balance: sql`COALESCE(${profile.balance}, 0) + ${pendingTx.credits}`,
          updatedAt: new Date(),
        })
        .where(eq(profile.userId, userId));

      // Audit log
      logAudit("wallet_credit", userId, {
        transactionId: pendingTx.id,
        orderId,
        paymentId,
        amountInr: pendingTx.amountInr,
        credits: pendingTx.credits,
        newBalance: updatedWallet.balance,
      });

      logger.info(
        {
          userId,
          orderId,
          credits: pendingTx.credits,
          newBalance: updatedWallet.balance,
        },
        "Wallet credited successfully",
      );

      NotificationService.sendToUser(userId, {
        type: "wallet_credited",
        title: "Wallet Top-Up Successful",
        body: `${pendingTx.credits} credits added. Balance: ${updatedWallet.balance} credits`,
        data: {
          credits: String(pendingTx.credits),
          newBalance: String(updatedWallet.balance),
          transactionId: pendingTx.id,
        },
      });

      void AnalyticsService.trackPayment("payment_verified", {
        userId,
        orderId,
        paymentId,
        credits: pendingTx.credits,
        amountInr: pendingTx.amountInr,
      });

      return {
        success: true,
        credits: pendingTx.credits,
        newBalance: updatedWallet.balance,
        transactionId: pendingTx.id,
        alreadyProcessed: false,
      };
    });
  }

  // ─── Webhook Processing ─────────────────────────────────────────

  /**
   * Process a payment gateway webhook event.
   * Handles payment.captured and payment.failed events.
   */
  static async processWebhookEvent(event: GatewayWebhookEvent) {
    const paymentEntity = event.payload?.payment?.entity;
    if (!paymentEntity) {
      logger.warn(
        { event: event.event },
        "Webhook event missing payment entity",
      );
      return { processed: false, reason: "missing_payment_entity" };
    }

    const { id: paymentId, order_id: orderId, status } = paymentEntity;

    // Find the transaction
    const [tx] = await db
      .select()
      .from(walletTransaction)
      .where(eq(walletTransaction.gatewayOrderId, orderId))
      .limit(1);

    await this.logPaymentGatewayEvent(db, {
      walletTransactionId: tx?.id ?? null,
      userId: tx?.userId ?? null,
      eventType: `webhook_${event.event}`,
      gatewayOrderId: orderId,
      gatewayPaymentId: paymentId,
      gatewayStatus: status,
      payload: event as unknown as Record<string, unknown>,
    });

    if (!tx) {
      logger.warn({ orderId }, "Webhook: no transaction found for order");
      return { processed: false, reason: "transaction_not_found" };
    }

    void AnalyticsService.trackPayment("webhook_received", {
      orderId,
      paymentId,
      event: event.event,
      userId: tx.userId,
    });

    // Already processed — idempotent
    if (tx.status !== "pending") {
      logger.info(
        { orderId, currentStatus: tx.status },
        "Webhook: transaction already processed",
      );
      return { processed: true, reason: "already_processed" };
    }

    switch (event.event) {
      case "payment.captured": {
        const result = await this.creditWalletForOrder(
          tx.userId,
          orderId,
          paymentId,
        );
        await db
          .update(walletTransaction)
          .set({
            gatewayStatus: status,
            updatedAt: new Date(),
          })
          .where(eq(walletTransaction.id, tx.id));
        return { processed: true, result };
      }

      case "payment.failed": {
        await db
          .update(walletTransaction)
          .set({
            status: "failed",
            gatewayPaymentId: paymentId,
            gatewayStatus: status,
            metadata: sql`COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({ failureReason: "payment_failed", gatewayStatus: status })}::jsonb`,
            failedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(walletTransaction.id, tx.id));

        logger.info(
          { orderId, paymentId },
          "Webhook: payment marked as failed",
        );

        return { processed: true, reason: "payment_failed" };
      }

      default:
        logger.info({ event: event.event }, "Webhook: unhandled event type");
        return { processed: false, reason: "unhandled_event" };
    }
  }

  // ─── Wallet Summary ──────────────────────────────────────────────

  /**
   * Get a full wallet summary including balance, totals, and last transaction date.
   */
  static async getWalletSummary(userId: string) {
    const w = await this.getOrCreateWallet(userId);

    // Get last transaction date
    const lastTx = await db.query.walletTransaction.findFirst({
      where: eq(walletTransaction.userId, userId),
      orderBy: [desc(walletTransaction.createdAt)],
      columns: { createdAt: true },
    });

    return {
      balance: w.balance,
      totalCredited: w.totalCredited,
      totalDebited: w.totalDebited,
      lastTransactionAt: lastTx?.createdAt ?? null,
      createdAt: w.createdAt,
      updatedAt: w.updatedAt,
    };
  }

  // ─── Transaction History ────────────────────────────────────────

  /**
   * Get paginated and filtered transaction history for a user.
   */
  static async getTransactions(
    userId: string,
    options: {
      limit?: number;
      offset?: number;
      type?: string;
      status?: string;
      from?: Date;
      to?: Date;
      sort?: "asc" | "desc";
    } = {},
  ) {
    const {
      limit = 50,
      offset = 0,
      type,
      status,
      from,
      to,
      sort = "desc",
    } = options;

    const conditions: any[] = [eq(walletTransaction.userId, userId)];

    if (type) {
      conditions.push(eq(walletTransaction.type, type as any));
    }
    if (status) {
      conditions.push(eq(walletTransaction.status, status as any));
    }
    if (from) {
      conditions.push(sql`${walletTransaction.createdAt} >= ${from}`);
    }
    if (to) {
      conditions.push(sql`${walletTransaction.createdAt} <= ${to}`);
    }

    const orderDirection =
      sort === "asc"
        ? [asc(walletTransaction.createdAt)]
        : [desc(walletTransaction.createdAt)];

    const transactions = await db
      .select()
      .from(walletTransaction)
      .where(and(...conditions))
      .orderBy(...orderDirection)
      .limit(limit)
      .offset(offset);

    // Get total count for pagination
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(walletTransaction)
      .where(and(...conditions));

    return {
      transactions,
      total: count,
      limit,
      offset,
      hasMore: offset + limit < count,
    };
  }

  // ─── Debit Operations (for call charges, etc.) ──────────────────

  /**
   * Debit credits from a user's wallet (e.g., for call charges).
   * Returns the updated balance or throws if insufficient funds.
   */
  static async debitCredits(
    userId: string,
    credits: number,
    description: string,
    metadata?: Record<string, unknown>,
  ) {
    return await db.transaction(async (tx) => {
      const w = await tx.query.wallet.findFirst({
        where: eq(wallet.userId, userId),
      });

      if (!w) {
        throw new Error("Wallet not found");
      }

      // Atomic conditional debit — prevents concurrent ticks from overdrawing.
      // The UPDATE only matches when the balance covers the charge, so two
      // parallel debits cannot both pass a separate read+check.
      const [updatedWallet] = await tx
        .update(wallet)
        .set({
          balance: sql`${wallet.balance} - ${credits}`,
          totalDebited: sql`${wallet.totalDebited} + ${credits}`,
          updatedAt: new Date(),
        })
        .where(and(eq(wallet.id, w.id), sql`${wallet.balance} >= ${credits}`))
        .returning();

      if (!updatedWallet) {
        throw new Error("Insufficient wallet balance");
      }

      // Create debit transaction
      const [debitTx] = await tx
        .insert(walletTransaction)
        .values({
          walletId: w.id,
          userId,
          amountInr: credits / config.wallet.creditConversionRate,
          credits: -credits,
          type: "debit_call",
          status: "success",
          description,
          metadata: metadata ?? null,
        })
        .returning();

      // Sync profile.balance
      await tx
        .update(profile)
        .set({
          balance: sql`GREATEST(COALESCE(${profile.balance}, 0) - ${credits}, 0)`,
          updatedAt: new Date(),
        })
        .where(eq(profile.userId, userId));

      logAudit("wallet_debit", userId, {
        transactionId: debitTx.id,
        credits,
        description,
        newBalance: updatedWallet.balance,
      });

      void AnalyticsService.trackPayment("call_deducted", {
        userId,
        credits,
        description,
      });

      return {
        transactionId: debitTx.id,
        credits: -credits,
        newBalance: updatedWallet.balance,
      };
    });
  }

  /**
   * Silently debit credits from a user's wallet WITHOUT creating a transaction record.
   * Used for real-time 10s billing ticks — the consolidated transaction is recorded at call end.
   * If calleeId is provided, companion earnings are credited atomically in the same transaction.
   */
  static async debitCreditsQuiet(
    userId: string,
    credits: number,
    calleeId?: string,
    companionCredits?: number,
  ) {
    return await db.transaction(async (tx) => {
      const w = await tx.query.wallet.findFirst({
        where: eq(wallet.userId, userId),
      });

      if (!w) {
        throw new Error("Wallet not found");
      }

      // Atomic conditional debit — prevents concurrent billing ticks from
      // overdrawing the wallet (see debitCredits for details).
      const [updatedWallet] = await tx
        .update(wallet)
        .set({
          balance: sql`${wallet.balance} - ${credits}`,
          totalDebited: sql`${wallet.totalDebited} + ${credits}`,
          updatedAt: new Date(),
        })
        .where(and(eq(wallet.id, w.id), sql`${wallet.balance} >= ${credits}`))
        .returning();

      if (!updatedWallet) {
        throw new Error("Insufficient wallet balance");
      }

      // Sync profile.balance
      await tx
        .update(profile)
        .set({
          balance: sql`GREATEST(COALESCE(${profile.balance}, 0) - ${credits}, 0)`,
          updatedAt: new Date(),
        })
        .where(eq(profile.userId, userId));

      // Credit companion earnings in the SAME transaction (prevents lost earnings on crash)
      const companionAmount = companionCredits ?? credits;
      if (calleeId && companionAmount > 0) {
        await tx
          .update(profile)
          .set({
            earningsTotal: sql`COALESCE(${profile.earningsTotal}, 0) + ${companionAmount}`,
            earningsPending: sql`COALESCE(${profile.earningsPending}, 0) + ${companionAmount}`,
            updatedAt: new Date(),
          })
          .where(eq(profile.userId, calleeId));
      }

      return {
        newBalance: updatedWallet.balance,
      };
    });
  }

  /**
   * Record a single consolidated call charge transaction at end of call.
   * This replaces the many per-10s transaction entries with one summary entry.
   */
  static async recordCallCharge(
    userId: string,
    totalCredits: number,
    durationSeconds: number,
    metadata: Record<string, unknown>,
  ) {
    if (totalCredits <= 0) return;

    const w = await this.getOrCreateWallet(userId);
    const description =
      metadata.callType === "video"
        ? "Video call"
        : metadata.callType === "voice"
          ? "Voice call"
          : "Call charge";

    const [callTx] = await db
      .insert(walletTransaction)
      .values({
        walletId: w.id,
        userId,
        amountInr: totalCredits / config.wallet.creditConversionRate,
        credits: -totalCredits,
        type: "debit_call",
        status: "success",
        description,
        metadata: {
          ...metadata,
          durationSeconds,
          totalCredits,
        },
      })
      .returning();

    logAudit("wallet_call_charge", userId, {
      transactionId: callTx.id,
      credits: totalCredits,
      durationSeconds,
      description,
    });

    void AnalyticsService.trackPayment("call_deducted", {
      userId,
      credits: totalCredits,
      durationSeconds,
      description,
    });

    return callTx;
  }

  // ─── Demo Coins (for testing) ────────────────────────────────────

  /**
   * Adds demo coins to a user's wallet for testing purposes.
   * Creates a bonus transaction record.
   */
  static async addDemoCoins(userId: string, amount: number = 100) {
    return await db.transaction(async (tx) => {
      const w = await this.getOrCreateWallet(userId);

      // Create bonus transaction
      const [bonusTx] = await tx
        .insert(walletTransaction)
        .values({
          walletId: w.id,
          userId,
          amountInr: amount / config.wallet.creditConversionRate,
          credits: amount,
          type: "bonus",
          status: "success",
          description: "Bonus credits",
          metadata: { source: "demo", amount },
        })
        .returning();

      // Update wallet balance
      const [updatedWallet] = await tx
        .update(wallet)
        .set({
          balance: sql`${wallet.balance} + ${amount}`,
          totalCredited: sql`${wallet.totalCredited} + ${amount}`,
          updatedAt: new Date(),
        })
        .where(eq(wallet.id, w.id))
        .returning();

      // Sync profile.balance
      await tx
        .update(profile)
        .set({
          balance: sql`COALESCE(${profile.balance}, 0) + ${amount}`,
          updatedAt: new Date(),
        })
        .where(eq(profile.userId, userId));

      logAudit("wallet_demo_coins_added", userId, {
        transactionId: bonusTx.id,
        credits: amount,
        newBalance: updatedWallet.balance,
      });

      logger.info(
        { userId, amount, newBalance: updatedWallet.balance },
        "Demo coins added",
      );

      return {
        transactionId: bonusTx.id,
        credits: amount,
        newBalance: updatedWallet.balance,
      };
    });
  }

  // ─── Earnings Withdrawal ─────────────────────────────────────────

  /**
   * Withdraws companion earnings and creates a payout request.
   */
  static async withdrawEarnings(userId: string, amount: number, paymentMethod: string, paymentDetails: any) {
    if (amount <= 0) {
      throw new Error("Withdrawal amount must be greater than 0");
    }

    return await db.transaction(async (tx) => {
      // Minimum payout comes from admin settings (key: min_payout_amount),
      // defaulting to 500 coins when unset.
      const [minPayoutSetting] = await tx
        .select({ value: adminSettings.value })
        .from(adminSettings)
        .where(eq(adminSettings.key, "min_payout_amount"))
        .limit(1);

      const minPayout = Number(minPayoutSetting?.value ?? 500);
      if (amount < minPayout) {
        throw new Error(`Minimum withdrawal amount is ${minPayout} coins`);
      }

      // 1. Check companion profile for earnings
      const [userProfile] = await tx
        .select()
        .from(profile)
        .where(eq(profile.userId, userId))
        .limit(1);

      if (!userProfile) {
        throw new Error("User profile not found");
      }

      if ((userProfile.earningsPending || 0) < amount) {
        throw new Error("Insufficient pending earnings");
      }

      // 2. Create a payout record
      const schema = await import("../db/schema.js");

      const [payoutRec] = await tx
        .insert(schema.payout)
        .values({
          companionId: userId,
          amount,
          status: "pending",
          paymentMethod,
          paymentDetails,
        } as any)
        .returning();

      // 3. Deduct from earningsPending
      await tx
        .update(profile)
        .set({
          earningsPending: sql`GREATEST(COALESCE(${profile.earningsPending}, 0) - ${amount}, 0)`,
          updatedAt: new Date(),
        })
        .where(eq(profile.userId, userId));

      logAudit("earnings_withdraw_requested", userId, {
        payoutId: payoutRec.id,
        amount,
        paymentMethod,
      });

      void AnalyticsService.trackPayment("payout_requested", {
        userId,
        amount,
        paymentMethod,
        payoutId: payoutRec.id,
      });

      return payoutRec;
    });
  }

  // ─── Withdrawal History ─────────────────────────────────────

  static async getWithdrawalHistory(
    userId: string,
    options?: { limit?: number; offset?: number },
  ) {
    const limit = options?.limit ?? 20;
    const offset = options?.offset ?? 0;

    const [rows, totalResult] = await Promise.all([
      db
        .select()
        .from(payout)
        .where(eq(payout.companionId, userId))
        .orderBy(desc(payout.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`COUNT(*)` })
        .from(payout)
        .where(eq(payout.companionId, userId)),
    ]);

    const total = Number(totalResult[0]?.count ?? 0);

    return {
      withdrawals: rows,
      total,
      limit,
      offset,
      hasMore: offset + limit < total,
    };
  }
}
