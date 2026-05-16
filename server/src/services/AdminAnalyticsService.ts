import { eq, and, gte, lte, desc, sql, count, sum, avg } from "drizzle-orm";
import { db } from "../lib/db.js";
import {
  user,
  profile,
  callSession,
  walletTransaction,
  review,
} from "../db/schema.js";

export class AdminAnalyticsService {
  /**
   * Key metrics for the admin dashboard overview cards.
   */
  static async getKeyMetrics() {
    const [userStats] = await db
      .select({
        totalUsers: count(),
        activeUsers: sql<number>`COUNT(*) FILTER (WHERE ${user.status} = 'active')`,
      })
      .from(user);

    const [companionStats] = await db
      .select({
        totalCompanions: count(),
        onlineCompanions: sql<number>`COUNT(*) FILTER (WHERE ${profile.isOnline} = true)`,
      })
      .from(user)
      .innerJoin(profile, eq(user.id, profile.userId))
      .where(eq(user.role, "companion"));

    const [sessionStats] = await db
      .select({
        totalSessions: count(),
        avgDuration: avg(callSession.duration),
        activeSessions: sql<number>`COUNT(*) FILTER (WHERE ${callSession.state} = 'active')`,
      })
      .from(callSession);

    const [revenueStats] = await db
      .select({
        totalRevenue: sql<number>`COALESCE(SUM(${walletTransaction.amountInr}) FILTER (WHERE ${walletTransaction.type} = 'credit_purchase' AND ${walletTransaction.status} = 'success'), 0)`,
      })
      .from(walletTransaction);

    return {
      totalUsers: userStats?.totalUsers || 0,
      activeUsers: userStats?.activeUsers || 0,
      totalCompanions: companionStats?.totalCompanions || 0,
      onlineCompanions: companionStats?.onlineCompanions || 0,
      totalSessions: sessionStats?.totalSessions || 0,
      activeSessions: sessionStats?.activeSessions || 0,
      avgSessionDuration: Math.round(Number(sessionStats?.avgDuration || 0)),
      totalRevenue: Number(revenueStats?.totalRevenue || 0),
    };
  }

  /**
   * User registration growth over time.
   */
  static async getUserGrowth(period: "day" | "week" | "month" = "month", days = 30) {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    let dateFormat: string;
    switch (period) {
      case "day":
        dateFormat = "YYYY-MM-DD";
        break;
      case "week":
        dateFormat = "IYYY-IW";
        break;
      case "month":
        dateFormat = "YYYY-MM";
        break;
    }

    const growth = await db
      .select({
        period: sql<string>`TO_CHAR(${user.createdAt}, ${dateFormat})`,
        count: count(),
      })
      .from(user)
      .where(gte(user.createdAt, startDate))
      .groupBy(sql`TO_CHAR(${user.createdAt}, ${dateFormat})`)
      .orderBy(sql`TO_CHAR(${user.createdAt}, ${dateFormat})`);

    return growth;
  }

  /**
   * Session analytics — sessions over time, duration distribution, peak hours.
   */
  static async getSessionAnalytics(days = 30) {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // Sessions over time
    const sessionsOverTime = await db
      .select({
        date: sql<string>`TO_CHAR(${callSession.startTime}, 'YYYY-MM-DD')`,
        count: count(),
        avgDuration: avg(callSession.duration),
        totalRevenue: sum(callSession.cost),
      })
      .from(callSession)
      .where(gte(callSession.startTime, startDate))
      .groupBy(sql`TO_CHAR(${callSession.startTime}, 'YYYY-MM-DD')`)
      .orderBy(sql`TO_CHAR(${callSession.startTime}, 'YYYY-MM-DD')`);

    // Peak hours (hour of day distribution)
    const peakHours = await db
      .select({
        hour: sql<number>`EXTRACT(HOUR FROM ${callSession.startTime})`,
        dayOfWeek: sql<number>`EXTRACT(DOW FROM ${callSession.startTime})`,
        count: count(),
      })
      .from(callSession)
      .where(gte(callSession.startTime, startDate))
      .groupBy(
        sql`EXTRACT(HOUR FROM ${callSession.startTime})`,
        sql`EXTRACT(DOW FROM ${callSession.startTime})`,
      )
      .orderBy(
        sql`EXTRACT(DOW FROM ${callSession.startTime})`,
        sql`EXTRACT(HOUR FROM ${callSession.startTime})`,
      );

    // Duration distribution (buckets)
    const durationDistribution = await db
      .select({
        bucket: sql<string>`
          CASE
            WHEN ${callSession.duration} < 60 THEN '< 1 min'
            WHEN ${callSession.duration} < 300 THEN '1-5 min'
            WHEN ${callSession.duration} < 900 THEN '5-15 min'
            WHEN ${callSession.duration} < 1800 THEN '15-30 min'
            WHEN ${callSession.duration} < 3600 THEN '30-60 min'
            ELSE '60+ min'
          END`,
        count: count(),
      })
      .from(callSession)
      .where(
        and(
          gte(callSession.startTime, startDate),
          eq(callSession.state, "ended"),
        ),
      )
      .groupBy(sql`
        CASE
          WHEN ${callSession.duration} < 60 THEN '< 1 min'
          WHEN ${callSession.duration} < 300 THEN '1-5 min'
          WHEN ${callSession.duration} < 900 THEN '5-15 min'
          WHEN ${callSession.duration} < 1800 THEN '15-30 min'
          WHEN ${callSession.duration} < 3600 THEN '30-60 min'
          ELSE '60+ min'
        END`);

    // Call type distribution
    const callTypeDistribution = await db
      .select({
        callType: callSession.callType,
        count: count(),
      })
      .from(callSession)
      .where(gte(callSession.startTime, startDate))
      .groupBy(callSession.callType);

    return {
      sessionsOverTime,
      peakHours,
      durationDistribution,
      callTypeDistribution,
    };
  }

