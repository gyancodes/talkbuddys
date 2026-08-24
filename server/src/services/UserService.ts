import { eq, and, sql } from "drizzle-orm";
import { compatDb, db } from "../lib/db.js";
import { user, profile, block, verificationDocument } from "../db/schema.js";
import { authUserCompat, profileCompat } from "../db/compatSchema.js";
import { logger } from "../lib/logger.js";
import { User, PresenceState } from "../types/index.js";

export class UserService {
  /**
   * Retrieves a user by ID — joins the better-auth `user` table
   * with the app-specific `profile` table.
   */
  static async getUserById(userId: string): Promise<User | null> {
    const rows = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        bio: profile.bio,
        avatar: profile.avatar,
        gender: profile.gender,
        languages: profile.languages,
        interests: profile.interests,
        dob: profile.dob,
        address: profile.address,
        phone: profile.phone,
        city: profile.city,
        country: profile.country,
        tags: profile.tags,
        priceVoice: profile.priceVoice,
        priceVideo: profile.priceVideo,
        rating: profile.rating,
        reviewCount: profile.reviewCount,
        verified: profile.verified,
        verificationStatus: profile.verificationStatus,
        balance: profile.balance,
        earningsTotal: profile.earningsTotal,
        earningsPending: profile.earningsPending,
        isOnline: profile.isOnline,
        lastSeen: profile.lastSeen,
      })
      .from(user)
      .leftJoin(profile, eq(user.id, profile.userId))
      .where(eq(user.id, userId))
      .limit(1);

    if (rows.length === 0) return null;

    const voiceRows = await db
      .select({ id: verificationDocument.id })
      .from(verificationDocument)
      .where(
        and(
          eq(verificationDocument.userId, userId),
          eq(verificationDocument.documentType, "voice_sample"),
        ),
      )
      .limit(1);

    const hasVoiceSample = voiceRows.length > 0;

    const row = rows[0];
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      avatar: row.avatar ?? undefined,
      bio: row.bio ?? undefined,
      gender: row.gender ?? undefined,
      languages: row.languages ?? undefined,
      interests: row.interests ?? undefined,
      dob: row.dob ?? undefined,
      address: row.address ?? undefined,
      phone: row.phone ?? undefined,
      city: row.city ?? undefined,
      country: row.country ?? undefined,
      tags: row.tags ?? undefined,
      priceVoice: row.priceVoice ?? undefined,
      priceVideo: row.priceVideo ?? undefined,
      rating: row.rating ?? undefined,
      reviewCount: row.reviewCount ?? undefined,
      verified: row.verified ?? undefined,
      verificationStatus: row.verificationStatus ?? undefined,
      hasVoiceSample,
      balance: row.balance ?? undefined,
      earningsTotal: row.earningsTotal ?? undefined,
      earningsPending: row.earningsPending ?? undefined,
      isOnline: row.isOnline ?? undefined,
      lastSeen: row.lastSeen ?? undefined,
    };
  }

  /**
   * Returns all currently online users.
   */
  static async getOnlineUsers(): Promise<User[]> {
    const rows = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        bio: profile.bio,
        avatar: profile.avatar,
        tags: profile.tags,
        priceVoice: profile.priceVoice,
        priceVideo: profile.priceVideo,
        rating: profile.rating,
        verified: profile.verified,
        balance: profile.balance,
      })
      .from(user)
      .innerJoin(profile, eq(user.id, profile.userId))
      .where(eq(profile.isOnline, true));

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      avatar: row.avatar ?? undefined,
      bio: row.bio ?? undefined,
      tags: row.tags ?? undefined,
      priceVoice: row.priceVoice ?? undefined,
      priceVideo: row.priceVideo ?? undefined,
      rating: row.rating ?? undefined,
      verified: row.verified ?? undefined,
      balance: row.balance ?? undefined,
    }));
  }

  /**
   * Updates a user's online status flag.
   * Creates the profile row if it doesn't exist yet (upsert).
   */
  static async updateUserStatus(
    userId: string,
    isOnline: boolean,
  ): Promise<void> {
    try {
      await compatDb
        .insert(profileCompat)
        .values({
          userId,
          isOnline,
          presenceState: isOnline ? "online" : "offline",
        })
        .onConflictDoUpdate({
          target: profileCompat.userId,
          set: {
            isOnline,
            presenceState: isOnline ? "online" : "offline",
            updatedAt: new Date(),
          },
        });
    } catch (error) {
      logger.error({ error, userId }, "Failed to update user status");
    }
  }

  /**
   * Updates a user's presence state (online / busy / offline).
   * Creates the profile row if it doesn't exist yet (upsert).
   */
  static async updateUserPresence(
    userId: string,
    state: PresenceState,
  ): Promise<void> {
    try {
      await compatDb
        .insert(profileCompat)
        .values({
          userId,
          presenceState: state,
          isOnline: state !== "offline",
        })
        .onConflictDoUpdate({
          target: profileCompat.userId,
          set: {
            presenceState: state,
            isOnline: state !== "offline",
            updatedAt: new Date(),
          },
        });
    } catch (error) {
      logger.error({ error, userId, state }, "Failed to update user presence");
    }
  }

  /**
   * Updates user and profile data in a single transaction.
   * Handles email availability checks and data normalization.
   */
  static async updateProfile(userId: string, data: any): Promise<User | null> {
    try {
      const normalizeText = (value: unknown) => {
        if (typeof value !== "string") return undefined;
        const trimmed = value.trim();
        return trimmed.length > 0 ? trimmed : null;
      };

      const normalizeArray = (value: unknown) => {
        if (!Array.isArray(value)) return undefined;
        return Array.from(
          new Set(
            value
              .filter((item): item is string => typeof item === "string")
              .map((item) => item.trim())
              .filter(Boolean),
          ),
        );
      };

      // ─── User Table Data ──────────────────────────────────────
      const normalizedName = normalizeText(data.name);
      const normalizedEmail = normalizeText(data.email);

      // Check email availability if it's being changed
      if (normalizedEmail) {
        const existing = await db
          .select({ id: user.id })
          .from(user)
          .where(eq(user.email, normalizedEmail))
          .limit(1);

        if (existing.length > 0 && existing[0].id !== userId) {
          throw new Error("Email already in use");
        }
      }

      const userData: Record<string, any> = {};
      if (normalizedName !== undefined) userData.name = normalizedName;
      if (normalizedEmail !== undefined) userData.email = normalizedEmail;

      // ─── Profile Table Data ───────────────────────────────────
      const profileData: Record<string, any> = {
        ...(normalizeText(data.bio) !== undefined ? { bio: normalizeText(data.bio) } : {}),
        ...(normalizeText(data.gender) !== undefined ? { gender: normalizeText(data.gender) } : {}),
        ...(normalizeArray(data.languages) !== undefined ? { languages: normalizeArray(data.languages) } : {}),
        ...(normalizeArray(data.interests) !== undefined ? { interests: normalizeArray(data.interests) } : {}),
        ...(data.dob !== undefined ? { dob: data.dob ? new Date(data.dob) : null } : {}),
        ...(normalizeText(data.address) !== undefined ? { address: normalizeText(data.address) } : {}),
        ...(normalizeText(data.phone) !== undefined ? { phone: normalizeText(data.phone) } : {}),
        ...(normalizeText(data.city) !== undefined ? { city: normalizeText(data.city) } : {}),
        ...(normalizeText(data.country) !== undefined ? { country: normalizeText(data.country) } : {}),
        ...(normalizeArray(data.tags) !== undefined ? { tags: normalizeArray(data.tags) } : {}),
        ...(normalizeText(data.avatar) !== undefined ? { avatar: normalizeText(data.avatar) } : {}),
        ...(data.priceVoice !== undefined ? { priceVoice: data.priceVoice } : {}),
        ...(data.priceVideo !== undefined ? { priceVideo: data.priceVideo } : {}),
      };

      await compatDb.transaction(async (tx) => {
        if (Object.keys(userData).length > 0) {
          await tx
            .update(authUserCompat)
            .set({ ...userData, updatedAt: new Date() })
            .where(eq(authUserCompat.id, userId));
        }

        if (Object.keys(profileData).length > 0) {
          await tx
            .insert(profileCompat)
            .values({ userId, ...profileData })
            .onConflictDoUpdate({
              target: profileCompat.userId,
              set: { ...profileData, updatedAt: new Date() },
            });
        }
      });

      return this.getUserById(userId);
    } catch (error) {
      logger.error({ error, userId }, "Failed to update profile");
      throw error;
    }
  }

  /**
   * Checks whether an email is already registered.
   * Comparison is case-insensitive to match signup normalization.
   */
  static async checkEmailExists(email: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return false;

    const rows = await db
      .select({ id: user.id })
      .from(user)
      .where(sql`lower(${user.email}) = ${normalized}`)
      .limit(1);

    return rows.length > 0;
  }

  /**
   * Checks if the callee has blocked the caller.
   */
  static async isBlocked(callerId: string, calleeId: string): Promise<boolean> {
    const rows = await db
      .select({ id: block.id })
      .from(block)
      .where(and(eq(block.blockerId, calleeId), eq(block.blockedId, callerId)))
      .limit(1);

    return rows.length > 0;
  }
}
