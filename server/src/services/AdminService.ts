import { eq, and, or, like, desc, asc, sql, count, sum, avg, gte, lte, inArray } from "drizzle-orm";
import { db } from "../lib/db.js";
import {
  user,
  profile,
  callSession,
  transaction,
  walletTransaction,
  wallet,
  review,
  auditLog,
  verificationDocument,
  payout,
  adminSettings,
} from "../db/schema.js";
import { logger } from "../lib/logger.js";
import { NotificationService } from "./NotificationService.js";
import { EmailService } from "./EmailService.js";
import {
  DEFAULT_VIDEO_CALL_RATE,
  DEFAULT_VOICE_CALL_RATE,
} from "../constants/callRates.js";

// ─── Types ──────────────────────────────────────────────────────

export interface ListUsersFilters {
  search?: string;
  role?: string;
  status?: string;
  limit?: number;
  offset?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface ListCompanionsFilters {
  search?: string;
  verificationStatus?: string;
  minRating?: number;
  maxRating?: number;
  limit?: number;
  offset?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface TransactionFilters {
  userId?: string;
  type?: string;
  status?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

// ─── AdminService ───────────────────────────────────────────────

export class AdminService {
  // ─── User Management ────────────────────────────────────────

  static async listUsers(filters: ListUsersFilters) {
    const conditions: any[] = [];

    if (filters.search) {
      const searchTerm = `%${filters.search}%`;
      conditions.push(
        or(like(user.name, searchTerm), like(user.email, searchTerm)),
      );
    }

    if (filters.role) {
      conditions.push(eq(user.role, filters.role as any));
    }

    if (filters.status) {
      conditions.push(eq(user.status, filters.status as any));
    }

    const limit = filters.limit || 20;
    const offset = filters.offset || 0;

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [users, totalResult] = await Promise.all([
      db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          avatar: profile.avatar,
          role: user.role,
          status: user.status,
          emailVerified: user.emailVerified,
          createdAt: user.createdAt,
          verified: profile.verified,
          verificationStatus: profile.verificationStatus,
          isOnline: profile.isOnline,
          balance: profile.balance,
          country: profile.country,
        })
        .from(user)
        .leftJoin(profile, eq(user.id, profile.userId))
        .where(whereClause)
        .orderBy(
          filters.sortOrder === "asc" ? asc(user.createdAt) : desc(user.createdAt),
        )
        .limit(limit)
        .offset(offset),
      db
        .select({ count: count() })
        .from(user)
        .where(whereClause),
    ]);

    return {
      users,
      total: totalResult[0]?.count || 0,
      limit,
      offset,
      hasMore: offset + limit < (totalResult[0]?.count || 0),
    };
  }

  static async getUserDetail(userId: string) {
    const [userRow] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        avatar: profile.avatar,
        role: user.role,
        status: user.status,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        bio: profile.bio,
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

    if (!userRow) return null;

    // Get recent sessions
    const sessions = await db
      .select()
      .from(callSession)
      .where(
        or(eq(callSession.callerId, userId), eq(callSession.calleeId, userId)),
      )
      .orderBy(desc(callSession.startTime))
      .limit(20);

    // Get recent transactions
    const transactions = await db
      .select()
      .from(walletTransaction)
      .where(eq(walletTransaction.userId, userId))
      .orderBy(desc(walletTransaction.createdAt))
      .limit(20);

    // Get activity log
    const activity = await db
      .select()
      .from(auditLog)
      .where(eq(auditLog.targetId, userId))
      .orderBy(desc(auditLog.createdAt))
      .limit(20);

    return {
      ...userRow,
      priceVoice: DEFAULT_VOICE_CALL_RATE,
      priceVideo: DEFAULT_VIDEO_CALL_RATE,
      sessions,
      transactions,
      activity,
    };
  }

  static async banUser(userId: string, adminId: string, reason?: string) {
    await db
      .update(user)
      .set({ status: "banned", updatedAt: new Date() })
      .where(eq(user.id, userId));

    await this.createAuditLog(adminId, "user_ban", "user", userId, { reason });
    logger.info({ userId, adminId, reason }, "User banned");
  }

  static async unbanUser(userId: string, adminId: string) {
    await db
      .update(user)
      .set({ status: "active", updatedAt: new Date() })
      .where(eq(user.id, userId));

    await this.createAuditLog(adminId, "user_unban", "user", userId);
    logger.info({ userId, adminId }, "User unbanned");
  }

  static async suspendUser(userId: string, adminId: string, reason?: string) {
    await db
      .update(user)
      .set({ status: "suspended", updatedAt: new Date() })
      .where(eq(user.id, userId));

    await this.createAuditLog(adminId, "user_suspend", "user", userId, { reason });
    logger.info({ userId, adminId, reason }, "User suspended");
  }

  static async assignRole(userId: string, adminId: string, newRole: string) {
    await db
      .update(user)
      .set({ role: newRole as any, updatedAt: new Date() })
      .where(eq(user.id, userId));

    await this.createAuditLog(adminId, "role_assign", "user", userId, { newRole });
    logger.info({ userId, adminId, newRole }, "User role assigned");
  }

  // ─── Companion Management ──────────────────────────────────

  static async listCompanions(filters: ListCompanionsFilters) {
    const conditions: any[] = [eq(user.role, "companion")];

    if (filters.search) {
      const searchTerm = `%${filters.search}%`;
      conditions.push(
        or(like(user.name, searchTerm), like(user.email, searchTerm)),
      );
    }

    if (filters.verificationStatus) {
      conditions.push(
        eq(profile.verificationStatus, filters.verificationStatus as any),
      );
    }

    if (filters.minRating) {
      conditions.push(gte(profile.rating, filters.minRating));
    }

    if (filters.maxRating) {
      conditions.push(lte(profile.rating, filters.maxRating));
    }

    const limit = filters.limit || 20;
    const offset = filters.offset || 0;

    const whereClause = and(...conditions);

    const [companions, totalResult] = await Promise.all([
      db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          avatar: profile.avatar,
          status: user.status,
          createdAt: user.createdAt,
          bio: profile.bio,
          rating: profile.rating,
          reviewCount: profile.reviewCount,
          verified: profile.verified,
          verificationStatus: profile.verificationStatus,
          priceVoice: profile.priceVoice,
          priceVideo: profile.priceVideo,
          earningsTotal: profile.earningsTotal,
          earningsPending: profile.earningsPending,
          isOnline: profile.isOnline,
          languages: profile.languages,
          country: profile.country,
        })
        .from(user)
        .innerJoin(profile, eq(user.id, profile.userId))
        .where(whereClause)
        .orderBy(desc(user.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: count() })
        .from(user)
        .innerJoin(profile, eq(user.id, profile.userId))
        .where(whereClause),
    ]);

