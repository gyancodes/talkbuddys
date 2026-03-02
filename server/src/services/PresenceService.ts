import { WebSocket } from "ws";
import { UserService } from "./UserService.js";
import { logger } from "../lib/logger.js";
import { PresenceState, WebSocketMessage } from "../types/index.js";

/**
 * PresenceService
 *
 * Manages:
 * - A lightweight WebSocket map for server-initiated billing events
 * - User presence in PostgreSQL (persistent)
 *
 * Call signaling (invite, accept, decline, end) and real-time presence
 * are now handled by the Agora RTM SDK on the client side.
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
    this.setUserPresence(userId, "online");
  }

  /**
   * Removes a WebSocket client and sets user offline.
   */
  static removeClient(userId: string): void {
    this.clients.delete(userId);
    this.setUserPresence(userId, "offline");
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
