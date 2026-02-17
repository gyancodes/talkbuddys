import { eq, and } from "drizzle-orm";
import { db } from "../lib/db.js";
import { user, profile, block } from "../db/schema.js";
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
        image: user.image,
        bio: profile.bio,
        avatar: profile.avatar,
        tags: profile.tags,
        priceVoice: profile.priceVoice,
        priceVideo: profile.priceVideo,
        rating: profile.rating,
        verified: profile.verified,
        balance: profile.balance,
        earnings: profile.earnings,
      })
      .from(user)
      .leftJoin(profile, eq(user.id, profile.userId))
      .where(eq(user.id, userId))
      .limit(1);

    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      avatar: row.avatar ?? row.image ?? undefined,
      bio: row.bio ?? undefined,
      tags: row.tags ?? undefined,
      priceVoice: row.priceVoice ?? undefined,
      priceVideo: row.priceVideo ?? undefined,
      rating: row.rating ?? undefined,
      verified: row.verified ?? undefined,
      balance: row.balance ?? undefined,
      earnings: row.earnings ?? undefined,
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
        image: user.image,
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
      avatar: row.avatar ?? row.image ?? undefined,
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
      await db
        .insert(profile)
        .values({
          userId,
          isOnline,
          presenceState: isOnline ? "online" : "offline",
        })
        .onConflictDoUpdate({
          target: profile.userId,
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
      await db
        .insert(profile)
        .values({
          userId,
          presenceState: state,
          isOnline: state !== "offline",
        })
        .onConflictDoUpdate({
          target: profile.userId,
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