    return {
      companions: companions.map((companion) => ({
        ...companion,
        priceVoice: DEFAULT_VOICE_CALL_RATE,
        priceVideo: DEFAULT_VIDEO_CALL_RATE,
      })),
      total: totalResult[0]?.count || 0,
      limit,
      offset,
      hasMore: offset + limit < (totalResult[0]?.count || 0),
    };
  }

  static async getCompanionMetrics(companionId: string) {
    const [sessionStats] = await db
      .select({
        totalSessions: count(),
        completedSessions: sql<number>`COUNT(*) FILTER (WHERE ${callSession.state} = 'ended')`,
        avgDuration: avg(callSession.duration),
        totalRevenue: sum(callSession.cost),
      })
      .from(callSession)
      .where(eq(callSession.calleeId, companionId));

    const [reviewStats] = await db
      .select({
        avgRating: avg(review.rating),
        totalReviews: count(),
      })
      .from(review)
      .where(eq(review.targetId, companionId));

    const [payoutStats] = await db
      .select({
        totalPaid: sql<number>`COALESCE(SUM(${payout.amount}) FILTER (WHERE ${payout.status} = 'completed'), 0)`,
        pendingPayout: sql<number>`COALESCE(SUM(${payout.amount}) FILTER (WHERE ${payout.status} = 'pending'), 0)`,
      })
      .from(payout)
      .where(eq(payout.companionId, companionId));

    return {
      totalSessions: sessionStats?.totalSessions || 0,
      completedSessions: sessionStats?.completedSessions || 0,
      completionRate:
        sessionStats?.totalSessions
          ? ((sessionStats.completedSessions || 0) / sessionStats.totalSessions) * 100
          : 0,
      avgDuration: Math.round(Number(sessionStats?.avgDuration || 0)),
      totalRevenue: Number(sessionStats?.totalRevenue || 0),
      avgRating: Number(reviewStats?.avgRating || 0),
      totalReviews: reviewStats?.totalReviews || 0,
      totalPaid: payoutStats?.totalPaid || 0,
      pendingPayout: payoutStats?.pendingPayout || 0,
    };
  }

  // ─── Verification ──────────────────────────────────────────

  static async getPendingVerifications(limit = 20, offset = 0) {
    const docs = await db
      .select({
        id: verificationDocument.id,
        userId: verificationDocument.userId,
        documentType: verificationDocument.documentType,
        documentUrl: verificationDocument.documentUrl,
        status: verificationDocument.status,
        createdAt: verificationDocument.createdAt,
        userName: user.name,
        userEmail: user.email,
        userAvatar: profile.avatar,
      })
      .from(verificationDocument)
      .innerJoin(user, eq(verificationDocument.userId, user.id))
      .leftJoin(profile, eq(user.id, profile.userId))
      .where(eq(verificationDocument.status, "pending"))
      .orderBy(asc(verificationDocument.createdAt))
      .limit(limit)
      .offset(offset);

    const [totalResult] = await db
      .select({ count: count() })
      .from(verificationDocument)
      .where(eq(verificationDocument.status, "pending"));

    return {
      documents: docs,
      total: totalResult?.count || 0,
    };
  }

  static async reviewVerificationDoc(
    docId: string,
    adminId: string,
    status: "approved" | "rejected",
    notes?: string,
  ) {
    await db
      .update(verificationDocument)
      .set({
        status,
        reviewedBy: adminId,
        reviewNotes: notes || null,
        updatedAt: new Date(),
      })
      .where(eq(verificationDocument.id, docId));

    // Get the document to find the user
    const [doc] = await db
      .select({ 
        userId: verificationDocument.userId,
        userName: user.name,
        userEmail: user.email
      })
      .from(verificationDocument)
      .innerJoin(user, eq(verificationDocument.userId, user.id))
      .where(eq(verificationDocument.id, docId));

    if (doc) {
      // Check if all documents for this user are approved
      const [pendingDocs] = await db
        .select({ count: count() })
        .from(verificationDocument)
        .where(
          and(
            eq(verificationDocument.userId, doc.userId),
            eq(verificationDocument.status, "pending"),
          ),
        );

      if (status === "approved" && (pendingDocs?.count || 0) === 0) {
        // All docs approved — mark profile as verified
        await db
          .update(profile)
          .set({
            verified: true,
            verificationStatus: "approved",
            updatedAt: new Date(),
          })
          .where(eq(profile.userId, doc.userId));

        NotificationService.sendToUser(doc.userId, {
          type: "verification_approved",
          title: "Profile Verified!",
          body: "Your documents have been approved. You are now a verified companion.",
        });

        // Send approval email
        EmailService.sendCompanionApprovalEmail({
          to: doc.userEmail,
          user: { name: doc.userName },
        }).catch(err => logger.error({ err, userId: doc.userId }, "Failed to send companion approval email"));
        
      } else if (status === "rejected") {
        await db
          .update(profile)
          .set({
            verificationStatus: "rejected",
            updatedAt: new Date(),
          })
          .where(eq(profile.userId, doc.userId));

        NotificationService.sendToUser(doc.userId, {
          type: "verification_rejected",
          title: "Verification Update",
          body: "Your verification documents were not approved. Please review and resubmit.",
        });
      }
    }

    await this.createAuditLog(adminId, `verify_${status}`, "verification_document", docId, { notes });
  }

  static async getVerificationHistory(userId: string) {
    return db
      .select({
        id: verificationDocument.id,
        documentType: verificationDocument.documentType,
        documentUrl: verificationDocument.documentUrl,
        status: verificationDocument.status,
        reviewedBy: verificationDocument.reviewedBy,
        reviewNotes: verificationDocument.reviewNotes,
        expiresAt: verificationDocument.expiresAt,
        createdAt: verificationDocument.createdAt,
        updatedAt: verificationDocument.updatedAt,
      })
      .from(verificationDocument)
      .where(eq(verificationDocument.userId, userId))
      .orderBy(desc(verificationDocument.createdAt));
  }

  // ─── Revenue ───────────────────────────────────────────────

  static async getRevenueOverview(period: "day" | "week" | "month" | "year" = "month") {
    const now = new Date();
    let startDate: Date;

    switch (period) {
      case "day":
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case "week":
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case "month":
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case "year":
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
    }

    const [revenue] = await db
      .select({
        totalRevenue: sql<number>`COALESCE(SUM(${walletTransaction.amountInr}) FILTER (WHERE ${walletTransaction.type} = 'credit_purchase' AND ${walletTransaction.status} = 'success'), 0)`,
        totalTransactions: count(),
        totalCredits: sql<number>`COALESCE(SUM(${walletTransaction.credits}) FILTER (WHERE ${walletTransaction.status} = 'success'), 0)`,
      })
      .from(walletTransaction)
      .where(gte(walletTransaction.createdAt, startDate));

    const [previousPeriodRevenue] = await db
      .select({
        totalRevenue: sql<number>`COALESCE(SUM(${walletTransaction.amountInr}) FILTER (WHERE ${walletTransaction.type} = 'credit_purchase' AND ${walletTransaction.status} = 'success'), 0)`,
      })
      .from(walletTransaction)
      .where(
        and(
          gte(walletTransaction.createdAt, new Date(startDate.getTime() - (now.getTime() - startDate.getTime()))),
          lte(walletTransaction.createdAt, startDate),
        ),
      );

    const currentRev = Number(revenue?.totalRevenue || 0);
    const prevRev = Number(previousPeriodRevenue?.totalRevenue || 0);
    const growthPercent = prevRev > 0 ? ((currentRev - prevRev) / prevRev) * 100 : 0;

    return {
      totalRevenue: currentRev,
      totalTransactions: revenue?.totalTransactions || 0,
      totalCredits: Number(revenue?.totalCredits || 0),
      growthPercent: Math.round(growthPercent * 10) / 10,
      period,
    };
  }

  static async getTransactionHistory(filters: TransactionFilters) {
    const conditions: any[] = [];

    if (filters.userId) {
      conditions.push(eq(walletTransaction.userId, filters.userId));
    }
    if (filters.type) {
      conditions.push(eq(walletTransaction.type, filters.type as any));
    }
    if (filters.status) {
      conditions.push(eq(walletTransaction.status, filters.status as any));
    }
    if (filters.from) {
      conditions.push(gte(walletTransaction.createdAt, new Date(filters.from)));
    }
    if (filters.to) {
      conditions.push(lte(walletTransaction.createdAt, new Date(filters.to)));
    }

    const limit = filters.limit || 20;
    const offset = filters.offset || 0;
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [transactions, totalResult] = await Promise.all([
      db
        .select({
          id: walletTransaction.id,
          userId: walletTransaction.userId,
          amountInr: walletTransaction.amountInr,
          credits: walletTransaction.credits,
          type: walletTransaction.type,
          status: walletTransaction.status,
          description: walletTransaction.description,
          createdAt: walletTransaction.createdAt,
          userName: user.name,
          userEmail: user.email,
        })
        .from(walletTransaction)
        .innerJoin(user, eq(walletTransaction.userId, user.id))
        .where(whereClause)
        .orderBy(desc(walletTransaction.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: count() })
        .from(walletTransaction)
        .where(whereClause),
    ]);

    return {
      transactions,
      total: totalResult[0]?.count || 0,
      limit,
      offset,
      hasMore: offset + limit < (totalResult[0]?.count || 0),
    };
  }

  // ─── Payouts ───────────────────────────────────────────────

  static async listPayouts(status?: string, limit = 20, offset = 0) {
    const conditions: any[] = [];
    if (status) {
      conditions.push(eq(payout.status, status as any));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [payouts, totalResult] = await Promise.all([
      db
        .select({
          id: payout.id,
          companionId: payout.companionId,
          amount: payout.amount,
          status: payout.status,
          paymentMethod: payout.paymentMethod,
          paymentDetails: payout.paymentDetails,
          processedAt: payout.processedAt,
          referenceId: payout.referenceId,
          rejectionReason: payout.rejectionReason,
          createdAt: payout.createdAt,
          companionName: user.name,
          companionEmail: user.email,
        })
        .from(payout)
        .innerJoin(user, eq(payout.companionId, user.id))
        .where(whereClause)
        .orderBy(desc(payout.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: count() })
        .from(payout)
        .where(whereClause),
    ]);

    return {
      payouts,
      total: totalResult[0]?.count || 0,
      limit,
      offset,
      hasMore: offset + limit < (totalResult[0]?.count || 0),
    };
  }

  static async processPayout(payoutId: string, adminId: string) {
    await db
      .update(payout)
      .set({
        status: "processing",
        processedBy: adminId,
        processedAt: new Date(),
      })
      .where(eq(payout.id, payoutId));

    await this.createAuditLog(adminId, "payout_process", "payout", payoutId);
  }

  static async completePayout(payoutId: string, adminId: string, referenceId?: string) {
    await db
      .update(payout)
      .set({
        status: "completed",
        processedBy: adminId,
        processedAt: new Date(),
        referenceId: referenceId || null,
      })
      .where(eq(payout.id, payoutId));

    await this.createAuditLog(adminId, "payout_complete", "payout", payoutId);
  }

  static async rejectPayout(payoutId: string, adminId: string, reason?: string) {
    const [existing] = await db
      .select()
      .from(payout)
      .where(eq(payout.id, payoutId))
      .limit(1);

    if (!existing) throw new Error("Payout not found");
    if (existing.status !== "pending") throw new Error("Only pending payouts can be rejected");

    await db
      .update(payout)
      .set({
        status: "failed",
        processedBy: adminId,
        processedAt: new Date(),
        rejectionReason: reason || null,
      })
      .where(eq(payout.id, payoutId));

    const [userProfile] = await db
      .select()
      .from(profile)
      .where(eq(profile.userId, existing.companionId))
      .limit(1);

    if (userProfile) {
      await db
        .update(profile)
        .set({
          earningsPending: sql`COALESCE(${profile.earningsPending}, 0) + ${existing.amount}`,
          updatedAt: new Date(),
        })
        .where(eq(profile.userId, existing.companionId));
    }

    await this.createAuditLog(adminId, "payout_reject", "payout", payoutId);
  }

  static async getCompanionPayouts(companionId: string, limit = 20, offset = 0) {
    const [payouts, totalResult] = await Promise.all([
      db
        .select()
        .from(payout)
        .where(eq(payout.companionId, companionId))
        .orderBy(desc(payout.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: count() })
        .from(payout)
        .where(eq(payout.companionId, companionId)),
    ]);

    return {
      payouts,
      total: totalResult[0]?.count || 0,
      limit,
      offset,
      hasMore: offset + limit < (totalResult[0]?.count || 0),
    };
  }

  // ─── Settings ──────────────────────────────────────────────

  static async getSettings() {
    return db.select().from(adminSettings).orderBy(asc(adminSettings.key));
  }

  static async updateSetting(key: string, value: any, adminId: string) {
    await db
      .insert(adminSettings)
      .values({ key, value, updatedBy: adminId })
      .onConflictDoUpdate({
        target: adminSettings.key,
        set: { value, updatedBy: adminId, updatedAt: new Date() },
      });

    await this.createAuditLog(adminId, "setting_update", "admin_settings", key, { value });
  }

  // ─── Audit Log ─────────────────────────────────────────────

  static async createAuditLog(
    adminId: string,
    action: string,
    targetType: string,
    targetId?: string | null,
    details?: any,
  ) {
    try {
      await db.insert(auditLog).values({
        adminId,
        action,
        targetType,
        targetId: targetId || null,
        details: details || null,
      });
    } catch (error) {
      logger.error({ error, action, targetType }, "Failed to create audit log");
    }
  }

  static async getAuditLogs(limit = 50, offset = 0, targetId?: string) {
    const conditions: any[] = [];
    if (targetId) {
      conditions.push(eq(auditLog.targetId, targetId));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    return db
      .select({
        id: auditLog.id,
        adminId: auditLog.adminId,
        action: auditLog.action,
        targetType: auditLog.targetType,
        targetId: auditLog.targetId,
        details: auditLog.details,
        ipAddress: auditLog.ipAddress,
        createdAt: auditLog.createdAt,
        adminName: user.name,
      })
      .from(auditLog)
      .innerJoin(user, eq(auditLog.adminId, user.id))
      .where(whereClause)
      .orderBy(desc(auditLog.createdAt))
      .limit(limit)
      .offset(offset);
  }
}
