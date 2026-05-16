import { Router, Request, Response } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { UserService } from "../services/UserService.js";
import { PresenceService } from "../services/PresenceService.js";
import { AgoraTokenService } from "../services/AgoraTokenService.js";
import { logger } from "../lib/logger.js";
import { AuthenticatedRequest } from "../types/express.js";
import { config } from "../config/index.js";
import { validate, validateRequest } from "../middleware/validate.js";
import {
  updateProfileSchema,
  updateStatusSchema,
  userIdParamSchema,
} from "../validators/user.validators.js";

const router = Router();

// ─── GET CURRENT USER ──────────────────────────────────────────
router.get("/me", authMiddleware, async (req: Request, res: Response) => {
  try {
    const { user } = req as unknown as AuthenticatedRequest;
    const userId = user.id;
    const userProfile = await UserService.getUserById(userId);

    if (!userProfile) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "User not found" },
      });
      return;
    }

    res.json({
      success: true,
      data: userProfile,
    });
  } catch (error) {
    logger.error({ error }, "Get current user error");
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to get user",
      },
    });
  }
});

// ─── UPDATE USER PROFILE ───────────────────────────────────────
router.put(
  "/me/profile",
  authMiddleware,
  validate(updateProfileSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const updatedProfile = await UserService.updateProfile(user.id, req.body);

      res.json({
        success: true,
        data: updatedProfile,
      });
    } catch (error: any) {
      const errorMessage = error.message === "Email already in use"
        ? "Email already in use"
        : "Failed to update profile";
      const statusCode = error.message === "Email already in use" ? 400 : 500;

      res.status(statusCode).json({
        success: false,
        error: {
          code: statusCode === 400 ? "EMAIL_TAKEN" : "INTERNAL_ERROR",
          message: errorMessage,
        },
      });
    }
  },
);

// ─── UPDATE USER STATUS ────────────────────────────────────────
router.put(
  "/me/status",
  authMiddleware,
  validate(updateStatusSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const { isOnline } = req.body;

      await UserService.updateUserStatus(user.id, isOnline);
      await PresenceService.setUserPresence(
        user.id,
        isOnline ? "online" : "offline",
      );

      // Broadcast presence change to all connected WS clients instantly
      PresenceService.broadcastPresenceUpdate(
        user.id,
        isOnline ? "online" : "offline",
      );

      res.json({ success: true, isOnline });
    } catch (error) {
      logger.error({ error }, "Update status error");
      res
        .status(500)
        .json({ success: false, error: "Failed to update status" });
    }
  },
);

// ─── GET ONLINE USERS ──────────────────────────────────────────
router.get("/", authMiddleware, async (req: Request, res: Response) => {
  try {
    const { user } = req as unknown as AuthenticatedRequest;
    const users = await UserService.getOnlineUsers();

    // Filter out the current user
    const filteredUsers = users.filter((u) => u.id !== user.id);

    res.json({
      success: true,
      data: filteredUsers,
    });
  } catch (error) {
    logger.error({ error }, "Get online users error");
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to get users",
      },
    });
  }
});

// ─── GET RTM TOKEN ────────────────────────────────────────────
// IMPORTANT: This must be defined BEFORE /:userId to prevent
// Express from matching "me" as a userId parameter.
router.get(
  "/me/rtm-token",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const token = AgoraTokenService.generateRtmToken(user.id);

      res.json({
        success: true,
        data: {
          token,
          appId: config.agora.appId,
        },
      });
    } catch (error) {
      logger.error({ error }, "Generate RTM token error");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to generate RTM token",
        },
      });
    }
  },
);

// ─── GET USER BY ID ────────────────────────────────────────────
router.get(
  "/:userId",
  authMiddleware,
  validateRequest({ params: userIdParamSchema }),
  async (req: Request, res: Response) => {
    try {
      const userId = req.params.userId as string;
    const userProfile = await UserService.getUserById(userId);

    if (!userProfile) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "User not found" },
      });
      return;
    }

    res.json({
      success: true,
      data: userProfile,
    });
  } catch (error) {
    logger.error({ error }, "Get user error");
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to get user",
      },
    });
  }
  },
);

// ─── GET USER PRESENCE ─────────────────────────────────────────
router.get(
  "/:userId/presence",
  authMiddleware,
  validateRequest({ params: userIdParamSchema }),
  async (req: Request, res: Response) => {
    try {
      const userId = req.params.userId as string;
      const presence = PresenceService.getUserPresence(userId);

      res.json({
        success: true,
        data: {
          userId,
          state: presence,
        },
      });
    } catch (error) {
      logger.error({ error }, "Get user presence error");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to get user presence",
        },
      });
    }
  },
);

export default router;
