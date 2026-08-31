import { randomUUID } from "crypto";
import { eq, and, or, inArray, lt, sql, desc } from "drizzle-orm";
import { db } from "../lib/db.js";
import { callSession, user, profile } from "../db/schema.js";
import { logger } from "../lib/logger.js";
import { Session, SessionState, CallType } from "../types/index.js";
import { CallBillingService } from "./CallBillingService.js";
import { WalletService } from "./WalletService.js";
import { getCallRate } from "../constants/callRates.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "../errors/AppError.js";
import { AnalyticsService } from "./AnalyticsService.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class SessionService {
  /**
   * Creates a new call session between caller and callee.
   * Uses crypto.randomUUID for unpredictable session IDs.
   */
  static async createSession(
    callerId: string,
    calleeId: string,
    callType: CallType = "voice",
  ): Promise<Session> {
    if (callerId === calleeId) {
      throw new BadRequestError("Cannot call yourself");
    }

    const existingUsers = await db
      .select({ id: user.id })
      .from(user)
      .where(inArray(user.id, [callerId, calleeId]));
    const existingUserIds = new Set(existingUsers.map((row) => row.id));

    if (!existingUserIds.has(callerId)) {
      throw new NotFoundError("Caller");
    }

    if (!existingUserIds.has(calleeId)) {
      throw new NotFoundError("Callee");
    }

    const sessionId = randomUUID();

    const [row] = await db
      .insert(callSession)
      .values({
        id: sessionId,
        callerId,
        calleeId,
        callType,
        state: "initiated",
        startTime: new Date(),
      })
      .returning();

    void AnalyticsService.trackCall("initiated", {
      sessionId,
      callerId,
      calleeId,
      callType,
    });

    return this.mapFromDb(row);
  }

  /**
   * Retrieves a session by ID.
   */
  static async getSessionById(sessionId: string): Promise<Session | null> {
    if (!UUID_REGEX.test(sessionId)) {
      return null;
    }

    const rows = await db
      .select()
      .from(callSession)
      .where(eq(callSession.id, sessionId))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapFromDb(rows[0]);
  }

  /**
   * Atomically accepts a session — only transitions from 'initiated' state.
   * Prevents race conditions from double-accept.
   * Starts real-time billing when call becomes active.
   */
  static async acceptSession(sessionId: string): Promise<Session> {
    const activated = await db.transaction(async (tx) => {
      // Fetch session details first to get caller/callee info
      const [existing] = await tx
        .select()
        .from(callSession)
        .where(eq(callSession.id, sessionId))
        .limit(1);

      if (!existing) {
        throw new Error("Session not found");
      }

      if (existing.state !== "initiated") {
        logger.warn({ sessionId }, "Session accept failed - invalid state");
        throw new Error(
          "Session cannot be accepted (already active, declined, or ended)",
        );
      }

      const ratePerMinute = getCallRate(existing.callType);

      // Check caller has sufficient balance for at least 1 minute
      const walletBalance = await WalletService.getBalance(existing.callerId);
      if (walletBalance.balance < ratePerMinute) {
        logger.warn(
          {
            sessionId,
            callerId: existing.callerId,
            balance: walletBalance.balance,
            ratePerMinute,
          },
          "Insufficient balance to accept call",
        );
        throw new Error(
          `Insufficient balance. Need ${ratePerMinute} coins, have ${walletBalance.balance}`,
        );
      }

      // Update session state and set rate
      const [updated] = await tx
        .update(callSession)
        .set({
          state: "active",
          startTime: new Date(), // Reset start time when call actually starts
          perMinuteRate: ratePerMinute,
        })
        .where(
          and(eq(callSession.id, sessionId), eq(callSession.state, "initiated")),
        )
        .returning();

      if (!updated) {
        throw new Error("Failed to accept session");
      }

      return {
        session: this.mapFromDb(updated),
        callerId: existing.callerId,
        calleeId: existing.calleeId,
        ratePerMinute,
        startTime: updated.startTime!,
      };
    });

    // Start billing only after transaction commit so active state is visible.
    try {
      await CallBillingService.startBilling(
        sessionId,
        activated.callerId,
        activated.calleeId,
        activated.session.callType,
        activated.ratePerMinute,
        activated.startTime,
      );
    } catch (error) {
      logger.error({ error, sessionId }, "Failed to start billing");

      // Compensating rollback if billing startup fails after session activation.
      await db
        .update(callSession)
        .set({
          state: "initiated",
          endTime: null,
          duration: null,
          cost: null,
          perMinuteRate: null,
        })
        .where(
          and(eq(callSession.id, sessionId), eq(callSession.state, "active")),
        );

      throw error;
    }

    void AnalyticsService.trackCall("accepted", {
      sessionId,
      callerId: activated.callerId,
      calleeId: activated.calleeId,
      callType: activated.session.callType,
      ratePerMinute: activated.ratePerMinute,
    });

    return activated.session;
  }

  /**
   * Atomically declines a session - only transitions from 'initiated' state.
   */
  static async declineSession(sessionId: string): Promise<Session> {
    const rows = await db
      .update(callSession)
      .set({ state: "declined", endTime: new Date() })
      .where(
        and(eq(callSession.id, sessionId), eq(callSession.state, "initiated")),
      )
      .returning();

    if (rows.length === 0) {
      logger.warn({ sessionId }, "Session decline failed — invalid state");
      throw new Error("Session cannot be declined");
    }

    void AnalyticsService.trackCall("rejected", {
      sessionId,
      callerId: rows[0].callerId,
      calleeId: rows[0].calleeId,
    });

    return this.mapFromDb(rows[0]);
  }

  /**
   * Ends a session — only transitions from 'initiated' or 'active'.
   * Stops real-time billing and calculates final cost.
   * Note: Most billing happens in real-time via CallBillingService.
   * This method stops billing and records final totals.
   */
  static async endSession(sessionId: string): Promise<Session> {
    const endTime = new Date();

    // Stop real-time billing first
    await CallBillingService.stopBilling(sessionId);

    return await db.transaction(async (tx) => {
      // 1. Fetch current session details
      const [existing] = await tx
        .select()
        .from(callSession)
        .where(eq(callSession.id, sessionId))
        .limit(1);

      if (!existing) {
        throw new Error("Session not found");
      }

      if (
        existing.state === "ended" ||
        existing.state === "declined" ||
        existing.state === "timeout"
      ) {
        return this.mapFromDb(existing);
      }

      // 2. Calculate duration - only for active calls that were actually connected
      const duration = existing.state === "active" && existing.startTime
        ? Math.floor((endTime.getTime() - existing.startTime.getTime()) / 1000)
        : 0;

      // 3. Get total cost from billing service
      // Note: billing is stopped before this method is called, so we check the last billed amount
      let cost = 0;
      let rate = existing.perMinuteRate || 1;

      // Try to get billed amount from billing service (may have been stopped already)
      const billedAmount = CallBillingService.getBilledAmount(sessionId);
      if (billedAmount > 0) {
        cost = billedAmount;
      } else if (existing.state === "active" && duration > 10) {
        // Session was active but billing state was lost (e.g. server restart).
        // Calculate cost from duration and debit immediately to prevent coin loss.
        const minutes = Math.max(1, Math.ceil(duration / 60));
        cost = minutes * rate;
        try {
          await WalletService.debitCreditsQuiet(
            existing.callerId,
            cost,
            existing.calleeId,
          );
          logger.info(
            { sessionId, callerId: existing.callerId, calleeId: existing.calleeId, cost, duration },
            "Recovered billing for orphaned active session",
          );
        } catch (debitErr) {
          logger.error(
            { debitErr, sessionId, cost },
            "Failed to debit wallet for orphaned session — call goes unbilled",
          );
          cost = 0;
        }
      } else {
        // Fallback: calculate from duration (for calls that never became active)
        const minutes = Math.ceil(duration / 60);
        cost = minutes * rate;
      }

      // 4. Update Session
      const [updatedSession] = await tx
        .update(callSession)
        .set({
          state: "ended",
          endTime,
          duration,
          cost,
          perMinuteRate: rate,
        })
        .where(
          and(
            eq(callSession.id, sessionId),
            inArray(callSession.state, ["initiated", "active"]),
          ),
        )
        .returning();

      if (!updatedSession) {
        throw new Error("Failed to end session");
      }

      void AnalyticsService.trackCall("ended", {
        sessionId,
        callerId: existing.callerId,
        calleeId: existing.calleeId,
        durationSeconds: duration,
        cost,
        perMinuteRate: rate,
      });

      return this.mapFromDb(updatedSession);
    });
  }

  /**
   * Returns the active or initiated session for a user, if any.
   */
  static async getActiveSessionForUser(
    userId: string,
  ): Promise<Session | null> {
    const rows = await db
      .select()
      .from(callSession)
      .where(
        and(
          or(
            eq(callSession.callerId, userId),
            eq(callSession.calleeId, userId),
          ),
          inArray(callSession.state, ["initiated", "active"]),
        ),
      )
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapFromDb(rows[0]);
  }

  /**
   * Sets the room ID (Agora channel name) on a session.
   */
  static async setRoomId(sessionId: string, roomId: string): Promise<void> {
    try {
      await db
        .update(callSession)
        .set({ roomId, channelName: roomId })
        .where(eq(callSession.id, sessionId));
    } catch (error) {
      logger.error({ error, sessionId, roomId }, "Failed to set room ID");
    }
  }

  /**
   * Persists a mid-call call-type switch on the session record.
   * Keeps the persisted perMinuteRate in sync with the live billing engine
   * so history/reports and orphaned-session recovery use the right rate.
   */
  static async updateCallType(
    sessionId: string,
    callType: CallType,
    ratePerMinute: number,
  ): Promise<void> {
    const [updated] = await db
      .update(callSession)
      .set({ callType, perMinuteRate: ratePerMinute })
      .where(and(eq(callSession.id, sessionId), eq(callSession.state, "active")))
      .returning({ id: callSession.id });

    if (!updated) {
      throw new Error("Failed to update session call type");
    }
  }

  /**
   * Switches the call type (voice ↔ video) of an active call.
   * Billing rate changes are handled atomically inside CallBillingService:
   * elapsed time at the old rate is settled first, then subsequent billing
   * ticks run at the new rate.
   */
  static async switchCallType(
    sessionId: string,
    newCallType: CallType,
    userId: string,
  ): Promise<{
    sessionId: string;
    callType: CallType;
    ratePerMinute: number;
    companionRatePerMinute: number;
  }> {
    const session = await this.getSessionById(sessionId);
    if (!session) {
      throw new NotFoundError("Session");
    }

    // Only the caller (paying user) may switch the call type.
    if (session.callerId !== userId) {
      throw new ForbiddenError("Only the caller can switch the call type");
    }

    if (session.state !== "active") {
      throw new BadRequestError(
        `Cannot switch call type while session is '${session.state}'`,
      );
    }

    if (!CallBillingService.isBillingActive(sessionId)) {
      throw new BadRequestError("Call billing is not active for this session");
    }

    const result = await CallBillingService.switchCallType(
      sessionId,
      newCallType,
    );

    logger.info(
      {
        sessionId,
        callerId: session.callerId,
        calleeId: session.calleeId,
        callType: newCallType,
        ratePerMinute: result.ratePerMinute,
      },
      "Session call type switched",
    );

    void AnalyticsService.trackCall("media_toggled", {
      sessionId,
      callerId: session.callerId,
      calleeId: session.calleeId,
      callType: newCallType,
      ratePerMinute: result.ratePerMinute,
    });

    return {
      sessionId,
      callType: result.callType,
      ratePerMinute: result.ratePerMinute,
      companionRatePerMinute: result.companionRatePerMinute,
    };
  }

  /**
   * Finds and times out stale initiated sessions older than the given cutoff.
   */
  static async timeoutStaleSessions(
    cutoffMs: number = 60000,
    activeCutoffMs: number = 300_000, // 5 minutes for orphaned active sessions
  ): Promise<Session[]> {
    const cutoff = new Date(Date.now() - cutoffMs);
    const activeCutoff = new Date(Date.now() - activeCutoffMs);

    // Timeout stale initiated sessions (normal flow: no answer after cutoff)
    const initiatedRows = await db
      .update(callSession)
      .set({ state: "timeout", endTime: new Date() })
      .where(
        and(
          eq(callSession.state, "initiated"),
          lt(callSession.startTime, cutoff),
        ),
      )
      .returning();

    // Timeout orphaned active sessions (e.g. after server restart where billing state was lost)
    // These sessions have no real-time billing running and need to be cleaned up
    // so the user can make/receive new calls.
    const activeRows = await db
      .update(callSession)
      .set({ state: "timeout", endTime: new Date() })
      .where(
        and(
          eq(callSession.state, "active"),
          lt(callSession.startTime, activeCutoff),
        ),
      )
      .returning();

    const allTimedOut = [...initiatedRows, ...activeRows];

    if (activeRows.length > 0) {
      logger.warn(
        { count: activeRows.length, cutoff: activeCutoff },
        "Timed out orphaned active sessions (possible server restart)",
      );
    }

    return allTimedOut.map(this.mapFromDb);
  }

  /**
   * Get session history for a user (as caller or callee).
   * Returns sessions with the other party's name and avatar.
   */
  static async getSessionHistory(
    userId: string,
    limit: number = 20,
    offset: number = 0,
  ) {
    // Fetch sessions where user is caller or callee, ordered by most recent
    const rows = await db
      .select()
      .from(callSession)
      .where(
        and(
          or(
            eq(callSession.callerId, userId),
            eq(callSession.calleeId, userId),
          ),
          inArray(callSession.state, ["ended", "declined", "timeout"]),
        ),
      )
      .orderBy(desc(callSession.startTime))
      .limit(limit)
      .offset(offset);

    // Collect all unique user IDs we need to look up
    const userIds = new Set<string>();
    for (const row of rows) {
      userIds.add(row.callerId);
      userIds.add(row.calleeId);
    }

    // Batch fetch user names/avatars
    const userMap = new Map<string, { name: string; avatar?: string }>();
    if (userIds.size > 0) {
      const users = await db
        .select({ id: user.id, name: user.name, avatar: profile.avatar })
        .from(user)
        .leftJoin(profile, eq(user.id, profile.userId))
        .where(inArray(user.id, Array.from(userIds)));
      for (const u of users) {
        userMap.set(u.id, { name: u.name, avatar: u.avatar ?? undefined });
      }
    }

    // Count total
    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(callSession)
      .where(
        and(
          or(
            eq(callSession.callerId, userId),
            eq(callSession.calleeId, userId),
          ),
          inArray(callSession.state, ["ended", "declined", "timeout"]),
        ),
      );
    const total = Number(countResult[0]?.count ?? 0);

    const sessions = rows.map((row) => {
      const isCallee = row.calleeId === userId;
      const otherUserId = isCallee ? row.callerId : row.calleeId;
      const otherUser = userMap.get(otherUserId);

      return {
        id: row.id,
        callerId: row.callerId,
        calleeId: row.calleeId,
        otherUserName: otherUser?.name || "Unknown",
        otherUserAvatar: otherUser?.avatar,
        state: row.state,
        callType: row.callType || "voice",
        duration: row.duration ?? 0,
        cost: row.cost ?? 0,
        startTime: row.startTime?.toISOString(),
        endTime: row.endTime?.toISOString(),
        role: isCallee ? "callee" : "caller",
      };
    });

    return { sessions, total, limit, offset, hasMore: offset + limit < total };
  }

  /**
   * Maps a Drizzle row to a camelCase Session object.
   */
  private static mapFromDb(row: typeof callSession.$inferSelect): Session {
    return {
      id: row.id,
      callerId: row.callerId,
      calleeId: row.calleeId,
      state: row.state as SessionState,
      callType: (row.callType as CallType) || "voice",
      roomId: row.roomId ?? undefined,
      startTime: row.startTime,
      endTime: row.endTime ?? undefined,
      duration: row.duration ?? undefined,
      cost: row.cost ?? undefined,
    };
  }
}
