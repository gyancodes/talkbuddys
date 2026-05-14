import { Request, Response, NextFunction } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import { AuthService } from "../services/AuthService.js";
import { log } from "../lib/logger.js";

/**
 * Express middleware that verifies the better-auth session.
 *
 * Security features:
 *  - Session validation via better-auth
 *  - Request fingerprinting for session hijack detection
 *  - Client IP extraction for audit trails
 *  - User-Agent presence check (bots/scrapers often omit it)
 *  - Attaches enriched `req.user`, `req.authSession`, and `req.security`
 */
export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    // ── Security header validation ────────────────────────
    const missingHeaders = AuthService.validateSecurityHeaders(
      req.headers as Record<string, unknown>,
    );
    if (missingHeaders.length > 0) {
      log.auth.debug(
        { missing: missingHeaders, path: req.path },
        "Request missing recommended security headers",
      );
    }

    // ── Session verification ──────────────────────────────
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session || !session.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
      return;
    }

    // ── Check user status ─────────────────────────────────
    const userStatus = (session.user as any).status;
    if (userStatus === "suspended" || userStatus === "banned") {
      log.auth.warn(
        { userId: session.user.id, status: userStatus },
        "Blocked request from suspended/banned user",
      );
      res.status(403).json({
        success: false,
        error: {
          code: "ACCOUNT_DISABLED",
          message: "Your account has been disabled. Contact support.",
        },
      });
      return;
    }

    // ── Request fingerprint & IP ──────────────────────────
    const fingerprint = AuthService.generateRequestFingerprint(
      req.headers as Record<string, unknown>,
    );
    const clientIp = AuthService.extractClientIp(
      req.headers as Record<string, unknown>,
      req.ip,
    );

    // ── Attach enriched request context ───────────────────
    (req as any).user = {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role: (session.user as any).role || "user",
    };

    (req as any).authSession = {
      id: session.session.id,
      userId: session.session.userId,
      expiresAt: session.session.expiresAt,
    };

    // Security metadata — available for downstream handlers
    (req as any).security = {
      fingerprint,
      clientIp,
      userAgent: req.headers["user-agent"] || "unknown",
    };

    next();
  } catch (error) {
    log.auth.warn({ err: error as Error, path: req.path }, "Auth middleware rejected request");
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Invalid or expired session",
      },
    });
  }
};
