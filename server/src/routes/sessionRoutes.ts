import { Router, Request, Response } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { validate, validateRequest } from "../middleware/validate.js";
import { SessionService } from "../services/SessionService.js";
import { UserService } from "../services/UserService.js";
import { PresenceService } from "../services/PresenceService.js";
import { TokenService } from "../services/TokenService.js";
import { AgoraTokenService } from "../services/AgoraTokenService.js";
import { WalletService } from "../services/WalletService.js";
import { NotificationService } from "../services/NotificationService.js";
import { logger, logAudit, logSecurity } from "../lib/logger.js";
import { AuthenticatedRequest } from "../types/express.js";
import {
  createSessionSchema,
  acceptSessionSchema,
  endSessionSchema,
  declineSessionSchema,
  switchCallTypeSchema,
  refreshTokenSchema,
  sessionHistoryQuerySchema,
  sessionIdParamSchema,
} from "../validators/session.validators.js";
import { getCallRate } from "../constants/callRates.js";
import { BadRequestError, InsufficientFundsError } from "../errors/AppError.js";

const router = Router();

// ─── CREATE SESSION ────────────────────────────────────────────
router.post(
  "/create",
  authMiddleware,
  validate(createSessionSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const callerId = user.id;
      const { calleeId, callType } = req.body;

      // Self-call prevention
      if (callerId === calleeId) {
        res.status(400).json({
          success: false,
          error: { code: "BAD_REQUEST", message: "Cannot call yourself" },
        });
        return;
      }

      // Check if callee exists
      const callee = await UserService.getUserById(calleeId);
      if (!callee) {
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Callee not found" },
        });
        return;
      }

      // Check if caller is already in an active call
      const callerActive =
        await SessionService.getActiveSessionForUser(callerId);
      if (callerActive) {
        res.status(409).json({
          success: false,
          error: {
            code: "CONFLICT",
            message: "You are already in an active call",
          },
        });
        return;
      }

      // Check if callee is already in an active call
      const calleeActive =
        await SessionService.getActiveSessionForUser(calleeId);
      if (calleeActive) {
        res.status(409).json({
          success: false,
          error: {
            code: "CONFLICT",
            message: "Callee is currently in another call",
          },
        });
        return;
      }

      // Check if callee has blocked the caller
      const isBlocked = await UserService.isBlocked(callerId, calleeId);
      if (isBlocked) {
        logSecurity("call_blocked", {
          callerId,
          calleeId,
        });

        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "You have been blocked by this user",
          },
        });
        return;
      }

      // Check wallet balance before creating call
      const ratePerMinute = getCallRate(callType);

      // Check caller has sufficient balance for at least 1 minute
      const walletBalance = await WalletService.getBalance(callerId);
      if (walletBalance.balance < ratePerMinute) {
        res.status(402).json({
          success: false,
          error: {
            code: "PAYMENT_REQUIRED",
            message: `Insufficient balance. Need ${ratePerMinute} coins, have ${walletBalance.balance}`,
          },
        });
        return;
      }

      // Create session
      const session = await SessionService.createSession(
        callerId,
        calleeId,
        callType,
      );

      // Audit log for session creation
      logAudit("session_created", callerId, {
        sessionId: session.id,
        calleeId,
        callType,
      });

      // Fetch caller profile for name & avatar in FCM payload
      const callerProfile = await UserService.getUserById(callerId);

      NotificationService.sendToUser(calleeId, {
        type: "incoming_call",
        title: "Incoming Call",
        body: `You have an incoming ${callType} call`,
        data: {
          sessionId: session.id,
          callerId,
          callerName: user.name,
          callerAvatar: callerProfile?.avatar || "",
          callType,
          channelName: session.id,
        },
      });

      // Also notify callee via WebSocket for instant delivery (covers Android -> web case)
      PresenceService.notifyUser(calleeId, {
        type: "incomingCall",
        payload: {
          sessionId: session.id,
          callerId,
          callerName: user.name,
          callType,
          channelName: session.id,
        },
      } as any);

      res.json({
        success: true,
        data: {
          sessionId: session.id,
          state: session.state,
          callType: session.callType,
          startTime: session.startTime,
        },
      });
    } catch (error) {
      logger.error({ error }, "Create session error");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to create session",
        },
      });
    }
  },
);

