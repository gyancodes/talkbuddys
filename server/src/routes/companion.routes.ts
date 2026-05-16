import { Router } from "express";
import { eq, and, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { db } from "../lib/db.js";
import { profile, user } from "../db/schema.js";
import {
  DEFAULT_VIDEO_CALL_RATE,
  DEFAULT_VOICE_CALL_RATE,
} from "../constants/callRates.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { validateRequest } from "../middleware/validate.js";
import { NotFoundError } from "../errors/AppError.js";
import {
  companionIdParamSchema,
  companionListQuerySchema,
} from "../validators/companion.validators.js";

const router = Router();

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
