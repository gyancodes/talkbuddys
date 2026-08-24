import { Router, Request, Response } from "express";
import { eq, and, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import multer from "multer";
import { db } from "../lib/db.js";
import { profile, user, verificationDocument } from "../db/schema.js";
import {
  DEFAULT_VIDEO_CALL_RATE,
  DEFAULT_VOICE_CALL_RATE,
} from "../constants/callRates.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { validateRequest } from "../middleware/validate.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { NotFoundError } from "../errors/AppError.js";
import { UploadService } from "../services/UploadService.js";
import { EmailService } from "../services/EmailService.js";
import { logger } from "../lib/logger.js";
import { AuthenticatedRequest } from "../types/express.js";
import {
  companionIdParamSchema,
  companionListQuerySchema,
} from "../validators/companion.validators.js";

const router = Router();

const voiceSampleUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 }, // 10MB limit
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("audio/")) {
      cb(new Error("Only audio uploads are allowed."));
      return;
    }
    cb(null, true);
  },
});

// POST /api/companions/apply
// Endpoint for companions to submit their voice sample for verification
router.post(
  "/apply",
  authMiddleware,
  (req, res, next) => {
    voiceSampleUpload.single("voiceSample")(req, res, (err) => {
      if (!err) return next();
      const message = err instanceof Error ? err.message : "Upload failed";
      res.status(400).json({ success: false, error: { message } });
    });
  },
  asyncHandler(async (req: Request, res: Response) => {
    const { user: authUser } = req as unknown as AuthenticatedRequest;
    const file = (req as Request & { file?: Express.Multer.File }).file;

    if (!file) {
      res.status(400).json({
        success: false,
        error: { message: "No voice sample provided." },
      });
      return;
    }

    const uploaded = await UploadService.uploadVoiceSample(authUser.id, file);

    // Create a verification document
    await db.insert(verificationDocument).values({
      userId: authUser.id,
      documentType: "voice_sample",
      documentUrl: uploaded.url,
      status: "pending",
    });

    // Ensure profile is marked as pending
    await db
      .update(profile)
      .set({ verificationStatus: "pending" })
      .where(eq(profile.userId, authUser.id));

    // Notify the companion that their application is now under review.
    // This is the actual moment of submission for review, so this is
    // the right place to send the "under verification" email.
    EmailService.sendCompanionUnderVerificationEmail({
      to: authUser.email,
      user: { id: authUser.id, name: authUser.name },
    }).catch((err) =>
      logger.error(
        { err, userId: authUser.id },
        "Failed to send companion under-verification email",
      ),
    );

    res.json({
      success: true,
      data: { url: uploaded.url, status: "pending" },
    });
  })
);

// GET /api/companions
// Public endpoint to search/filter companions
router.get(
  "/",
  validateRequest({ query: companionListQuerySchema }),
  asyncHandler(async (req, res) => {
    const { gender, language, minPrice, maxPrice, isOnline } = req.query;

    const conditions: SQL[] = [];

    if (gender) {
      conditions.push(eq(profile.gender, String(gender)));
    }

    if (isOnline === "true") {
      conditions.push(eq(profile.isOnline, true));
    }

    if (language) {
      conditions.push(
        sql`${profile.languages} @> ARRAY[${String(language)}]::text[]`,
      );
    }

    if (minPrice) {
      conditions.push(sql`${profile.priceVoice} >= ${minPrice}`);
    }
    if (maxPrice) {
      conditions.push(sql`${profile.priceVoice} <= ${maxPrice}`);
    }

    conditions.push(eq(user.role, "companion"));

    const companions = await db
      .select({
        id: user.id,
        name: user.name,
        avatar: profile.avatar,
        bio: profile.bio,
        priceVoice: profile.priceVoice,
        priceVideo: profile.priceVideo,
        rating: profile.rating,
        reviewCount: profile.reviewCount,
        isOnline: profile.isOnline,
        presenceState: profile.presenceState,
        verified: profile.verified,
        languages: profile.languages,
        tags: profile.tags,
      })
      .from(profile)
      .innerJoin(user, eq(profile.userId, user.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .limit(50);

    res.json({
      success: true,
      data: companions.map((companion) => ({
        ...companion,
        priceVoice: DEFAULT_VOICE_CALL_RATE,
        priceVideo: DEFAULT_VIDEO_CALL_RATE,
      })),
    });
  }),
);

// GET /api/companions/:id
router.get(
  "/:id",
  validateRequest({ params: companionIdParamSchema }),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const companion = await db
      .select({
        id: user.id,
        name: user.name,
        avatar: profile.avatar,
        bio: profile.bio,
        gender: profile.gender,
        languages: profile.languages,
        interests: profile.interests,
        priceVoice: profile.priceVoice,
        priceVideo: profile.priceVideo,
        rating: profile.rating,
        reviewCount: profile.reviewCount,
        isOnline: profile.isOnline,
        presenceState: profile.presenceState,
        lastSeen: profile.lastSeen,
        tags: profile.tags,
        verified: profile.verified,
      })
      .from(profile)
      .innerJoin(user, eq(profile.userId, user.id))
      .where(eq(user.id, String(id)))
      .limit(1);

    if (!companion || companion.length === 0) {
      throw new NotFoundError("Companion");
    }

    res.json({
      success: true,
      data: {
        ...companion[0],
        priceVoice: DEFAULT_VOICE_CALL_RATE,
        priceVideo: DEFAULT_VIDEO_CALL_RATE,
      },
    });
  }),
);

export default router;