// ─── ACCEPT SESSION ────────────────────────────────────────────
router.post(
  "/accept",
  authMiddleware,
  validate(acceptSessionSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const userId = user.id;
      const { sessionId } = req.body;

      const session = await SessionService.getSessionById(sessionId);
      if (!session) {
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Session not found" },
        });
        return;
      }

      // Only the callee should accept
      if (session.calleeId !== userId) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Only the callee can accept this call",
          },
        });
        return;
      }

      // Check session is in initiated state
      if (session.state !== "initiated") {
        res.status(409).json({
          success: false,
          error: {
            code: "CONFLICT",
            message: `Session is in '${session.state}' state, cannot accept`,
          },
        });
        return;
      }

      // Generate Agora channel and tokens for both parties
      const {
        channelName,
        callerUid,
        calleeUid,
        callerToken,
        calleeToken,
        appId,
      } = AgoraTokenService.generateCallTokens(
        session.callerId,
        session.calleeId,
      );

      // Update session with channel name (stored as roomId for backward compat)
      await SessionService.setRoomId(sessionId, channelName);

      // Atomically accept session
      const acceptedSession = await SessionService.acceptSession(sessionId);

      // Notify the caller of acceptance with their own Agora credentials.
      // RTM relay is web-only, so we deliver via WS (web caller) and FCM
      // (Android/iOS caller) so cross-platform calls can join the channel.

      // FCM push to the caller (mobile). Includes the caller's own token so
      // an Android/iOS caller can join the Agora channel directly.
      const calleeProfile = await UserService.getUserById(userId);

      NotificationService.sendToUser(session.callerId, {
        type: "call_accepted",
        title: "Call Accepted",
        body: "Your call has been accepted",
        data: {
          sessionId,
          channelName,
          callType: session.callType,
          calleeId: userId,
          calleeName: user.name,
          calleeAvatar: calleeProfile?.avatar || "",
          token: callerToken,
          uid: String(callerUid),
          appId,
        },
      });

      // WebSocket push to the caller (web). Allows a web caller to join the
      // channel even when the callee is on Android/iOS (no RTM relay).
      PresenceService.notifyUser(session.callerId, {
        type: "callAccepted",
        payload: {
          sessionId,
          channelName,
          token: callerToken,
          uid: callerUid,
          appId,
          callType: session.callType,
          callerId: session.callerId,
          calleeId: userId,
        },
      } as any);

      // Update presence to busy
      await PresenceService.setUserPresence(session.callerId, "busy");
      await PresenceService.setUserPresence(session.calleeId, "busy");

      // Broadcast busy status to all connected WS clients
      PresenceService.broadcastPresenceUpdate(session.callerId, "busy");
      PresenceService.broadcastPresenceUpdate(session.calleeId, "busy");

      // Return Agora details in the HTTP response (includes caller token for RTM relay)
      res.json({
        success: true,
        data: {
          sessionId: acceptedSession.id,
          state: acceptedSession.state,
          channelName,
          token: calleeToken,
          uid: calleeUid,
          callerToken,
          callerUid,
          appId,
          callType: session.callType,
          callerId: session.callerId,
          // Legacy field
          roomId: channelName,
        },
      });
    } catch (error) {
      logger.error({ error }, "Accept session error");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to accept session",
        },
      });
    }
  },
);

