import { auth } from "../lib/auth.js";
import { logger } from "../lib/logger.js";

/**
 * AuthService wraps better-auth operations used by the server.
 * User registration, login, and session management are handled
 * directly by better-auth routes (/api/auth/*).
 * This service provides helper methods for server-side user validation.
 */
export class AuthService {
  /**
   * Verifies a better-auth session using request headers.
   * Used primarily for WebSocket connection authentication.
   */
  static async verifySession(
    headers: Headers,
  ): Promise<{ userId: string; email: string } | null> {
    try {
      const session = await auth.api.getSession({ headers });

      if (!session || !session.user) {
        return null;
      }

      return {
        userId: session.user.id,
        email: session.user.email,
      };
    } catch (error) {
      logger.warn({ error }, "Session verification failed");
      return null;
    }
  }
}
