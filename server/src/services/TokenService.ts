import { randomUUID } from "crypto";
import jwt from "jsonwebtoken";
import { config } from "../config/index.js";
import { CallTokens } from "../types/index.js";

export class TokenService {
  /**
   * Generates a cryptographically secure room ID.
   */
  static generateRoomId(): string {
    return randomUUID();
  }

  /**
   * Generates a short-lived media token for a user in a specific room.
   * Signed with the Video SDK secret — never exposed to the client otherwise.
   */
  static generateMediaToken(userId: string, roomId: string): string {
    const payload = {
      userId,
      roomId,
      exp: Math.floor(Date.now() / 1000) + config.videoSdk.tokenExpiry,
    };

    return jwt.sign(payload, config.videoSdk.secret);
  }

  /**
   * Verifies a media token and returns the decoded payload.
   */
  static verifyMediaToken(token: string): { userId: string; roomId: string } {
    try {
      const decoded = jwt.verify(token, config.videoSdk.secret) as {
        userId: string;
        roomId: string;
      };
      return decoded;
    } catch {
      throw new Error("Invalid or expired media token");
    }
  }

  /**
   * Generates a room ID and two media tokens (one per user) for a call.
   */
  static generateCallTokens(callerId: string, calleeId: string): CallTokens {
    const roomId = this.generateRoomId();
    const callerToken = this.generateMediaToken(callerId, roomId);
    const calleeToken = this.generateMediaToken(calleeId, roomId);

    return { roomId, callerToken, calleeToken };
  }
}
