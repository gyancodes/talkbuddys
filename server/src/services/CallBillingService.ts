import { eq, sql } from "drizzle-orm";
import { db } from "../lib/db.js";
import { profile } from "../db/schema.js";
import { WalletService } from "./WalletService.js";
import { SessionService } from "./SessionService.js";
import { PresenceService } from "./PresenceService.js";
import { logger } from "../lib/logger.js";

interface ActiveBillingSession {
  sessionId: string;
  callerId: string;
  calleeId: string;
  callType: "video" | "voice";
  ratePerMinute: number;
  startTime: Date;
  lastBilledAt: Date;
  unbilledFractionalCredits: number;
  intervalId: NodeJS.Timeout;
  totalBilled: number; // Track total amount billed so far
}

/**
 * Service for real-time call billing.
 * Deducts coins from caller's wallet during active calls on a 10s cycle.
 * Automatically ends calls when balance is insufficient.
 *
 * Wallet balance is updated in real-time every 10s (so balance checks are accurate),
 * but only a single consolidated wallet_transaction record is created when the call ends
 * (so the user's wallet history is clean and shows per-call billing with duration).
 */
export class CallBillingService {
  private static activeBillingSessions = new Map<
    string,
    ActiveBillingSession
  >();
  // Store completed billing totals (for calls that ended)
  private static completedBillingTotals = new Map<string, number>();
  // Store completed billing metadata for creating the final transaction
  private static completedBillingMeta = new Map<
    string,
    { callerId: string; calleeId: string; callType: "video" | "voice"; ratePerMinute: number; startTime: Date }
  >();

  /**
   * Starts real-time billing for an active call session.
   * Should be called when a call is accepted (state becomes "active").
   */
  static async startBilling(
    sessionId: string,
    callerId: string,
    calleeId: string,
    callType: "video" | "voice",
    ratePerMinute: number,
    startTime: Date,
  ): Promise<void> {
    // Stop any existing billing for this session (idempotent)
    this.stopBilling(sessionId);

    // Check if caller has sufficient balance for at least 1 minute
    const walletBalance = await WalletService.getBalance(callerId);
    if (walletBalance.balance < ratePerMinute) {
      logger.warn(
        { sessionId, callerId, balance: walletBalance.balance, ratePerMinute },
        "Insufficient balance to start billing",
      );
      throw new Error(
        `Insufficient balance. Need ${ratePerMinute} coins, have ${walletBalance.balance}`,
      );
    }

    // Create billing interval - attempt deductions every 10 seconds.
    // Charges are accumulated per-second and debited in whole credits.
    const intervalId = setInterval(async () => {
      try {
        await this.billInterval(sessionId);
      } catch (error) {
        logger.error(
          { error, sessionId },
          "Error during interval billing, stopping billing",
        );
        // Stop billing on error
        await this.stopBillingAndEndCall(sessionId, "billing_error");
      }
    }, 10000); // Every 10 seconds

    // Store active billing session
    this.activeBillingSessions.set(sessionId, {
      sessionId,
      callerId,
      calleeId,
      callType,
      ratePerMinute,
      startTime,
      lastBilledAt: new Date(),
      unbilledFractionalCredits: 0,
      intervalId,
      totalBilled: 0,
    });

    logger.info(
      { sessionId, callerId, calleeId, ratePerMinute },
      "Started real-time 10s billing for call",
    );

    // Bill the first 10-second chunk immediately.
    try {
      await this.billInterval(sessionId, 10);
      logger.info({ sessionId }, "Deducted first 10s interval");
    } catch (err) {
      logger.error({ err, sessionId }, "Failed to bill first interval");
    }
  }

