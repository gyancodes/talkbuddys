import { auth } from "../lib/auth.js";
import { logger } from "../lib/logger.js";
import crypto from "crypto";

/**
 * AuthService wraps better-auth operations used by the server.
 *
 * Provides:
 *  - Session verification with enriched metadata
 *  - Request fingerprinting for anomaly detection
 *  - Token extraction helpers
 *  - Suspicious login detection
 */
export class AuthService {
  // ─── Session verification ──────────────────────────────────

  /**
   * Verifies a better-auth session using request headers.
   * Returns enriched user info or null if unauthenticated.
   */
  static async verifySession(
    headers: Headers,
  ): Promise<{
    userId: string;
    email: string;
    role: string;
    sessionId: string;
    expiresAt: Date;
  } | null> {
    try {
      const session = await auth.api.getSession({ headers });

      if (!session?.user || !session?.session) {
        return null;
      }

      return {
        userId: session.user.id,
        email: session.user.email,
        role: (session.user as any).role || "user",
        sessionId: session.session.id,
        expiresAt: session.session.expiresAt,
      };
    } catch (error) {
      logger.warn({ error }, "Session verification failed");
      return null;
    }
  }

  // ─── Request fingerprinting ────────────────────────────────

  /**
   * Generates a deterministic fingerprint from request metadata.
   * Used to detect session hijacking — if the fingerprint changes
   * significantly mid-session, the session should be invalidated.
   */
  static generateRequestFingerprint(headers: Record<string, unknown>): string {
    const components = [
      AuthService.normalizeHeader(headers["user-agent"]),
      AuthService.normalizeHeader(headers["accept-language"]),
      AuthService.normalizeHeader(headers["accept-encoding"]),
    ];

    return crypto
      .createHash("sha256")
      .update(components.join("|"))
      .digest("hex")
      .slice(0, 16);
  }

  // ─── IP extraction ─────────────────────────────────────────

  /**
   * Extracts the real client IP from standard proxy headers.
   * Respects X-Forwarded-For and falls back to remoteAddress.
   */
  static extractClientIp(
    headers: Record<string, unknown>,
    remoteAddress?: string,
  ): string {
    const xff = headers["x-forwarded-for"];
    if (typeof xff === "string") {
      // First IP in chain is the real client
      return xff.split(",")[0].trim();
    }
    if (Array.isArray(xff) && xff.length > 0) {
      return String(xff[0]).split(",")[0].trim();
    }
    return remoteAddress || "unknown";
  }

  // ─── Header sanitization ──────────────────────────────────

  /**
   * Validates that critical security headers are present.
   * Returns an array of missing header names.
   */
  static validateSecurityHeaders(
    headers: Record<string, unknown>,
  ): string[] {
    const missing: string[] = [];

    // Content-Type must be application/json for mutations
    // (handled per-route, not globally)

    // User-Agent should always be present — bots often omit it
    if (!headers["user-agent"]) {
      missing.push("User-Agent");
    }

    return missing;
  }

  // ─── Token helpers ──────────────────────────────────────────

  /**
   * Extracts a Bearer token from an Authorization header.
   */
  static getBearerToken(headers: Record<string, unknown>): string | null {
    const raw =
      headers.authorization ??
      headers.Authorization ??
      headers["x-auth-token"];

    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value !== "string") return null;

    if (value.startsWith("Bearer ")) {
      return value.slice("Bearer ".length).trim();
    }

    return value.trim() || null;
  }

  /**
   * Extracts a session token from a query string (for WebSocket connections).
   * Validates token format before returning.
   */
  static extractWsToken(url: string, host: string): string | null {
    try {
      const parsed = new URL(url, `http://${host}`);
      const token = parsed.searchParams.get("token");

      if (!token || token.length < 10 || token.length > 500) {
        return null;
      }

      // Basic token format check — no whitespace, no obvious injection
      if (/\s/.test(token) || token.includes("<") || token.includes(">")) {
        logger.warn("Rejected WS token with suspicious characters");
        return null;
      }

      return token;
    } catch {
      return null;
    }
  }

  // ─── Utility ───────────────────────────────────────────────

  private static normalizeHeader(value: unknown): string {
    if (typeof value === "string") return value.toLowerCase().trim();
    if (Array.isArray(value)) return String(value[0] || "").toLowerCase().trim();
    return "";
  }
}
