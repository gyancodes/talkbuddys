import { Request, Response, NextFunction } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import { logger } from "../lib/logger.js";
import { db } from "../lib/db.js";
import { auditLog } from "../db/schema.js";

/**
 * Express middleware that verifies the user has admin role.
 * Attaches `req.user` with role info on success.
 * Returns 403 if user is not an admin.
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
        error: { code: "UNAUTHORIZED", message: "Missing or invalid session" },
      });
      return;
    }

    if ((session.user as any).role !== "admin") {
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Admin privileges required" },
      });
      return;
    }

    (req as any).user = {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      image: session.user.image,
      role: (session.user as any).role,
    };

    (req as any).authSession = {
      id: session.session.id,
      userId: session.session.userId,
      expiresAt: session.session.expiresAt,
    };

    next();
  } catch (error) {
    logger.warn({ error, path: req.path }, "Admin middleware rejected request");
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
        if (adminUser) {
          const idParam = Array.isArray((req as any).params?.id)
            ? (req as any).params.id[0]
            : (req as any).params?.id;
          const userIdParam = Array.isArray((req as any).params?.userId)
            ? (req as any).params.userId[0]
            : (req as any).params?.userId;
          const targetIdValue: string | null = idParam || userIdParam || null;
          const xff = req.headers["x-forwarded-for"];
          const ipHeader =
            (Array.isArray(xff) ? xff[0] : xff) || undefined;
          const ipValue = ipHeader ?? req.ip ?? "";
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
              },
              ipAddress: ipValue,
            })
            .then(() => {
              logger.debug(
                { adminId: adminUser.id, action, targetType },
                "Audit log created",
              );
            })
            .catch((err) => {
              logger.error({ err, action, targetType }, "Failed to create audit log");
            });
        }
      }

      return originalJson(body);
    };

    next();
  };
};
