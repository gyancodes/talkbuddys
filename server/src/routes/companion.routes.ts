import { Router } from "express";
import { eq, and, like, desc, sql } from "drizzle-orm";
import { db } from "../lib/db.js";
import { profile, user } from "../db/schema.js";

const router = Router();

// GET /api/companions
// Public endpoint to search/filter companions
router.get("/", async (req, res) => {
  try {
    const { gender, language, minPrice, maxPrice, isOnline } = req.query;

    const conditions = [];

    // Basic filters
    // Note: This assumes `profile` is for companions.
    // Ideally we filter by user.role = 'companion' but profile is 1:1.
    // We can join or just filter profiles that have companion-like fields set.
    // Or relying on the fact that only companions have profiles populated with prices.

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

    // Only approved/verified companions?
    // conditions.push(eq(profile.verificationStatus, "approved"));

    // Only show companions (users with role 'companion')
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
        priceChat: profile.priceChat,
        rating: profile.rating,
        reviewCount: profile.reviewCount,
        isOnline: profile.isOnline,
        verified: profile.verified,
        languages: profile.languages,
        tags: profile.tags,
      })
      .from(profile)
      .innerJoin(user, eq(profile.userId, user.id))
      .where(and(...conditions))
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
      })
      .from(profile)
      .innerJoin(user, eq(profile.userId, user.id))
      .where(eq(user.id, id)) // or profile.userId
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