// ─── DECLINE SESSION ───────────────────────────────────────────
router.post(
  "/decline",
  authMiddleware,
  validate(declineSessionSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const userId = user.id;
      const { sessionId } = req.body;

      const session = await SessionService.getSessionById(sessionId);
      if (!session) {
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Session not found" },
        });
        return;
      }

      // Only the callee should decline
      if (session.calleeId !== userId) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Only the callee can decline this call",
          },
        });
        return;
      }

      const declinedSession = await SessionService.declineSession(sessionId);

      NotificationService.sendToUser(session.callerId, {
        type: "call_declined",
        title: "Call Declined",
        body: "Your call was declined",
        data: {
          sessionId,
          calleeId: userId,
          calleeName: user.name,
        },
      }).catch((err) => logger.warn({ err, sessionId }, "FCM call_declined failed"));

      // WebSocket push to the caller (web) so they learn of a decline even when
      // the callee is on Android/iOS (RTM relay is web-only).
      PresenceService.notifyUser(session.callerId, {
        type: "callDeclined",
        payload: {
          sessionId,
          calleeId: userId,
          calleeName: user.name,
        },
      } as any);

      res.json({
        success: true,
        data: {
          sessionId: declinedSession.id,
          state: declinedSession.state,
        },
      });
    } catch (error) {
      logger.error({ error }, "Decline session error");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to decline session",
        },
      });
    }
  },
);

// ─── END SESSION ───────────────────────────────────────────────
router.post(
  "/end",
  authMiddleware,
  validate(endSessionSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const userId = user.id;
      const { sessionId } = req.body;

      const session = await SessionService.getSessionById(sessionId);
      if (!session) {
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Session not found" },
        });
        return;
      }

      // Check if user is part of the session
      if (session.callerId !== userId && session.calleeId !== userId) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Not authorized to end this call",
          },
        });
        return;
      }

      const endedSession = await SessionService.endSession(sessionId);

      // Audit log for session end with cost details
      logAudit("session_ended", userId, {
        sessionId,
        callerId: session.callerId,
        calleeId: session.calleeId,
        duration: endedSession.duration,
        cost: endedSession.cost,
        callType: session.callType,
      });

      // Fetch both parties' profiles for names in FCM payloads
      const callerInfo = await UserService.getUserById(session.callerId);
      const calleeInfo = await UserService.getUserById(session.calleeId);

      NotificationService.sendToUser(session.callerId, {
        type: "call_ended",
        title: "Call Ended",
        body: `Call lasted ${endedSession.duration || 0}s`,
        data: {
          sessionId,
          duration: String(endedSession.duration || 0),
          calleeId: session.calleeId,
          calleeName: calleeInfo?.name || "",
        },
      });
      NotificationService.sendToUser(session.calleeId, {
        type: "call_ended",
        title: "Call Ended",
        body: `Call lasted ${endedSession.duration || 0}s`,
        data: {
          sessionId,
          duration: String(endedSession.duration || 0),
          callerId: session.callerId,
          callerName: callerInfo?.name || "",
        },
      });

      // NOTE: Call-ended notification is now sent via Agora RTM on the client side.
      await PresenceService.notifyCallEnded(
        sessionId,
        session.callerId,
        session.calleeId,
      );

      // Restore presence to online
      await PresenceService.setUserPresence(session.callerId, "online");
      await PresenceService.setUserPresence(session.calleeId, "online");

      // Broadcast online status to all connected WS clients
      PresenceService.broadcastPresenceUpdate(session.callerId, "online");
      PresenceService.broadcastPresenceUpdate(session.calleeId, "online");

      res.json({
        success: true,
        data: {
          sessionId: endedSession.id,
          state: endedSession.state,
          endTime: endedSession.endTime,
          duration: endedSession.duration,
        },
      });
    } catch (error) {
      logger.error({ error }, "End session error");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to end session",
        },
      });
    }
  },
);

