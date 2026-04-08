import { Router } from "express";
import { eq, and, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { db } from "../lib/db.js";
import { profile, user } from "../db/schema.js";
import {
  DEFAULT_VIDEO_CALL_RATE,
  DEFAULT_VOICE_CALL_RATE,
} from "../constants/callRates.js";

const router = Router();

// GET /api/companions
// Public endpoint to search/filter companions
router.get("/", async (req, res) => {
  try {
    const { gender, language, minPrice, maxPrice, isOnline } = req.query;

    const conditions: SQL[] = [];

    if (gender) {
      conditions.push(eq(profile.gender, String(gender)));
    }

    if (isOnline === "true") {
      conditions.push(eq(profile.isOnline, true));
    }

    // Languages is an array. Drizzle: arrayContains
    if (language) {
      conditions.push(
        sql`${profile.languages} @> ARRAY[${String(language)}]::text[]`,
      );
    }

    // Price range (voice for now)
    if (minPrice) {
      conditions.push(sql`${profile.priceVoice} >= ${Number(minPrice)}`);
    }
    if (maxPrice) {
      conditions.push(sql`${profile.priceVoice} <= ${Number(maxPrice)}`);
    }

    // Only show users with the "companion" role
    conditions.push(eq(user.role, "companion"));

    const companions = await db
      .select({
        id: user.id,
        name: user.name,
        image: user.image,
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

    res.json(
      companions.map((companion) => ({
        ...companion,
        priceVoice: DEFAULT_VOICE_CALL_RATE,
        priceVideo: DEFAULT_VIDEO_CALL_RATE,
      })),
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch companions" });
  }
});

// GET /api/companions/:id
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const companion = await db
      .select({
        id: user.id,
        name: user.name,
        image: user.image,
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
      .where(eq(user.id, id))
      .limit(1);

    if (!companion || companion.length === 0) {
      return res.status(404).json({ error: "Companion not found" });
    }

    res.json({
      ...companion[0],
      priceVoice: DEFAULT_VOICE_CALL_RATE,
      priceVideo: DEFAULT_VIDEO_CALL_RATE,
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch companion details" });
  }
});

export default router;