  /**
   * Revenue analytics over time.
   */
  static async getRevenueAnalytics(days = 30) {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const revenueOverTime = await db
      .select({
        date: sql<string>`TO_CHAR(${walletTransaction.createdAt}, 'YYYY-MM-DD')`,
        revenue: sql<number>`COALESCE(SUM(${walletTransaction.amountInr}) FILTER (WHERE ${walletTransaction.type} = 'credit_purchase' AND ${walletTransaction.status} = 'success'), 0)`,
        transactions: count(),
      })
      .from(walletTransaction)
      .where(gte(walletTransaction.createdAt, startDate))
      .groupBy(sql`TO_CHAR(${walletTransaction.createdAt}, 'YYYY-MM-DD')`)
      .orderBy(sql`TO_CHAR(${walletTransaction.createdAt}, 'YYYY-MM-DD')`);

    // Revenue by type
    const revenueByType = await db
      .select({
        type: walletTransaction.type,
        total: sum(walletTransaction.amountInr),
        count: count(),
      })
      .from(walletTransaction)
      .where(
        and(
          gte(walletTransaction.createdAt, startDate),
          eq(walletTransaction.status, "success"),
        ),
      )
      .groupBy(walletTransaction.type);

    return {
      revenueOverTime,
      revenueByType,
    };
  }

  /**
   * Geographic distribution of users.
   */
  static async getGeographicDistribution() {
    const distribution = await db
      .select({
        country: profile.country,
        city: profile.city,
        count: count(),
      })
      .from(profile)
      .where(sql`${profile.country} IS NOT NULL`)
      .groupBy(profile.country, profile.city)
      .orderBy(desc(count()));

    return distribution;
  }

  /**
   * Companion leaderboard by various metrics.
   */
  static async getCompanionLeaderboard(
    metric: "rating" | "sessions" | "earnings" = "rating",
    limit = 10,
  ) {
    switch (metric) {
      case "rating":
        return db
          .select({
            id: user.id,
            name: user.name,
            avatar: profile.avatar,
            rating: profile.rating,
            reviewCount: profile.reviewCount,
            earningsTotal: profile.earningsTotal,
          })
          .from(user)
          .innerJoin(profile, eq(user.id, profile.userId))
          .where(eq(user.role, "companion"))
          .orderBy(desc(profile.rating))
          .limit(limit);

      case "sessions": {
        const result = await db
          .select({
            id: user.id,
            name: user.name,
            avatar: profile.avatar,
            sessionCount: count(callSession.id),
            rating: profile.rating,
          })
          .from(user)
          .innerJoin(profile, eq(user.id, profile.userId))
          .leftJoin(callSession, eq(user.id, callSession.calleeId))
          .where(eq(user.role, "companion"))
          .groupBy(user.id, user.name, profile.avatar, profile.rating)
          .orderBy(desc(count(callSession.id)))
          .limit(limit);
        return result;
      }

      case "earnings":
        return db
          .select({
            id: user.id,
            name: user.name,
            avatar: profile.avatar,
            earningsTotal: profile.earningsTotal,
            rating: profile.rating,
          })
          .from(user)
          .innerJoin(profile, eq(user.id, profile.userId))
          .where(eq(user.role, "companion"))
          .orderBy(desc(profile.earningsTotal))
          .limit(limit);
    }
  }

  /**
   * User retention analysis.
   */
  static async getRetentionAnalysis(days = 30) {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // New users in period
    const [newUsers] = await db
      .select({ count: count() })
      .from(user)
      .where(gte(user.createdAt, startDate));

    // Users who had sessions in period (active)
    const [activeSessionUsers] = await db
      .select({
        count: sql<number>`COUNT(DISTINCT ${callSession.callerId})`,
      })
      .from(callSession)
      .where(gte(callSession.startTime, startDate));

    // Users who made transactions in period
    const [transactingUsers] = await db
      .select({
        count: sql<number>`COUNT(DISTINCT ${walletTransaction.userId})`,
      })
      .from(walletTransaction)
      .where(gte(walletTransaction.createdAt, startDate));

    const [totalUsers] = await db.select({ count: count() }).from(user);

    return {
      totalUsers: totalUsers?.count || 0,
      newUsers: newUsers?.count || 0,
      activeSessionUsers: Number(activeSessionUsers?.count || 0),
      transactingUsers: Number(transactingUsers?.count || 0),
      retentionRate:
        totalUsers?.count
          ? (Number(activeSessionUsers?.count || 0) / totalUsers.count) * 100
          : 0,
    };
  }
}
