import { Router, Request, Response } from "express";
import { eq, and, sql } from "drizzle-orm";
import { db } from "../lib/db.js";
import { pushSubscription } from "../db/schema.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import { validate } from "../middleware/validate.js";
import { NotificationService } from "../services/NotificationService.js";
import { logger } from "../lib/logger.js";
import type { AuthenticatedRequest } from "../types/express.js";
import {
  subscribePushSchema,
  unsubscribePushSchema,
  sendPushSchema,
} from "../validators/push.validators.js";

const router = Router();

router.post(
  "/subscribe",
  authMiddleware,
  validate(subscribePushSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const { platform, token, deviceInfo } = req.body;

      await db
        .insert(pushSubscription)
        .values({
          userId: user.id,
          platform,
          token,
          deviceInfo: deviceInfo ?? null,
        })
        .onConflictDoUpdate({
          target: pushSubscription.token,
          set: {
            userId: user.id,
            platform,
            deviceInfo: deviceInfo ?? null,
            updatedAt: new Date(),
          },
        });

      logger.info(
        { userId: user.id, platform, tokenPrefix: token.substring(0, 10) },
        "Push device subscribed",
      );

      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Failed to subscribe push");
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to subscribe" },
      });
    }
  },
);

router.post(
  "/unsubscribe",
  authMiddleware,
  validate(unsubscribePushSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const { token } = req.body;

      await db
        .delete(pushSubscription)
        .where(
          and(
            eq(pushSubscription.userId, user.id),
            eq(pushSubscription.token, token),
          ),
        );

      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Failed to unsubscribe push");
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to unsubscribe" },
      });
    }
  },
);

router.get(
  "/subscriptions",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;

      const subs = await db
        .select({
          id: pushSubscription.id,
          platform: pushSubscription.platform,
          deviceInfo: pushSubscription.deviceInfo,
          createdAt: pushSubscription.createdAt,
        })
        .from(pushSubscription)
        .where(eq(pushSubscription.userId, user.id));

      res.json({ success: true, data: subs });
    } catch (error) {
      logger.error({ error }, "Failed to list push subscriptions");
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to list subscriptions" },
      });
    }
  },
);

router.post(
  "/send",
  authMiddleware,
  requireAdmin,
  validate(sendPushSchema),
  async (req: Request, res: Response) => {
    try {
      const { userId, role, broadcast, type, title, body, data, imageUrl } =
        req.body;

      if (!NotificationService.isConfigured()) {
        res.status(503).json({
          success: false,
          error: {
            code: "PUSH_NOT_CONFIGURED",
            message:
              "FCM is not configured on the server. Set FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_PROJECT_ID + FIREBASE_PRIVATE_KEY + FIREBASE_CLIENT_EMAIL.",
          },
        });
        return;
      }

      const payload = { type, title, body, data, imageUrl };

      let delivery;
      if (userId) {
        delivery = await NotificationService.sendToUser(userId, payload);
      } else if (role) {
        delivery = await NotificationService.sendToRole(role, payload);
      } else if (broadcast) {
        delivery = await NotificationService.sendToAll(payload);
      } else {
        res.status(400).json({
          success: false,
          error: {
            code: "BAD_REQUEST",
            message: "Specify userId, role, or broadcast=true",
          },
        });
        return;
      }

      res.json({ success: true, data: delivery });
    } catch (error) {
      logger.error({ error }, "Failed to send push notification");
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to send push" },
      });
    }
  },
);

router.get(
  "/status",
  authMiddleware,
  requireAdmin,
  async (_req: Request, res: Response) => {
    const fcmInitialized = NotificationService.isConfigured();

    const [{ count: totalDevices }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(pushSubscription);

    const platformCounts = await db
      .select({
        platform: pushSubscription.platform,
        count: sql<number>`count(*)::int`,
      })
      .from(pushSubscription)
      .groupBy(pushSubscription.platform);

    const userCount = await db
      .select({ count: sql<number>`count(distinct ${pushSubscription.userId})::int` })
      .from(pushSubscription);

    res.json({
      success: true,
      data: {
        fcmInitialized,
        totalDevices,
        uniqueUsers: userCount[0]?.count ?? 0,
        byPlatform: Object.fromEntries(
          platformCounts.map((p) => [p.platform, p.count]),
        ),
      },
    });
  },
);

export default router;
