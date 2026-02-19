import { sql, count, desc } from "drizzle-orm";
import { db } from "../lib/db.js";
import { user, profile, callSession } from "../db/schema.js";
import { redisClient } from "../lib/redis.js";
import { PresenceService } from "./PresenceService.js";
import { logger } from "../lib/logger.js";

// In-memory error log buffer (last 100 errors)
const errorBuffer: Array<{
  id: string;
  level: string;
  message: string;
  stack?: string;
  timestamp: string;
}> = [];

const MAX_ERROR_BUFFER = 100;
let errorIdCounter = 0;

/**
 * Call this from error handler middleware to track errors.
 */
export function recordError(level: string, message: string, stack?: string) {
  errorIdCounter++;
  errorBuffer.push({
    id: String(errorIdCounter),
    level,
    message,
    stack,
    timestamp: new Date().toISOString(),
  });
  if (errorBuffer.length > MAX_ERROR_BUFFER) {
    errorBuffer.shift();
  }
}

// In-memory API response time tracker
const responseTimeBuckets: Array<{ timestamp: number; duration: number; path: string; status: number }> = [];
const MAX_RESPONSE_BUCKETS = 1000;

export function recordResponseTime(path: string, duration: number, status: number) {
  responseTimeBuckets.push({ timestamp: Date.now(), duration, path, status });
  if (responseTimeBuckets.length > MAX_RESPONSE_BUCKETS) {
    responseTimeBuckets.shift();
  }
}

export class MonitoringService {
  /**
   * Get real-time active user and companion counts.
   */
  static async getRealtimeStats() {
    const connectedClients = PresenceService.getConnectedClientCount();

    // Count online users from profile table
    const [onlineStats] = await db
      .select({
        onlineUsers: sql<number>`COUNT(*) FILTER (WHERE ${user.role} = 'user' AND ${profile.isOnline} = true)`,
        onlineCompanions: sql<number>`COUNT(*) FILTER (WHERE ${user.role} = 'companion' AND ${profile.isOnline} = true)`,
      })
      .from(user)
      .innerJoin(profile, sql`${user.id} = ${profile.userId}`);

    // Active sessions
    const [activeSessions] = await db
      .select({ count: count() })
      .from(callSession)
      .where(sql`${callSession.state} = 'active'`);

    return {
      connectedClients,
      onlineUsers: Number(onlineStats?.onlineUsers || 0),
      onlineCompanions: Number(onlineStats?.onlineCompanions || 0),
      activeSessions: activeSessions?.count || 0,
    };
  }

  /**
   * WebSocket connection statistics.
   */
  static getWebSocketStats() {
    return {
      connectedClients: PresenceService.getConnectedClientCount(),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Server health metrics — API response times, error rates.
   */
  static getServerHealth() {
    const now = Date.now();
    const fiveMinAgo = now - 5 * 60 * 1000;

    const recentResponses = responseTimeBuckets.filter(
      (r) => r.timestamp > fiveMinAgo,
    );

    const totalRequests = recentResponses.length;
    const errorRequests = recentResponses.filter((r) => r.status >= 500).length;
    const avgResponseTime =
      totalRequests > 0
        ? recentResponses.reduce((sum, r) => sum + r.duration, 0) / totalRequests
        : 0;

    const p95ResponseTime =
      totalRequests > 0
        ? recentResponses
            .map((r) => r.duration)
            .sort((a, b) => a - b)[Math.floor(totalRequests * 0.95)] || 0
        : 0;

    return {
      totalRequests,
      errorRequests,
      errorRate: totalRequests > 0 ? (errorRequests / totalRequests) * 100 : 0,
      avgResponseTime: Math.round(avgResponseTime),
      p95ResponseTime: Math.round(p95ResponseTime),
      uptime: Math.floor(process.uptime()),
      memoryUsage: process.memoryUsage(),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Database connection status.
   */
  static async getDatabaseStatus() {
    try {
      const start = Date.now();
      await db.execute(sql`SELECT 1`);
      const pingMs = Date.now() - start;

      return {
        status: "healthy",
        pingMs,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: "unhealthy",
        pingMs: -1,
        error: (error as Error).message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Redis connection status and basic stats.
   */
  static async getRedisStatus() {
    try {
      const start = Date.now();
      await redisClient.ping();
      const pingMs = Date.now() - start;

      // Try to get Redis info
      let info: any = {};
      try {
        const infoStr = await redisClient.info("memory");
        const lines = infoStr.split("\r\n");
        for (const line of lines) {
          const [key, value] = line.split(":");
          if (key && value) {
            info[key] = value;
          }
        }
      } catch {
        // Info command may not be available
      }

      return {
        status: "healthy",
        pingMs,
        usedMemory: info.used_memory_human || "N/A",
        connectedClients: info.connected_clients || "N/A",
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: "unhealthy",
        pingMs: -1,
        error: (error as Error).message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Recent error logs from in-memory buffer.
   */
  static getRecentErrors(limit = 50) {
    return errorBuffer.slice(-limit).reverse();
  }

  /**
   * System uptime and availability.
   */
  static getSystemUptime() {
    return {
      uptimeSeconds: Math.floor(process.uptime()),
      startedAt: new Date(Date.now() - process.uptime() * 1000).toISOString(),
      nodeVersion: process.version,
      platform: process.platform,
      memoryUsage: {
        rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
        heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
      },
      timestamp: new Date().toISOString(),
    };
  }
}
