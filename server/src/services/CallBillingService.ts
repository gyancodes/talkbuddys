import { eq, and, sql } from "drizzle-orm";
import { db } from "../lib/db.js";
import { callSession, profile } from "../db/schema.js";
import { WalletService } from "./WalletService.js";
import { SessionService } from "./SessionService.js";
import { PresenceService } from "./PresenceService.js";
import { logger } from "../lib/logger.js";

interface ActiveBillingSession {
  sessionId: string;
  callerId: string;
  calleeId: string;
  ratePerMinute: number;
  startTime: Date;
  lastBilledMinute: number; // Track which minute was last billed (0-indexed)
  intervalId: NodeJS.Timeout;
  totalBilled: number; // Track total amount billed so far
}

/**
 * Service for real-time call billing.
 * Deducts coins from caller's wallet every minute during active calls.
 * Automatically ends calls when balance is insufficient.
 */
export class CallBillingService {
  private static activeBillingSessions = new Map<
    string,
    ActiveBillingSession
  >();
  // Store completed billing totals (for calls that ended)
  private static completedBillingTotals = new Map<string, number>();

  /**
   * Starts real-time billing for an active call session.
   * Should be called when a call is accepted (state becomes "active").
   */
  static async startBilling(
    sessionId: string,
    callerId: string,
    calleeId: string,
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

    // Create billing interval - deduct every minute
    const intervalId = setInterval(async () => {
      try {
        await this.billMinute(sessionId);
      } catch (error) {
        logger.error(
          { error, sessionId },
          "Error during minute billing, stopping billing",
        );
        // Stop billing on error
        await this.stopBillingAndEndCall(sessionId, "billing_error");
      }
    }, 60000); // Every 60 seconds

    // Store active billing session
    this.activeBillingSessions.set(sessionId, {
      sessionId,
      callerId,
      calleeId,
      ratePerMinute,
      startTime,
      lastBilledMinute: -1, // Will be incremented to 0 on first billing
      intervalId,
      totalBilled: 0,
    });

    logger.info(
      { sessionId, callerId, calleeId, ratePerMinute },
      "Started real-time billing for call",
    );

    // Bill the first minute immediately (pro-rated)
    // This ensures payment happens right away, not after 1 minute
    try {
      await this.billMinute(sessionId);
      logger.info({ sessionId }, "Deducted first pro-rated minute");
    } catch (err) {
      logger.error({ err, sessionId }, "Failed to bill first minute");
    }
  }

  /**
   * Bills one minute for the call session.
   * Called every 60 seconds by the interval timer.
   */
  private static async billMinute(sessionId: string): Promise<void> {
    const billingSession = this.activeBillingSessions.get(sessionId);
    if (!billingSession) {
      logger.warn({ sessionId }, "Billing session not found");
      return;
    }

    // Verify session is still active
    const session = await SessionService.getSessionById(sessionId);
    if (!session || session.state !== "active") {
      logger.info(
        { sessionId, state: session?.state },
        "Session no longer active, stopping billing",
      );
      this.stopBilling(sessionId);
      return;
    }

    // Increment minute counter
    billingSession.lastBilledMinute += 1;
    const currentMinute = billingSession.lastBilledMinute;

    // Check current balance before billing
    const walletBalance = await WalletService.getBalance(
      billingSession.callerId,
    );
    const currentBalance = walletBalance.balance;

    // If insufficient balance, end the call
    if (currentBalance < billingSession.ratePerMinute) {
      logger.warn(
        {
          sessionId,
          callerId: billingSession.callerId,
          balance: currentBalance,
          ratePerMinute: billingSession.ratePerMinute,
        },
        "Insufficient balance during call, ending call",
      );

      await this.stopBillingAndEndCall(
        sessionId,
        "insufficient_balance",
        currentBalance,
      );
      return;
    }

    try {
      // Deduct coins for this minute
      const debitResult = await WalletService.debitCredits(
        billingSession.callerId,
        billingSession.ratePerMinute,
        `Call charge - ${billingSession.ratePerMinute} coins/min (minute ${currentMinute + 1})`,
        {
          sessionId,
          calleeId: billingSession.calleeId,
          minute: currentMinute + 1,
          callType: session.callType,
        },
      );

      // Update total billed amount
      billingSession.totalBilled += billingSession.ratePerMinute;

      // Update companion earnings
      await db
        .update(profile)
        .set({
          earningsTotal: sql`COALESCE(${profile.earningsTotal}, 0) + ${billingSession.ratePerMinute}`,
          earningsPending: sql`COALESCE(${profile.earningsPending}, 0) + ${billingSession.ratePerMinute}`,
        })
        .where(eq(profile.userId, billingSession.calleeId));

      // Notify caller of balance update via WebSocket
      await PresenceService.notifyUser(billingSession.callerId, {
        type: "walletBalanceUpdate",
        payload: {
          newBalance: debitResult.newBalance,
          deducted: billingSession.ratePerMinute,
          sessionId,
          timestamp: Date.now(),
        } as any,
      });

      // If balance is now zero or below, end the call immediately
      if (debitResult.newBalance <= 0) {
        await this.stopBillingAndEndCall(sessionId, "balance_exhausted", 0);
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

      logger.info(
        {
          sessionId,
          callerId: billingSession.callerId,
          minute: currentMinute + 1,
          deducted: billingSession.ratePerMinute,
          newBalance: debitResult.newBalance,
        },
        "Billed minute for call",
      );
    } catch (error) {
      // If debit fails (e.g., insufficient balance race condition), end call
      logger.error(
        { error, sessionId, callerId: billingSession.callerId },
        "Failed to debit credits, ending call",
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

    // Stop billing first
    this.stopBilling(sessionId);

    try {
      // End the session
      await SessionService.endSession(sessionId);

      if (callerId && calleeId) {
        // Notify both users
        await PresenceService.notifyBillingEnd(sessionId, callerId, calleeId);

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
   * Does not end the call - assumes SessionService.endSession was already called.
   */
  static stopBilling(sessionId: string): void {
    const billingSession = this.activeBillingSessions.get(sessionId);
    if (billingSession) {
      clearInterval(billingSession.intervalId);
      // Store total billed before deleting
      this.completedBillingTotals.set(sessionId, billingSession.totalBilled);
      this.activeBillingSessions.delete(sessionId);

      logger.info(
        { sessionId, totalBilled: billingSession.totalBilled },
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
