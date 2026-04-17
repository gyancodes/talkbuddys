import { Router, Request, Response } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { UserService } from "../services/UserService.js";
import { PresenceService } from "../services/PresenceService.js";
import { AgoraTokenService } from "../services/AgoraTokenService.js";
import { logger } from "../lib/logger.js";
import { AuthenticatedRequest } from "../types/express.js";
import { config } from "../config/index.js";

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
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const {
        name,
        bio,
        gender,
        languages,
        interests,
        dob,
        address,
        phone,
        city,
        country,
        tags,
        avatar,
        priceVoice,
        priceVideo,
      } = req.body;

      // Updates or Inserts profile
      // Note: ID handling might need check if profile exists, but UPSERT is best.

      // Using UserService or DB directly. UserService.updateProfile?
      // Let's implement it here or add to UserService.
      // UserService.updateUserStatus uses upsert.

      // We can use db.insert(profile).values(...).onConflictDoUpdate(...)
      // But we need to import db and profile.
      // They are imported in UserService. Let's add a method there.

      const updatedProfile = await UserService.updateProfile(user.id, {
        name,
        bio,
        gender,
        languages,
        interests,
        dob: dob ? new Date(dob) : undefined,
        address,
        phone,
        city,
        country,
        tags,
        avatar,
        priceVoice,
        priceVideo,
        // If updating profile, maybe set verificationStatus to 'pending' if it was rejected?
        // For now, simple update.
      });

      res.json({ success: true, data: updatedProfile });
    } catch (error) {
      logger.error({ error }, "Update profile error");
      res
        .status(500)
        .json({ success: false, error: "Failed to update profile" });
    }
  },
);

// ─── UPDATE USER STATUS ────────────────────────────────────────
router.put(
  "/me/status",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const { isOnline } = req.body;

      if (typeof isOnline !== "boolean") {
        res
          .status(400)
          .json({ success: false, error: "isOnline must be a boolean" });
        return;
      }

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
router.get("/:userId", authMiddleware, async (req: Request, res: Response) => {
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
});

// ─── GET USER PRESENCE ─────────────────────────────────────────
router.get(
  "/:userId/presence",
  authMiddleware,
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
