import { WebSocket } from "ws";
import { redisClient } from "../lib/redis.js";
import { UserService } from "./UserService.js";
import { logger } from "../lib/logger.js";
import { PresenceState, WebSocketMessage, CallType } from "../types/index.js";
import { AgoraTokenService } from "./AgoraTokenService.js";

export class PresenceService {
  private static clients = new Map<string, WebSocket>();

  /**
   * Registers a WebSocket client for a user.
   * Closes any existing connection for the same user (single-session enforcement).
   */
  static addClient(userId: string, ws: WebSocket): void {
    const existing = this.clients.get(userId);
    if (existing && existing.readyState === WebSocket.OPEN) {
      logger.info({ userId }, "Replacing existing WebSocket connection");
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
   * Sets user presence in both PostgreSQL (persistent) and Redis (real-time).
   * Online/busy states have a 5-minute TTL in Redis, refreshed by heartbeats.
   */
  static async setUserPresence(
    userId: string,
    state: PresenceState,
  ): Promise<void> {
    try {
      await UserService.updateUserPresence(userId, state);

      if (state === "offline") {
        await redisClient.del(`presence:${userId}`);
      } else {
        await redisClient.set(`presence:${userId}`, state, { EX: 300 });
      }
    } catch (error) {
      logger.error({ error, userId, state }, "Failed to set user presence");
    }
  }

  /**
   * Gets user presence from Redis, falling back to 'offline'.
   */
  static async getUserPresence(userId: string): Promise<PresenceState> {
    try {
      const presence = await redisClient.get(`presence:${userId}`);
      return (presence as PresenceState) || "offline";
    } catch (error) {
      logger.error({ error, userId }, "Failed to get user presence");
      return "offline";
    }
  }

  /**
   * Sends a WebSocket message to a specific user.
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

  /**
   * Notifies the callee of an incoming call.
   * Includes caller details for the incoming call modal.
   */
  static async notifyIncomingCall(
    sessionId: string,
    callerId: string,
    calleeId: string,
    callType: CallType = "voice",
    callerName?: string,
    callerAvatar?: string,
  ): Promise<void> {
    await this.notifyUser(calleeId, {
      type: "call",
      payload: {
        sessionId,
        callerId,
        callerName,
        callerAvatar,
        callType,
        timestamp: Date.now(),
      },
    });
  }

  /**
   * Notifies BOTH users that the call was accepted, including
   * Agora channel details and tokens for joining.
   */
  static async notifyCallAccepted(
    sessionId: string,
    callerId: string,
    calleeId: string,
    channelName: string,
    callerToken: string,
    calleeToken: string,
    callerUid: number,
    calleeUid: number,
    appId: string,
    callType: CallType = "voice",
  ): Promise<void> {
    await Promise.all([
      this.notifyUser(callerId, {
        type: "callAccepted",
        payload: {
          sessionId,
          channelName,
          token: callerToken,
          uid: callerUid,
          appId,
          callType,
          roomId: channelName, // backward compat
          timestamp: Date.now(),
        },
      }),
      this.notifyUser(calleeId, {
        type: "callAccepted",
        payload: {
          sessionId,
          channelName,
          token: calleeToken,
          uid: calleeUid,
          appId,
          callType,
          roomId: channelName, // backward compat
          timestamp: Date.now(),
        },
      }),
    ]);

    await this.setUserPresence(callerId, "busy");
    await this.setUserPresence(calleeId, "busy");
  }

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
   * Notifies both users the call has ended and sets them back online.
   */
  static async notifyCallEnded(
    sessionId: string,
    callerId: string,
    calleeId: string,
  ): Promise<void> {
    const message: WebSocketMessage = {
      type: "callEnded",
      payload: {
        sessionId,
        timestamp: Date.now(),
      },
    };

    await Promise.all([
      this.notifyUser(callerId, message),
      this.notifyUser(calleeId, message),
    ]);

    await this.setUserPresence(callerId, "online");
    await this.setUserPresence(calleeId, "online");
  }

  /**
   * Notifies the caller that the callee declined.
   */
  static async notifyCallDeclined(
    sessionId: string,
    callerId: string,
  ): Promise<void> {
    await this.notifyUser(callerId, {
      type: "callDeclined",
      payload: {
        sessionId,
        timestamp: Date.now(),
      },
    });
  }

  /**
   * Broadcasts a presence update to all connected users except the originator.
   */
  static async broadcastPresenceUpdate(
    userId: string,
    state: PresenceState,
  ): Promise<void> {
    const message: WebSocketMessage = {
      type: "presence",
      payload: {
        userId,
        state,
        timestamp: Date.now(),
      },
    };

    for (const [id, client] of this.clients.entries()) {
      if (id !== userId && client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(message));
      }
    }
  }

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

  /**
   * Refreshes the TTL for a user's presence in Redis.
   * Called on every heartbeat to prevent presence expiry.
   */
  static async refreshPresenceTTL(userId: string): Promise<void> {
    try {
      const state = await redisClient.get(`presence:${userId}`);
      if (state) {
        await redisClient.expire(`presence:${userId}`, 300);
      }
    } catch (error) {
      logger.error({ error, userId }, "Failed to refresh presence TTL");
    }
  }
}
