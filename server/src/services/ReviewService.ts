import { eq, desc, sql, and } from "drizzle-orm";
import { db } from "../lib/db.js";
import { review, profile } from "../db/schema.js";
import { logger } from "../lib/logger.js";

export class ReviewService {
  static async createReview(
    reviewerId: string,
    targetId: string,
    rating: number,
    comment?: string,
    callSessionId?: string,
  ) {
    if (reviewerId === targetId) {
      throw new Error("You cannot review yourself");
    }
    if (rating < 1 || rating > 5) {
      throw new Error("Rating must be between 1 and 5");
    }

    const [existing] = await db
      .select()
      .from(review)
      .where(
        and(
          eq(review.reviewerId, reviewerId),
          eq(review.targetId, targetId),
          callSessionId ? eq(review.callSessionId, callSessionId) : undefined,
        ),
      )
      .limit(1);

    if (existing) {
      throw new Error("You have already reviewed this companion");
    }

    const [newReview] = await db
      .insert(review)
      .values({
        reviewerId,
        targetId,
        rating,
        comment,
        callSessionId: callSessionId || null,
      })
      .returning();

    await this.#recalcRating(targetId);

    return newReview;
  }

  static async getReviewsForTarget(
    targetId: string,
    options?: { limit?: number; offset?: number },
  ) {
    const limit = options?.limit ?? 20;
    const offset = options?.offset ?? 0;

    const [rows, totalResult] = await Promise.all([
      db
        .select()
        .from(review)
        .where(eq(review.targetId, targetId))
        .orderBy(desc(review.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`COUNT(*)` })
        .from(review)
        .where(eq(review.targetId, targetId)),
    ]);

    const total = Number(totalResult[0]?.count ?? 0);

    return {
      reviews: rows,
      total,
      limit,
      offset,
      hasMore: offset + limit < total,
    };
  }

  static async getReviewsByUser(
    reviewerId: string,
    options?: { limit?: number; offset?: number },
  ) {
    const limit = options?.limit ?? 20;
    const offset = options?.offset ?? 0;

    const [rows, totalResult] = await Promise.all([
      db
        .select()
        .from(review)
        .where(eq(review.reviewerId, reviewerId))
        .orderBy(desc(review.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`COUNT(*)` })
        .from(review)
        .where(eq(review.reviewerId, reviewerId)),
    ]);

    const total = Number(totalResult[0]?.count ?? 0);

    return {
      reviews: rows,
      total,
      limit,
      offset,
      hasMore: offset + limit < total,
    };
  }

  static async #recalcRating(targetId: string) {
    const [result] = await db
      .select({
        avgRating: sql<number>`ROUND(AVG(rating), 1)`,
        count: sql<number>`COUNT(*)`,
      })
      .from(review)
      .where(eq(review.targetId, targetId));

    const avgRating = Number(result?.avgRating ?? 0);
    const count = Number(result?.count ?? 0);

    await db
      .update(profile)
      .set({
        rating: avgRating,
        reviewCount: count,
        updatedAt: new Date(),
      })
      .where(eq(profile.userId, targetId));
  }
}
