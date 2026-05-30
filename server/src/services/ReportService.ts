import { eq, desc, and, sql } from "drizzle-orm";
import { db } from "../lib/db.js";
import { report, user, profile } from "../db/schema.js";
import { alias } from "drizzle-orm/pg-core";

const reporterUser = alias(user, "reporter_user");
const reportedUser = alias(user, "reported_user");
const reportedProfile = alias(profile, "reported_profile");
const resolverUser = alias(user, "resolver_user");

export class ReportService {
  static async createReport(
    reporterId: string,
    reportedUserId: string,
    reason: string,
    description?: string,
    callSessionId?: string,
  ) {
    if (reporterId === reportedUserId) {
      throw new Error("You cannot report yourself");
    }

    const [newReport] = await db
      .insert(report)
      .values({
        reporterId,
        reportedUserId,
        reason,
        description: description || null,
        callSessionId: callSessionId || null,
      })
      .returning();

    return newReport;
  }

  static async getMyReports(
    userId: string,
    options?: { limit?: number; offset?: number },
  ) {
    const limit = options?.limit ?? 20;
    const offset = options?.offset ?? 0;

    const [rows, totalResult] = await Promise.all([
      db
        .select({
          id: report.id,
          reason: report.reason,
          description: report.description,
          status: report.status,
          callSessionId: report.callSessionId,
          createdAt: report.createdAt,
          updatedAt: report.updatedAt,
          resolvedAt: report.resolvedAt,
          reportedUserId: report.reportedUserId,
          reportedUserName: user.name,
          reportedUserAvatar: profile.avatar,
        })
        .from(report)
        .leftJoin(user, eq(user.id, report.reportedUserId))
        .leftJoin(profile, eq(profile.userId, report.reportedUserId))
        .where(eq(report.reporterId, userId))
        .orderBy(desc(report.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`COUNT(*)` })
        .from(report)
        .where(eq(report.reporterId, userId)),
    ]);

    const total = Number(totalResult[0]?.count ?? 0);

    return {
      reports: rows,
      total,
      limit,
      offset,
      hasMore: offset + limit < total,
    };
  }

  static async getAllReports(
    options?: {
      limit?: number;
      offset?: number;
      status?: string;
    },
  ) {
    const limit = options?.limit ?? 20;
    const offset = options?.offset ?? 0;
    const statusFilter = options?.status;

    const conditions = [];
    if (statusFilter) {
      conditions.push(eq(report.status, statusFilter as any));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, totalResult] = await Promise.all([
      db
        .select({
          id: report.id,
          reason: report.reason,
          description: report.description,
          status: report.status,
          callSessionId: report.callSessionId,
          createdAt: report.createdAt,
          updatedAt: report.updatedAt,
          resolvedAt: report.resolvedAt,
          reporterId: report.reporterId,
          reporterName: reporterUser.name,
          reporterEmail: reporterUser.email,
          reportedUserId: report.reportedUserId,
          reportedUserName: reportedUser.name,
          reportedUserEmail: reportedUser.email,
          reportedUserAvatar: reportedProfile.avatar,
        })
        .from(report)
        .leftJoin(reporterUser, eq(reporterUser.id, report.reporterId))
        .leftJoin(reportedUser, eq(reportedUser.id, report.reportedUserId))
        .leftJoin(reportedProfile, eq(reportedProfile.userId, report.reportedUserId))
        .where(whereClause)
        .orderBy(desc(report.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`COUNT(*)` })
        .from(report)
        .where(whereClause),
    ]);

    const total = Number(totalResult[0]?.count ?? 0);

    return {
      reports: rows,
      total,
      limit,
      offset,
      hasMore: offset + limit < total,
    };
  }

  static async getReportById(reportId: string) {
    const [result] = await db
      .select({
        id: report.id,
        reason: report.reason,
        description: report.description,
        status: report.status,
        callSessionId: report.callSessionId,
        createdAt: report.createdAt,
        updatedAt: report.updatedAt,
        resolvedAt: report.resolvedAt,
        reporterId: report.reporterId,
        reporterName: reporterUser.name,
        reporterEmail: reporterUser.email,
        reportedUserId: report.reportedUserId,
        reportedUserName: reportedUser.name,
        reportedUserEmail: reportedUser.email,
        reportedUserAvatar: reportedProfile.avatar,
        reportedUserBio: reportedProfile.bio,
        reportedUserGender: reportedProfile.gender,
        reportedUserCountry: reportedProfile.country,
        resolvedByName: resolverUser.name,
      })
      .from(report)
      .leftJoin(reporterUser, eq(reporterUser.id, report.reporterId))
      .leftJoin(reportedUser, eq(reportedUser.id, report.reportedUserId))
      .leftJoin(reportedProfile, eq(reportedProfile.userId, report.reportedUserId))
      .leftJoin(resolverUser, eq(resolverUser.id, report.resolvedBy))
      .where(eq(report.id, reportId))
      .limit(1);

    return result || null;
  }

  static async resolveReport(reportId: string, adminId: string) {
    const [existing] = await db
      .select()
      .from(report)
      .where(eq(report.id, reportId))
      .limit(1);

    if (!existing) {
      throw new Error("Report not found");
    }
    if (existing.status !== "pending") {
      throw new Error("Report is already resolved or dismissed");
    }

    const [updated] = await db
      .update(report)
      .set({
        status: "resolved",
        resolvedBy: adminId,
        resolvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(report.id, reportId))
      .returning();

    return updated;
  }

  static async dismissReport(reportId: string, adminId: string) {
    const [existing] = await db
      .select()
      .from(report)
      .where(eq(report.id, reportId))
      .limit(1);

    if (!existing) {
      throw new Error("Report not found");
    }
    if (existing.status !== "pending") {
      throw new Error("Report is already resolved or dismissed");
    }

    const [updated] = await db
      .update(report)
      .set({
        status: "dismissed",
        resolvedBy: adminId,
        resolvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(report.id, reportId))
      .returning();

    return updated;
  }
}
