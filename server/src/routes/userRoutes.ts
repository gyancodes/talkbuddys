import { Router, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import multer from "multer";
import { createHash, randomInt, timingSafeEqual, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { UserService } from "../services/UserService.js";
import { UploadService } from "../services/UploadService.js";
import { PresenceService } from "../services/PresenceService.js";
import { AgoraTokenService } from "../services/AgoraTokenService.js";
import { EmailService } from "../services/EmailService.js";
import { logger } from "../lib/logger.js";
import { auth } from "../lib/auth.js";
import { db } from "../lib/db.js";
import { user as userTable, verification } from "../db/schema.js";
import { AuthenticatedRequest } from "../types/express.js";
import { config } from "../config/index.js";
import { validate, validateRequest } from "../middleware/validate.js";
import {
  updateProfileSchema,
  updateStatusSchema,
  userIdParamSchema,
  checkEmailQuerySchema,
  signupOtpRequestSchema,
  signupOtpVerifySchema,
} from "../validators/user.validators.js";

const router = Router();

// In-memory multer for avatar uploads. Files are streamed straight to
// Firebase Storage from `req.file.buffer`, so we cap at 2 MB and only
// accept image/* types.
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      cb(new Error("Only image uploads are allowed."));
      return;
    }
    cb(null, true);
  },
});

// Tight per-IP limit for the public email-availability check to reduce
// abuse (email enumeration) while still supporting live signup validation.
const emailCheckLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many email checks, please try again later",
    },
  },
});

const signupOtpLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many signup verification attempts, please try again later",
    },
  },
});

const SIGNUP_OTP_TTL_MS = 5 * 60 * 1000;
const SIGNUP_OTP_MAX_ATTEMPTS = 3;

function signupOtpIdentifier(email: string): string {
  return `pre-signup-otp-${email.trim().toLowerCase()}`;
}

function hashSignupOtp(email: string, otp: string): string {
  return createHash("sha256")
    .update(`${email.trim().toLowerCase()}:${otp}:${config.auth.secret}`)
    .digest("hex");
}

function verifySignupOtpHash(email: string, otp: string, expectedHash: string): boolean {
  const actualHash = hashSignupOtp(email, otp);
  const actual = Buffer.from(actualHash, "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function parseSignupOtpValue(value: string): { hash: string; attempts: number } {
  const [hash, attempts] = value.split(":");
  const attemptCount = Number(attempts);
  return {
    hash: hash || "",
    attempts: Number.isFinite(attemptCount) ? attemptCount : 0,
  };
}

// ─── CHECK EMAIL AVAILABILITY ───────────────────────────────────
// Public (no auth) so the signup form can validate before submission.
// IMPORTANT: This must be defined BEFORE /:userId to prevent Express
// from matching "check-email" as a userId parameter.
router.get(
  "/check-email",
  emailCheckLimiter,
  validateRequest({ query: checkEmailQuerySchema }),
  async (req: Request, res: Response) => {
    try {
      const email = (req.query.email as string).trim().toLowerCase();
      const exists = await UserService.checkEmailExists(email);

      res.json({
        success: true,
        data: { exists },
      });
    } catch (error) {
      logger.error({ error }, "Check email availability error");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to check email availability",
        },
      });
    }
  },
);

// ─── GET CURRENT USER ──────────────────────────────────────────
router.post(
  "/signup/request-otp",
  signupOtpLimiter,
  validateRequest({ body: signupOtpRequestSchema }),
  async (req: Request, res: Response) => {
    try {
      const { email, name } = req.body;
      const exists = await UserService.checkEmailExists(email);

      if (exists) {
        res.status(409).json({
          success: false,
          error: {
            code: "EMAIL_TAKEN",
            message: "This email is already registered.",
          },
        });
        return;
      }

      const otp = String(randomInt(0, 1_000_000)).padStart(6, "0");
      const identifier = signupOtpIdentifier(email);

      await db.delete(verification).where(eq(verification.identifier, identifier));
      await db.insert(verification).values({
        id: randomUUID(),
        identifier,
        value: `${hashSignupOtp(email, otp)}:0`,
        expiresAt: new Date(Date.now() + SIGNUP_OTP_TTL_MS),
      });

      await EmailService.sendOTP({
        to: email,
        otp,
        user: { name },
      });

      res.json({
        success: true,
        data: { sent: true },
      });
    } catch (error) {
      logger.error({ error }, "Signup OTP request error");
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to send verification code",
        },
      });
    }
  },
);

