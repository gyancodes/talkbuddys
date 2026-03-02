import agoraToken from "agora-token";
const { RtcTokenBuilder, RtcRole, RtmTokenBuilder } = agoraToken;
import { randomUUID } from "crypto";
import { config } from "../config/index.js";
import { logger } from "../lib/logger.js";

/**
 * Agora Token Service
 *
 * Generates RTC tokens for Agora Video SDK following the official documentation:
 * https://docs.agora.io/en/video-calling/get-started/get-started-sdk?platform=web
 *
 * Token generation is done server-side for security. The App Certificate
 * must never be exposed to the client.
 */
export class AgoraTokenService {
  /**
   * Generates a unique channel name for a call session.
   * Channel names in Agora must be unique per call.
   */
  static generateChannelName(): string {
    return `tb_${randomUUID().replace(/-/g, "")}`;
  }

  /**
   * Generates a numeric UID for Agora from a string user ID.
   * Agora requires numeric UIDs (0 = auto-assign, or specific uint32).
   * We hash the string ID to a consistent numeric UID.
   */
  static generateUid(userId: string): number {
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
      const char = userId.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    // Ensure positive and within uint32 range (1 to 2^31-1)
    return Math.abs(hash % 2147483647) + 1;
  }

  /**
   * Generates an RTC token for a user to join a specific Agora channel.
   *
   * Following Agora docs: RtcTokenBuilder.buildTokenWithUid()
   * - appId: Agora App ID
   * - appCertificate: Agora App Certificate (server-side only)
   * - channelName: The channel to join
   * - uid: Numeric user ID
   * - role: RtcRole.PUBLISHER (both users publish audio/video)
   * - tokenExpiry: Token privilege expiry in seconds
   */
  static generateRtcToken(
    channelName: string,
    uid: number,
    role: number = RtcRole.PUBLISHER,
  ): string {
    const { appId, appCertificate, tokenExpiry } = config.agora;

    if (!appId || !appCertificate) {
      logger.error("Agora App ID or App Certificate not configured");
      throw new Error("Agora credentials not configured");
    }

    const currentTimestamp = Math.floor(Date.now() / 1000);
    const privilegeExpiredTs = currentTimestamp + tokenExpiry;

    const token = RtcTokenBuilder.buildTokenWithUid(
      appId,
      appCertificate,
      channelName,
      uid,
      role,
      tokenExpiry,
      privilegeExpiredTs,
    );

    logger.debug(
      { channelName, uid, expiresIn: tokenExpiry },
      "Agora RTC token generated",
    );

    return token;
  }

  /**
   * Generates tokens for both caller and callee for a call session.
   * Returns channel name, both UIDs, and both tokens.
   */
  static generateCallTokens(
    callerId: string,
    calleeId: string,
  ): {
    channelName: string;
    callerUid: number;
    calleeUid: number;
    callerToken: string;
    calleeToken: string;
    appId: string;
  } {
    const channelName = this.generateChannelName();
    const callerUid = this.generateUid(callerId);
    const calleeUid = this.generateUid(calleeId);

    const callerToken = this.generateRtcToken(channelName, callerUid);
    const calleeToken = this.generateRtcToken(channelName, calleeUid);

    logger.info(
      { channelName, callerUid, calleeUid },
      "Agora call tokens generated",
    );

    return {
      channelName,
      callerUid,
      calleeUid,
      callerToken,
      calleeToken,
      appId: config.agora.appId,
    };
  }

  /**
   * Refreshes a token for an existing channel (used when token-privilege-will-expire fires).
   * Generates a new token with the same channel and UID but fresh expiry.
   */
  static refreshToken(channelName: string, uid: number): string {
    return this.generateRtcToken(channelName, uid);
  }

  /**
   * Generates an RTM token for a user to login to Agora Signaling SDK v2.
   * Uses the same appId/appCertificate as RTC.
   */
  static generateRtmToken(userId: string): string {
    const { appId, appCertificate, tokenExpiry } = config.agora;

    if (!appId || !appCertificate) {
      logger.error("Agora App ID or App Certificate not configured");
      throw new Error("Agora credentials not configured");
    }

    const token = RtmTokenBuilder.buildToken(
      appId,
      appCertificate,
      userId,
      tokenExpiry,
    );

    logger.debug(
      { userId, expiresIn: tokenExpiry },
      "Agora RTM token generated",
    );

    return token;
  }
}
