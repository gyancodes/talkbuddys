import { randomUUID } from "crypto";
import { eq, and, or, inArray, lt, sql } from "drizzle-orm";
import { db } from "../lib/db.js";
import { callSession, profile } from "../db/schema.js";
import { logger } from "../lib/logger.js";
import { Session, SessionState, CallType } from "../types/index.js";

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

    return this.mapFromDb(row);
  }

  /**
   * Retrieves a session by ID.
   */
  static async getSessionById(sessionId: string): Promise<Session | null> {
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
   */
  static async acceptSession(sessionId: string): Promise<Session> {
    const rows = await db
      .update(callSession)
      .set({ state: "active" })
      .where(
        and(eq(callSession.id, sessionId), eq(callSession.state, "initiated")),
      )
      .returning();

    if (rows.length === 0) {
      logger.warn({ sessionId }, "Session accept failed — invalid state");
      throw new Error(
        "Session cannot be accepted (already active, declined, or ended)",
      );
    }

    return this.mapFromDb(rows[0]);
  }

  /**
   * Atomically declines a session — only transitions from 'initiated' state.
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

    return this.mapFromDb(rows[0]);
  }

  /**
   * Ends a session — only transitions from 'initiated' or 'active'.
   * Calculates call duration and cost, updates user balances.
   */
  static async endSession(sessionId: string): Promise<Session> {
    const endTime = new Date();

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

      // 2. Calculate duration
      const duration = existing.startTime
        ? Math.floor((endTime.getTime() - existing.startTime.getTime()) / 1000)
        : 0;

      // 3. Fetch Callee Profile for Pricing
      const [calleeProfile] = await tx
        .select()
        .from(profile) // Need to import 'profile'
        .where(eq(profile.userId, existing.calleeId))
        .limit(1);

      // Calculate cost
      let cost = 0;
      if (calleeProfile) {
        const minutes = Math.ceil(duration / 60);
        const rate =
          existing.callType === "video"
            ? calleeProfile.priceVideo || 0
            : calleeProfile.priceVoice || 0;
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
          perMinuteRate: existing.callType === "video"
            ? calleeProfile?.priceVideo || 0
            : calleeProfile?.priceVoice || 0,
          totalAmount: cost,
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

      // 5. Update Balances (if cost > 0)
      if (cost > 0) {
        // Increment Callee Earnings
        await tx
          .update(profile)
          .set({
            earningsTotal: sql`COALESCE(${profile.earningsTotal}, 0) + ${cost}`,
            earningsPending: sql`COALESCE(${profile.earningsPending}, 0) + ${cost}`,
          })
          .where(eq(profile.userId, existing.calleeId));

        // Decrement Caller Balance
        await tx
          .update(profile)
          .set({ balance: sql`${profile.balance} - ${cost}` })
          .where(eq(profile.userId, existing.callerId));
      }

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
   * Finds and times out stale initiated sessions older than the given cutoff.
   */
  static async timeoutStaleSessions(
    cutoffMs: number = 60000,
  ): Promise<Session[]> {
    const cutoff = new Date(Date.now() - cutoffMs);

    const rows = await db
      .update(callSession)
      .set({ state: "timeout", endTime: new Date() })
      .where(
        and(
          eq(callSession.state, "initiated"),
          lt(callSession.startTime, cutoff),
        ),
      )
      .returning();

    return rows.map(this.mapFromDb);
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
    };
  }
}
