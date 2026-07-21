import { eq, desc, and, sql } from "drizzle-orm";
import { db } from "../lib/db.js";
import { deletionRequest, user, profile } from "../db/schema.js";
import { logger } from "../lib/logger.js";

export class DeletionRequestService {

  /**
   * User requests account deletion.
   * Captures a snapshot of their data for privacy audit trail.
   */
  static async createRequest(userId: string, reason?: string) {
    const [existing] = await db
      .select()
      .from(deletionRequest)
      .where(
        and(
          eq(deletionRequest.userId, userId),
          eq(deletionRequest.status, "pending"),
        ),
      )
      .limit(1);

    if (existing) {
      throw new Error("You already have a pending deletion request");
    }

    const [userRow] = await db
      .select({
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!userRow) {
      throw new Error("User not found");
    }

    const [profileRow] = await db
      .select({
        bio: profile.bio,
        phone: profile.phone,
        address: profile.address,
        city: profile.city,
        country: profile.country,
        gender: profile.gender,
        dob: profile.dob,
        balance: profile.balance,
        earningsTotal: profile.earningsTotal,
        earningsPending: profile.earningsPending,
      })
      .from(profile)
      .where(eq(profile.userId, userId))
      .limit(1);

    const requestedData = {
      account: userRow,
      profile: profileRow || null,
      requestedAt: new Date().toISOString(),
    };

    const [newRequest] = await db
      .insert(deletionRequest)
      .values({
        userId,
        reason: reason || null,
        requestedData,
      })
      .returning();

    return newRequest;
  }

  /**
   * Get the user's own deletion request.
   */
  static async getMyRequest(userId: string) {
    const [result] = await db
      .select()
      .from(deletionRequest)
      .where(eq(deletionRequest.userId, userId))
      .orderBy(desc(deletionRequest.createdAt))
      .limit(1);

    return result || null;
  }

  /**
   * Admin: list all deletion requests.
   */
  static async getAllRequests(options?: {
    limit?: number;
    offset?: number;
    status?: string;
  }) {
    const limit = options?.limit ?? 20;
    const offset = options?.offset ?? 0;

    const conditions = []; 
    if (options?.status) {
      conditions.push(eq(deletionRequest.status, options.status as any));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, totalResult] = await Promise.all([
      db
        .select({
          id: deletionRequest.id,
          userId: deletionRequest.userId,
          reason: deletionRequest.reason,
          status: deletionRequest.status,
          createdAt: deletionRequest.createdAt,
          updatedAt: deletionRequest.updatedAt,
          reviewedAt: deletionRequest.reviewedAt,
          reviewNotes: deletionRequest.reviewNotes,
          userName: user.name,
          userEmail: user.email,
          userRole: user.role,
        })
        .from(deletionRequest)
        .leftJoin(user, eq(user.id, deletionRequest.userId))
        .where(whereClause)
        .orderBy(desc(deletionRequest.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`COUNT(*)` })
        .from(deletionRequest)
        .where(whereClause),
    ]);

    const total = Number(totalResult[0]?.count ?? 0);

    return {
      requests: rows,
      total,
      limit,
      offset,
      hasMore: offset + limit < total,
    };
  }

  /**
   * Admin: get a single deletion request by ID.
   */
  static async getRequestById(requestId: string) {
    const [result] = await db
      .select({
        id: deletionRequest.id,
        userId: deletionRequest.userId,
        reason: deletionRequest.reason,
        requestedData: deletionRequest.requestedData,
        status: deletionRequest.status,
        reviewedBy: deletionRequest.reviewedBy,
        reviewNotes: deletionRequest.reviewNotes,
        reviewedAt: deletionRequest.reviewedAt,
        createdAt: deletionRequest.createdAt,
        updatedAt: deletionRequest.updatedAt,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role,
      })
      .from(deletionRequest)
      .leftJoin(user, eq(user.id, deletionRequest.userId))
      .where(eq(deletionRequest.id, requestId))
      .limit(1);

    return result || null;
  }

  /**
   * Admin: approve deletion — anonymizes user data permanently.
   * Personal data is replaced with anonymized values while retaining
   * the record for legal and audit compliance.
   */
  static async approveDeletion(requestId: string, adminId: string, reviewNotes?: string) {
    const [existing] = await db
      .select()
      .from(deletionRequest)
      .where(eq(deletionRequest.id, requestId))
      .limit(1);

    if (!existing) {
      throw new Error("Deletion request not found");
    }
    if (existing.status !== "pending") {
      throw new Error("Deletion request is already processed");
    }

    const anonymizedSuffix = `-deleted-${Date.now()}`;

    await db.transaction(async (tx) => {
      // Anonymize user record
      await tx
        .update(user)
        .set({
          name: "Deleted User",
          email: `deleted${anonymizedSuffix}@talkbuddys.com`,
          status: "banned",
          updatedAt: new Date(),
        })
        .where(eq(user.id, existing.userId));

      // Anonymize profile record
      await tx
        .update(profile)
        .set({
          bio: null,
          avatar: null,
          phone: null,
          address: null,
          city: null,
          country: null,
          gender: null,
          dob: null,
          tags: [],
          languages: [],
          interests: [],
          balance: 0,
          earningsTotal: 0,
          earningsPending: 0,
          isOnline: false,
          verified: false,
          verificationStatus: "rejected",
          updatedAt: new Date(),
        })
        .where(eq(profile.userId, existing.userId));

      // Mark deletion request as approved
      await tx
        .update(deletionRequest)
        .set({
          status: "approved",
          reviewedBy: adminId,
          reviewNotes: reviewNotes || null,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(deletionRequest.id, requestId));
    });

    logger.info(
      { requestId, userId: existing.userId, adminId },
      "Deletion request approved — user data anonymized",
    );

    const [updated] = await db
      .select()
      .from(deletionRequest)
      .where(eq(deletionRequest.id, requestId))
      .limit(1);

    return updated;
  }

  /**
   * Admin: reject a deletion request.
   */
  static async rejectDeletion(requestId: string, adminId: string, reviewNotes?: string) {
    const [existing] = await db
      .select()
      .from(deletionRequest)
      .where(eq(deletionRequest.id, requestId))
      .limit(1);

    if (!existing) {
      throw new Error("Deletion request not found");
    }
    if (existing.status !== "pending") {
      throw new Error("Deletion request is already processed");
    }

    const [updated] = await db
      .update(deletionRequest)
      .set({
        status: "rejected",
        reviewedBy: adminId,
        reviewNotes: reviewNotes || null,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(deletionRequest.id, requestId))
      .returning();

    return updated;
  }
}
