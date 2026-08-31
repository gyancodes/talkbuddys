import { Request, Response, NextFunction } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import { AuthService } from "../services/AuthService.js";
import { log } from "../lib/logger.js";
import { db } from "../lib/db.js";
import { auditLog } from "../db/schema.js";
import { AnalyticsService } from "../services/AnalyticsService.js";

/**
 * Express middleware that verifies the user has admin role.
 *
 * Security features:
 *  - Session validation + role check
 *  - Suspended/banned user blocking
 *  - Request fingerprinting
 *  - IP-based audit trail
 *  - Admin session logging
 */
export const requireAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session || !session.user) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Authentication required" },
      });
      return;
    }

    // ── User status gate ──────────────────────────────────
    const userStatus = (session.user as any).status;
    if (userStatus === "suspended" || userStatus === "banned") {
      log.auth.warn(
        { userId: session.user.id, status: userStatus },
        "Admin access attempt from disabled account",
      );
      res.status(403).json({
        success: false,
        error: {
          code: "ACCOUNT_DISABLED",
          message: "Your account has been disabled.",
        },
      });
      return;
    }

    // ── Role check ────────────────────────────────────────
    const role = (session.user as any).role;
    if (role !== "admin") {
      // Log unauthorized admin access attempts
      const clientIp = AuthService.extractClientIp(
        req.headers as Record<string, unknown>,
        req.ip,
      );
      log.auth.warn(
        {
          userId: session.user.id,
          role,
          path: req.path,
          method: req.method,
          ip: clientIp,
        },
        "Non-admin attempted admin endpoint",
      );
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Admin privileges required" },
      });
      return;
    }

    // ── Fingerprint & IP ──────────────────────────────────
    const fingerprint = AuthService.generateRequestFingerprint(
      req.headers as Record<string, unknown>,
    );
    const clientIp = AuthService.extractClientIp(
      req.headers as Record<string, unknown>,
      req.ip,
    );

    // ── Attach context ────────────────────────────────────
    (req as any).user = {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role,
    };

    (req as any).authSession = {
      id: session.session.id,
      userId: session.session.userId,
      expiresAt: session.session.expiresAt,
    };

    (req as any).security = {
      fingerprint,
      clientIp,
      userAgent: req.headers["user-agent"] || "unknown",
    };

    next();
  } catch (error) {
    log.auth.warn({ err: error as Error, path: req.path }, "Admin middleware rejected request");
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Invalid or expired session" },
    });
  }
};

/**
 * Middleware factory that automatically logs admin actions to the audit_log table.
 * Use after requireAdmin middleware.
 *
 * @param action - Action type string (e.g., "user_ban", "verify_approve")
 * @param targetType - Entity type (e.g., "user", "companion", "transaction")
 */
export const auditAction = (action: string, targetType: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Capture the original json method to intercept response
    const originalJson = res.json.bind(res);

    res.json = function (body: any) {
      // Only log successful actions (2xx status codes)
      if (res.statusCode >= 200 && res.statusCode < 400) {
        const adminUser = (req as any).user;
        const security = (req as any).security;
        if (adminUser) {
          const idParam = Array.isArray((req as any).params?.id)
            ? (req as any).params.id[0]
            : (req as any).params?.id;
          const userIdParam = Array.isArray((req as any).params?.userId)
            ? (req as any).params.userId[0]
            : (req as any).params?.userId;
          const targetIdValue: string | null = idParam || userIdParam || null;

          db.insert(auditLog)
            .values({
              adminId: adminUser.id,
              action,
              targetType,
              targetId: targetIdValue,
              details: {
                method: req.method,
                path: req.path,
                body: req.body,
                params: req.params,
                fingerprint: security?.fingerprint,
              },
              ipAddress: security?.clientIp || req.ip || "",
            })
            .then(() => {
              log.auth.debug(
                { adminId: adminUser.id, action, targetType },
                "Audit log created",
              );
              void AnalyticsService.trackAdmin(action, {
                adminId: adminUser.id,
                targetType,
                targetId: targetIdValue,
              });
            })
            .catch((err) => {
              log.auth.error({ err, action, targetType }, "Failed to create audit log");
            });
        }
      }

      return originalJson(body);
    };

    next();
  };
};