  /**
   * Bills one 10-second interval for the call session.
   * Called every 10 seconds by the interval timer.
   *
   * Uses debitCreditsQuiet (no transaction record) — the consolidated
   * transaction is recorded when the call ends via stopBilling().
   */
  private static async billInterval(
    sessionId: string,
    forcedElapsedSeconds?: number,
  ): Promise<void> {
    const billingSession = this.activeBillingSessions.get(sessionId);
    if (!billingSession) {
      logger.warn({ sessionId }, "Billing interval: session not found");
      return;
    }

    // Verify session is still active
    const session = await SessionService.getSessionById(sessionId);
    if (!session || session.state !== "active") {
      logger.info(
        { sessionId, state: session?.state },
        "Session no longer active, stopping interval billing",
      );
      this.stopBilling(sessionId);
      return;
    }

    const now = new Date();
    const elapsedSeconds =
      forcedElapsedSeconds ??
      (now.getTime() - billingSession.lastBilledAt.getTime()) / 1000;
    if (elapsedSeconds <= 0) {
      return;
    }

    // Accumulate fractional charges, but debit only whole credits
    // because wallet_transaction.credits is integer-backed.
    const pendingCharge =
      (billingSession.ratePerMinute * elapsedSeconds) / 60 +
      billingSession.unbilledFractionalCredits;
    const deduction = Math.floor(pendingCharge);
    billingSession.unbilledFractionalCredits = pendingCharge - deduction;
    billingSession.lastBilledAt = now;

    // Not enough accrued usage to charge 1 full credit yet.
    if (deduction <= 0) {
      return;
    }

    // Check current balance before billing
    const walletBalance = await WalletService.getBalance(
      billingSession.callerId,
    );
    const currentBalance = walletBalance.balance;
    const maxChargeableCredits = Math.max(0, Math.floor(currentBalance));
    const chargeableCredits = Math.min(deduction, maxChargeableCredits);
    const hasInsufficientBalance = chargeableCredits < deduction;

    if (chargeableCredits <= 0) {
      await this.stopBillingAndEndCall(
        sessionId,
        "insufficient_balance",
        currentBalance,
      );
      return;
    }

    try {
      // Deduct coins for this interval (no transaction record — recorded at call end).
      const debitResult = await WalletService.debitCreditsQuiet(
        billingSession.callerId,
        chargeableCredits,
      );

      // Update total billed amount
      billingSession.totalBilled += chargeableCredits;

      // Update companion earnings with the actual billed amount.
      await db
        .update(profile)
        .set({
          earningsTotal: sql`COALESCE(${profile.earningsTotal}, 0) + ${chargeableCredits}`,
          earningsPending: sql`COALESCE(${profile.earningsPending}, 0) + ${chargeableCredits}`,
        })
        .where(eq(profile.userId, billingSession.calleeId));

      // Notify caller of balance update via WebSocket
      await PresenceService.notifyUser(billingSession.callerId, {
        type: "walletBalanceUpdate",
        payload: {
          newBalance: debitResult.newBalance,
          deducted: chargeableCredits,
          sessionId,
          timestamp: Date.now(),
        } as any,
      });

      // End call if this interval couldn't be charged fully.
      if (hasInsufficientBalance) {
        await this.stopBillingAndEndCall(
          sessionId,
          "insufficient_balance",
          debitResult.newBalance,
        );
        return;
      }

      // If balance is now below 1 credit, no further whole-credit billing is possible.
      if (debitResult.newBalance < 1) {
        await this.stopBillingAndEndCall(
          sessionId,
          "balance_exhausted",
          debitResult.newBalance,
        );
        return;
      }

      // Check if balance is low (< 2 minutes remaining)
      const remainingMinutes = Math.floor(
        debitResult.newBalance / billingSession.ratePerMinute,
      );
      if (remainingMinutes <= 2 && remainingMinutes > 0) {
        await PresenceService.notifyBillingWarning(
          billingSession.callerId,
          sessionId,
          debitResult.newBalance,
          remainingMinutes,
        );
      }
    } catch (error) {
      logger.error(
        { error, sessionId, callerId: billingSession.callerId },
        "Failed to debit interval credits, ending call",
      );
      await this.stopBillingAndEndCall(sessionId, "debit_failed");
      throw error;
    }
  }

  /**
   * Stops billing for a session and ends the call.
   */
  private static async stopBillingAndEndCall(
    sessionId: string,
    reason: string,
    remainingBalance?: number,
  ): Promise<void> {
    const billingSession = this.activeBillingSessions.get(sessionId);
    const callerId = billingSession?.callerId;
    const calleeId = billingSession?.calleeId;

    // Stop billing first (this also records the consolidated transaction)
    this.stopBilling(sessionId);

    try {
      // End the session
      await SessionService.endSession(sessionId);

      if (callerId && calleeId) {
        // Notify both users
        await PresenceService.notifyBillingEnd(sessionId, callerId, calleeId);

        // Restore presence to online and broadcast
        await PresenceService.setUserPresence(callerId, "online");
        await PresenceService.setUserPresence(calleeId, "online");
        PresenceService.broadcastPresenceUpdate(callerId, "online");
        PresenceService.broadcastPresenceUpdate(calleeId, "online");

        logger.info(
          { sessionId, reason, remainingBalance },
          "Call ended due to billing issue",
        );
      }
    } catch (error) {
      logger.error(
        { error, sessionId },
        "Failed to end session after billing stop",
      );
    }
  }

  /**
   * Stops billing for a session (when call ends normally).
   * Records a single consolidated wallet transaction for the entire call.
   * Does not end the call - assumes SessionService.endSession was already called.
   */
  static stopBilling(sessionId: string): void {
    const billingSession = this.activeBillingSessions.get(sessionId);
    if (billingSession) {
      clearInterval(billingSession.intervalId);

      const totalBilled = billingSession.totalBilled;
      const durationSeconds = Math.floor(
        (Date.now() - billingSession.startTime.getTime()) / 1000,
      );

      // Store total billed before deleting
      this.completedBillingTotals.set(sessionId, totalBilled);
      this.completedBillingMeta.set(sessionId, {
        callerId: billingSession.callerId,
        calleeId: billingSession.calleeId,
        callType: billingSession.callType,
        ratePerMinute: billingSession.ratePerMinute,
        startTime: billingSession.startTime,
      });
      this.activeBillingSessions.delete(sessionId);

      // Record consolidated wallet transaction asynchronously
      if (totalBilled > 0) {
        WalletService.recordCallCharge(
          billingSession.callerId,
          totalBilled,
          durationSeconds,
          {
            sessionId,
            calleeId: billingSession.calleeId,
            callType: billingSession.callType,
            ratePerMinute: billingSession.ratePerMinute,
          },
        ).catch((err) => {
          logger.error(
            { err, sessionId, totalBilled },
            "Failed to record consolidated call charge transaction",
          );
        });
      }

      logger.info(
        { sessionId, totalBilled, durationSeconds },
        "Stopped billing for call",
      );
    }
  }

  /**
   * Gets the total amount billed so far for a session.
   * Works even after billing has stopped (checks completed totals).
   */
  static getBilledAmount(sessionId: string): number {
    // Check active session first
    const billingSession = this.activeBillingSessions.get(sessionId);
    if (billingSession) {
      return billingSession.totalBilled;
    }
    // Check completed totals
    return this.completedBillingTotals.get(sessionId) || 0;
  }

  /**
   * Checks if billing is active for a session.
   */
  static isBillingActive(sessionId: string): boolean {
    return this.activeBillingSessions.has(sessionId);
  }

  /**
   * Gets all active billing sessions (for monitoring/debugging).
   */
  static getActiveBillingSessions(): ActiveBillingSession[] {
    return Array.from(this.activeBillingSessions.values());
  }
}