router.post(
  "/signup/verify-otp",
  signupOtpLimiter,
  validateRequest({ body: signupOtpVerifySchema }),
  async (req: Request, res: Response) => {
    try {
      const { name, email, password, role, otp } = req.body;
      const identifier = signupOtpIdentifier(email);
      const [otpRecord] = await db
        .select()
        .from(verification)
        .where(eq(verification.identifier, identifier))
        .limit(1);

      if (!otpRecord) {
        res.status(400).json({
          success: false,
          error: { code: "INVALID_OTP", message: "Invalid or expired code." },
        });
        return;
      }

      if (otpRecord.expiresAt < new Date()) {
        await db.delete(verification).where(eq(verification.id, otpRecord.id));
        res.status(400).json({
          success: false,
          error: { code: "OTP_EXPIRED", message: "Verification code expired." },
        });
        return;
      }

      const { hash, attempts } = parseSignupOtpValue(otpRecord.value);
      if (attempts >= SIGNUP_OTP_MAX_ATTEMPTS) {
        await db.delete(verification).where(eq(verification.id, otpRecord.id));
        res.status(403).json({
          success: false,
          error: {
            code: "TOO_MANY_ATTEMPTS",
            message: "Too many invalid attempts. Please request a new code.",
          },
        });
        return;
      }

      if (!verifySignupOtpHash(email, otp, hash)) {
        await db
          .update(verification)
          .set({
            value: `${hash}:${attempts + 1}`,
            updatedAt: new Date(),
          })
          .where(eq(verification.id, otpRecord.id));

        res.status(400).json({
          success: false,
          error: { code: "INVALID_OTP", message: "Invalid verification code." },
        });
        return;
      }

      const exists = await UserService.checkEmailExists(email);
      if (exists) {
        await db.delete(verification).where(eq(verification.id, otpRecord.id));
        res.status(409).json({
          success: false,
          error: {
            code: "EMAIL_TAKEN",
            message: "This email is already registered.",
          },
        });
        return;
      }

      const signupResult = await auth.api.signUpEmail({
        body: {
          name,
          email,
          password,
          role,
        },
      });

      await db
        .update(userTable)
        .set({ emailVerified: true, updatedAt: new Date() })
        .where(eq(userTable.email, email));

      await db.delete(verification).where(eq(verification.id, otpRecord.id));

      res.status(201).json({
        success: true,
        data: {
          user: signupResult.user,
        },
      });
    } catch (error: any) {
      logger.error({ error }, "Signup OTP verification error");
      const isDuplicate =
        typeof error?.message === "string" &&
        /already exists|duplicate|unique/i.test(error.message);

      res.status(isDuplicate ? 409 : 500).json({
        success: false,
        error: {
          code: isDuplicate ? "EMAIL_TAKEN" : "INTERNAL_ERROR",
          message: isDuplicate
            ? "This email is already registered."
            : "Failed to create account",
        },
      });
    }
  },
);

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

// ─── SEND WELCOME EMAIL ──────────────────────────────────────────
router.post(
  "/me/welcome",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      // Get the latest user role since req.user might be cached or missing it
      const dbUser = await UserService.getUserById(user.id);
      
      // Determine role from DB, default to user
      const role = (dbUser as any)?.role || "user";

      // Fire off email in the background based on role
      if (role === "companion") {
        EmailService.sendCompanionUnderVerificationEmail({
          to: user.email,
          user: { id: user.id, name: user.name },
        }).catch(err => logger.error({ err }, "Failed to send companion verification email"));
      } else {
        EmailService.sendUserWelcomeEmail({
          to: user.email,
          user: { id: user.id, name: user.name },
        }).catch(err => logger.error({ err }, "Failed to send user welcome email"));
      }

      res.json({ success: true });
    } catch (error) {
      logger.error({ error }, "Send welcome email error");
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to send welcome email" },
      });
    }
  }
);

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

// ─── UPLOAD PROFILE AVATAR ─────────────────────────────────────
// Accepts a single image (≤2MB), uploads to Firebase Storage, and
// stores the resulting public URL on the user's profile row.
router.post(
  "/me/avatar",
  authMiddleware,
  (req: Request, res: Response, next) => {
    avatarUpload.single("avatar")(req, res, (err) => {
      if (!err) return next();
      const message = err instanceof Error ? err.message : "Upload failed";
      const code = /file too large/i.test(message) ? "FILE_TOO_LARGE" : "UPLOAD_REJECTED";
      res.status(400).json({
        success: false,
        error: { code, message },
      });
    });
  },
  async (req: Request, res: Response) => {
    try {
      const { user } = req as unknown as AuthenticatedRequest;
      const file = (req as Request & { file?: Express.Multer.File }).file;

      if (!file) {
        res.status(400).json({
          success: false,
          error: { code: "NO_FILE", message: "No image file was provided." },
        });
        return;
      }

      const uploaded = await UploadService.uploadAvatar(user.id, file);
      const updatedProfile = await UserService.updateProfile(user.id, {
        avatar: uploaded.url,
      });

      res.json({
        success: true,
        data: { url: uploaded.url, profile: updatedProfile },
      });
    } catch (error) {
      logger.error({ error }, "Avatar upload error");
      res.status(500).json({
        success: false,
        error: {
          code: "UPLOAD_FAILED",
          message: "Failed to upload avatar.",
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
