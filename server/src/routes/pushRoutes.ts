import { Router, Request, Response } from "express";
import { eq, and } from "drizzle-orm";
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
      const { platform, token, webPushKeys, deviceInfo } = req.body;

      await db
        .insert(pushSubscription)
        .values({
          userId: user.id,
          platform,
          token,
          webPushKeys: webPushKeys ?? null,
          deviceInfo: deviceInfo ?? null,
        })
        .onConflictDoUpdate({
          target: pushSubscription.token,
          set: {
            userId: user.id,
            platform,
            webPushKeys: webPushKeys ?? null,
            deviceInfo: deviceInfo ?? null,
            updatedAt: new Date(),
          },
        });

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

      const payload = { type, title, body, data, imageUrl };

      if (userId) {
        await NotificationService.sendToUser(userId, payload);
      } else if (role) {
        await NotificationService.sendToRole(role, payload);
      } else if (broadcast) {
        await NotificationService.sendToAll(payload);
      }

      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Failed to send push notification");
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to send push" },
      });
    }
  },
);

export default router;