// ─── SWITCH CALL TYPE (VOICE ↔ VIDEO) ──────────────────────────
router.post(
  "/switch-call-type",
  authMiddleware,
  validate(switchCallTypeSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const userId = user.id;
      const { sessionId, callType } = req.body;

      const session = await SessionService.getSessionById(sessionId);
      if (!session) {
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Session not found" },
        });
        return;
      }

      // Only the caller (paying user) can switch the call type.
      if (session.callerId !== userId) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Only the caller can switch the call type",
          },
        });
        return;
      }

      if (session.state !== "active") {
        res.status(409).json({
          success: false,
          error: {
            code: "CONFLICT",
            message: `Session is in '${session.state}' state, cannot switch call type`,
          },
        });
        return;
      }

      const result = await SessionService.switchCallType(
        sessionId,
        callType,
        userId,
      );

      logAudit("session_call_type_switched", userId, {
        sessionId,
        callerId: session.callerId,
        calleeId: session.calleeId,
        callType,
        ratePerMinute: result.ratePerMinute,
      });

      res.json({
        success: true,
        data: {
          sessionId: result.sessionId,
          callType: result.callType,
          ratePerMinute: result.ratePerMinute,
          companionRatePerMinute: result.companionRatePerMinute,
        },
      });
    } catch (error) {
      if (error instanceof InsufficientFundsError) {
        res.status(error.statusCode).json({
          success: false,
          error: { code: error.code, message: error.message },
        });
        return;
      }

      if (error instanceof BadRequestError) {
        res.status(error.statusCode).json({
          success: false,
          error: { code: error.code, message: error.message },
        });
        return;
      }

      // CallBillingService throws plain Error with insufficient-balance text.
      if (error instanceof Error && /insufficient balance/i.test(error.message)) {
        res.status(402).json({
          success: false,
          error: {
            code: "PAYMENT_REQUIRED",
            message: error.message,
          },
        });
        return;
      }

      logger.error({ error, sessionId: req.body?.sessionId }, "Switch call type error");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to switch call type",
        },
      });
    }
  },
);

// ─── REFRESH AGORA TOKEN ────────────────────────────────────────
router.post(
  "/refresh-token",
  authMiddleware,
  validate(refreshTokenSchema),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const { channelName, uid } = req.body;

      // Verify user is in an active session with this channel
      const activeSession = await SessionService.getActiveSessionForUser(
        user.id,
      );
      if (!activeSession || activeSession.roomId !== channelName) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Not authorized to refresh token for this channel",
          },
        });
        return;
      }

      const token = AgoraTokenService.refreshToken(channelName, uid);

      res.json({
        success: true,
        data: { token },
      });
    } catch (error) {
      logger.error({ error }, "Token refresh error");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to refresh token",
        },
      });
    }
  },
);

// ─── GET SESSION HISTORY ───────────────────────────────────────
router.get(
  "/history",
  authMiddleware,
  validateRequest({ query: sessionHistoryQuerySchema }),
  async (req: Request, res: Response) => {
  try {
    const { user } = req as unknown as AuthenticatedRequest;
    const userId = user.id;
    const limit = Number(req.query.limit);
    const offset = Number(req.query.offset);

    const result = await SessionService.getSessionHistory(
      userId,
      limit,
      offset,
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    logger.error({ error }, "Get session history error");
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to get session history",
      },
    });
  }
  },
);

// ─── GET ACTIVE SESSION ────────────────────────────────────────
router.get("/active", authMiddleware, async (req: Request, res: Response) => {
  try {
    const { user } = req as unknown as AuthenticatedRequest;
    const userId = user.id;
    const activeSession = await SessionService.getActiveSessionForUser(userId);

    res.json({
      success: true,
      data: activeSession || null,
    });
  } catch (error) {
    logger.error({ error }, "Get active session error");
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to get active session",
      },
    });
  }
});

// ─── GET SESSION BY ID ─────────────────────────────────────────
router.get(
  "/:sessionId",
  authMiddleware,
  validateRequest({ params: sessionIdParamSchema }),
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const userId = user.id;
      const sessionId = req.params.sessionId as string;

      const session = await SessionService.getSessionById(sessionId);
      if (!session) {
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Session not found" },
        });
        return;
      }

      // Check if user is part of the session
      if (session.callerId !== userId && session.calleeId !== userId) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Not authorized to view this session",
          },
        });
        return;
      }

      res.json({
        success: true,
        data: session,
      });
    } catch (error) {
      logger.error({ error }, "Get session error");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to get session",
        },
      });
    }
  },
);

export default router;
