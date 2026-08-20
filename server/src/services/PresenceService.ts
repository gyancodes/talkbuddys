import { WebSocket } from "ws";
import { UserService } from "./UserService.js";
import { logger } from "../lib/logger.js";
import { PresenceState, WebSocketMessage } from "../types/index.js";

/**
 * PresenceService
 *
 * Manages:
 * - A lightweight WebSocket map for server-initiated events
 * - User presence in PostgreSQL (persistent)
 * - Real-time presence broadcasts to all connected WS clients
 *
 * Call signaling (invite, accept, decline, end) uses Agora RTM.
 * Presence updates are broadcast via WS for instant delivery.
 */
export class PresenceService {
  private static clients = new Map<string, WebSocket>();

  /**
   * Registers a WebSocket client for a user (billing events only).
   * Closes any existing connection for the same user (single-session enforcement).
   */
  static addClient(userId: string, ws: WebSocket): void {
    const existing = this.clients.get(userId);
    if (existing && existing.readyState === WebSocket.OPEN) {
      logger.info({ userId }, "Replacing existing billing WS connection");
      existing.close(4000, "Replaced by new connection");
    }

    this.clients.set(userId, ws);
  }

  /**
   * Removes a WebSocket client and sets user offline.
   */
  static removeClient(userId: string): void {
    this.clients.delete(userId);
  }

  /**
   * Sets user presence in PostgreSQL (persistent).
   */
  static async setUserPresence(
    userId: string,
    state: PresenceState,
  ): Promise<void> {
    try {
      await UserService.updateUserPresence(userId, state);
    } catch (error) {
      logger.error({ error, userId, state }, "Failed to set user presence");
    }
  }

  /**
   * Gets user presence from the in-memory WebSocket map.
   * Returns 'online' if the user has an active billing WS connection.
   */
  static getUserPresence(userId: string): PresenceState {
    const client = this.clients.get(userId);
    if (client && client.readyState === WebSocket.OPEN) {
      return "online";
    }
    return "offline";
  }

  /**
   * Sends a WebSocket message to a specific user (billing events only).
   */
  static async notifyUser(
    userId: string,
    message: WebSocketMessage,
  ): Promise<void> {
    const client = this.clients.get(userId);
    if (client && client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(message));
    }
  }

  // ─── Billing-only notifications ─────────────────────────────

  /**
   * Notifies a user about low wallet balance during a call.
   */
  static async notifyBillingWarning(
    userId: string,
    sessionId: string,
    remainingBalance: number,
    estimatedMinutesLeft: number,
  ): Promise<void> {
    await this.notifyUser(userId, {
      type: "callBillingWarning" as any,
      payload: {
        sessionId,
        remainingBalance,
        estimatedMinutesLeft,
        timestamp: Date.now(),
      } as any,
    });
  }

  /**
   * Notifies both users that the call ended due to insufficient balance.
   */
  static async notifyBillingEnd(
    sessionId: string,
    callerId: string,
    calleeId: string,
  ): Promise<void> {
    const message: WebSocketMessage = {
      type: "callBillingEnd" as any,
      payload: {
        sessionId,
        reason: "insufficient_balance",
        timestamp: Date.now(),
      } as any,
    };

    await Promise.all([
      this.notifyUser(callerId, message),
      this.notifyUser(calleeId, message),
    ]);
  }

  /**
   * Notifies both users that the call type changed mid-call (voice ↔ video)
   * along with the new per-minute billing rate.
   */
  static async notifyCallTypeChanged(
    sessionId: string,
    callerId: string,
    calleeId: string,
    callType: "voice" | "video",
    ratePerMinute: number,
    companionRatePerMinute: number,
  ): Promise<void> {
    const message: WebSocketMessage = {
      type: "callTypeChanged" as any,
      payload: {
        sessionId,
        callType,
        ratePerMinute,
        companionRatePerMinute,
        timestamp: Date.now(),
      } as any,
    };

    await Promise.all([
      this.notifyUser(callerId, message),
      this.notifyUser(calleeId, message),
    ]);
  }

  /**
   * Notifies both users that the call ended (manual hangup or normal teardown).
   */
  static async notifyCallEnded(
    sessionId: string,
    callerId: string,
    calleeId: string,
    reason: string = "ended_by_user",
  ): Promise<void> {
    const message: WebSocketMessage = {
      type: "callEnded" as any,
      payload: {
        sessionId,
        reason,
        timestamp: Date.now(),
      } as any,
    };

    await Promise.all([
      this.notifyUser(callerId, message),
      this.notifyUser(calleeId, message),
    ]);
  }

  /**
   * Notifies a user about real-time balance deduction during a call.
   */
  static async notifyBalanceUpdate(
    userId: string,
    sessionId: string,
    newBalance: number,
    deducted: number,
  ): Promise<void> {
    await this.notifyUser(userId, {
      type: "walletBalanceUpdate" as any,
      payload: {
        sessionId,
        newBalance,
        deducted,
        timestamp: Date.now(),
      } as any,
    });
  }

  // ─── Presence broadcast (real-time via WS) ──────────────────

  /**
   * Broadcasts a presence update to ALL connected WebSocket clients.
   * This ensures instant online/offline status updates on every user's
   * dashboard without relying on Agora RTM (which has latency issues).
   */
  static broadcastPresenceUpdate(
    userId: string,
    state: "online" | "offline" | "busy",
  ): void {
    const message = JSON.stringify({
      type: "presenceUpdate",
      payload: {
        userId,
        state,
        timestamp: Date.now(),
      },
    });

    let sentCount = 0;
    for (const [clientId, ws] of this.clients.entries()) {
      // Don't send to the user themselves
      if (clientId === userId) continue;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
        sentCount++;
      }
    }

    logger.info(
      { userId, state, sentCount },
      "Broadcasted presence update to connected clients",
    );
  }

  // ─── Utility methods ────────────────────────────────────────

  /**
   * Returns the list of user IDs with active WebSocket connections.
   */
  static getOnlineUsers(): string[] {
    return Array.from(this.clients.keys());
  }

  /**
   * Returns the count of connected WebSocket clients.
   */
  static getConnectedClientCount(): number {
    return this.clients.size;
  }
}
