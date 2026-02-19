import { Router } from "express";
import { eq, and, sql, or } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { db } from "../lib/db.js";
import { profile, user } from "../db/schema.js";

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

    // Show companions: users with companion role, OR any user who has set prices,
    // OR any online user with a profile (for newly registered companions)
    // This ensures companions are visible even before they set up pricing
    conditions.push(
      or(
        eq(user.role, "companion"),
        sql`${profile.priceVoice} > 0`,
        sql`${profile.priceVideo} > 0`,
        eq(profile.isOnline, true),
      )!,
    );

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
        verified: profile.verified,
        languages: profile.languages,
        tags: profile.tags,
      })
      .from(profile)
      .innerJoin(user, eq(profile.userId, user.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .limit(50);

    res.json(companions);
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

    res.json(companion[0]);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch companion details" });
  }
});

export default router;
