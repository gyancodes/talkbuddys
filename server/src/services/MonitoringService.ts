import { sql, count } from "drizzle-orm";
import os from "os";
import { db } from "../lib/db.js";
import { user, profile, callSession } from "../db/schema.js";
import { PresenceService } from "./PresenceService.js";

interface ErrorEntry {
  id: string;
  level: string;
  message: string;
  stack?: string;
  timestamp: string;
}

interface ResponseTimeEntry {
  timestamp: number;
  duration: number;
  path: string;
  status: number;
}

const errorBuffer: ErrorEntry[] = [];
const MAX_ERROR_BUFFER = 100;
let errorIdCounter = 0;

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

const responseTimeBuckets: ResponseTimeEntry[] = [];
const MAX_RESPONSE_BUCKETS = 1000;

export function recordResponseTime(
  path: string,
  duration: number,
  status: number,
) {
  responseTimeBuckets.push({ timestamp: Date.now(), duration, path, status });
  if (responseTimeBuckets.length > MAX_RESPONSE_BUCKETS) {
    responseTimeBuckets.shift();
  }
}

let previousCpuTimes: { idle: number; total: number } | null = null;

function getCpuUsage() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    for (const type in cpu.times) {
      total += cpu.times[type as keyof typeof cpu.times];
    }
    idle += cpu.times.idle;
  }

  const current = { idle, total };
  let percent = 0;
  if (previousCpuTimes) {
    const idleDelta = current.idle - previousCpuTimes.idle;
    const totalDelta = current.total - previousCpuTimes.total;
    percent = totalDelta > 0
      ? Math.round((1 - idleDelta / totalDelta) * 100)
      : 0;
  }
  previousCpuTimes = current;

  return {
    percent: Math.max(0, Math.min(100, percent)),
    loadAvg: os.loadavg(),
    cores: cpus.length,
    model: cpus[0]?.model || "unknown",
  };
}

export class MonitoringService {
  static async getRealtimeStats() {
    const connectedClients = PresenceService.getConnectedClientCount();
    const [onlineStats] = await db
      .select({
        onlineUsers: sql<number>`COUNT(*) FILTER (WHERE ${user.role} = 'user' AND ${profile.isOnline} = true)`,
        onlineCompanions: sql<number>`COUNT(*) FILTER (WHERE ${user.role} = 'companion' AND ${profile.isOnline} = true)`,
      })
      .from(user)
      .innerJoin(profile, sql`${user.id} = ${profile.userId}`);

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

  static getWebSocketStats() {
    return {
      connectedClients: PresenceService.getConnectedClientCount(),
      timestamp: new Date().toISOString(),
    };
  }

  static getServerHealth() {
    const now = Date.now();
    const fiveMinAgo = now - 5 * 60 * 1000;
    const recentResponses = responseTimeBuckets.filter(
      (r) => r.timestamp > fiveMinAgo,
    );
    const totalRequests = recentResponses.length;
    const errorRequests = recentResponses.filter((r) => r.status >= 500).length;
    const avgResponseTime = totalRequests > 0
      ? recentResponses.reduce((sum, r) => sum + r.duration, 0) / totalRequests
      : 0;
    const p95ResponseTime = totalRequests > 0
      ? recentResponses.map((r) => r.duration).sort((a, b) => a - b)[
          Math.floor(totalRequests * 0.95)
        ] || 0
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

  static async getDatabaseStatus() {
    try {
      const start = Date.now();
      await db.execute(sql`SELECT 1`);
      const pingMs = Date.now() - start;
      let activeConnections: number | null = null;
      try {
        const poolResult = await db.execute(
          sql`SELECT COUNT(*) as cnt FROM pg_stat_activity WHERE datname = current_database() AND state = 'active'`,
        );
        const rows = poolResult as any;
        activeConnections = rows?.rows?.[0]?.cnt
          ? Number(rows.rows[0].cnt)
          : null;
      } catch {
        // pg_stat_activity may not be accessible
      }
      return {
        status: "healthy",
        pingMs,
        activeConnections,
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

  static getRecentErrors(limit = 50) {
    return errorBuffer.slice(-limit).reverse();
  }

  static getSystemUptime() {
    const memUsage = process.memoryUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    return {
      uptimeSeconds: Math.floor(process.uptime()),
      startedAt: new Date(Date.now() - process.uptime() * 1000).toISOString(),
      nodeVersion: process.version,
      platform: process.platform,
      hostname: os.hostname(),
      memoryUsage: {
        rss: Math.round(memUsage.rss / 1024 / 1024),
        heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
        heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
        heapUsedPercent: memUsage.heapTotal > 0
          ? Math.round((memUsage.heapUsed / memUsage.heapTotal) * 100)
          : 0,
      },
      systemMemory: {
        total: Math.round(totalMem / 1024 / 1024 / 1024 * 10) / 10,
        free: Math.round(freeMem / 1024 / 1024 / 1024 * 10) / 10,
        usedPercent: Math.round((1 - freeMem / totalMem) * 100),
      },
      cpu: getCpuUsage(),
      timestamp: new Date().toISOString(),
    };
  }

  static getPerRouteMetrics() {
    const now = Date.now();
    const fiveMinAgo = now - 5 * 60 * 1000;
    const recent = responseTimeBuckets.filter((r) => r.timestamp > fiveMinAgo);
    const grouped = new Map<string, number[]>();
    for (const r of recent) {
      const key = r.path;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(r.duration);
    }
    const result: Array<{
      path: string;
      count: number;
      avgResponseTime: number;
      p95ResponseTime: number;
    }> = [];
    for (const [path, durations] of grouped) {
      durations.sort((a, b) => a - b);
      const avg = Math.round(
        durations.reduce((s, d) => s + d, 0) / durations.length,
      );
      const p95 = durations[Math.floor(durations.length * 0.95)] || 0;
      result.push({
        path,
        count: durations.length,
        avgResponseTime: avg,
        p95ResponseTime: Math.round(p95),
      });
    }
    result.sort((a, b) => b.count - a.count);
    return result;
  }

  static async getCallMetrics() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayIso = today.toISOString();
    const [todayStats] = await db
      .select({
        totalCalls: count(),
        totalDuration: sql<number>`COALESCE(SUM(${callSession.duration}), 0)`,
        totalCost: sql<number>`COALESCE(SUM(${callSession.cost}), 0)`,
      })
      .from(callSession)
      .where(sql`${callSession.startTime} >= ${todayIso}::timestamp`);

    const [totalStats] = await db
      .select({
        totalCalls: count(),
        totalDuration: sql<number>`COALESCE(SUM(${callSession.duration}), 0)`,
        totalRevenue: sql<number>`COALESCE(SUM(${callSession.cost}), 0)`,
      })
      .from(callSession);

    const todayCalls = Number(todayStats?.totalCalls || 0);
    const todayDuration = Number(todayStats?.totalDuration || 0);
    const todayCost = Number(todayStats?.totalCost || 0);

    return {
      todayCalls,
      todayMinutes: Math.round(todayDuration / 60),
      todayAvgDurationMinutes: todayCalls > 0
        ? Math.round(todayDuration / todayCalls / 60)
        : 0,
      todayRevenue: todayCost,
      totalCalls: Number(totalStats?.totalCalls || 0),
      totalMinutes: Math.round(Number(totalStats?.totalDuration || 0) / 60),
      totalRevenue: Number(totalStats?.totalRevenue || 0),
    };
  }

  static getSystemAlerts() {
    const alerts: Array<{
      severity: "critical" | "warning" | "info";
      message: string;
      timestamp: string;
    }> = [];
    const mem = process.memoryUsage();
    const memPercent = mem.heapTotal > 0
      ? Math.round((mem.heapUsed / mem.heapTotal) * 100)
      : 0;
    if (memPercent > 90) {
      alerts.push({
        severity: "critical",
        message: `Heap memory usage critical at ${memPercent}%`,
        timestamp: new Date().toISOString(),
      });
    } else if (memPercent > 75) {
      alerts.push({
        severity: "warning",
        message: `Heap memory usage high at ${memPercent}%`,
        timestamp: new Date().toISOString(),
      });
    }
    const health = this.getServerHealth();
    if (health.errorRate > 5) {
      alerts.push({
        severity: "critical",
        message: `Error rate critical at ${health.errorRate.toFixed(1)}%`,
        timestamp: new Date().toISOString(),
      });
    } else if (health.errorRate > 2) {
      alerts.push({
        severity: "warning",
        message: `Error rate elevated at ${health.errorRate.toFixed(1)}%`,
        timestamp: new Date().toISOString(),
      });
    }
    const errorCount = errorBuffer.filter(
      (e) =>
        e.level === "error" &&
        Date.now() - new Date(e.timestamp).getTime() < 300000,
    ).length;
    if (errorCount > 10) {
      alerts.push({
        severity: "warning",
        message: `${errorCount} errors in the last 5 minutes`,
        timestamp: new Date().toISOString(),
      });
    }
    if (PresenceService.getConnectedClientCount() === 0) {
      alerts.push({
        severity: "info",
        message: "No WebSocket clients connected",
        timestamp: new Date().toISOString(),
      });
    }
    return alerts;
  }

  static async getCombined() {
    const [realtime, callMetrics, dbStatus] = await Promise.all([
      this.getRealtimeStats(),
      this.getCallMetrics(),
      this.getDatabaseStatus(),
    ]);
    return {
      realtime,
      health: this.getServerHealth(),
      database: dbStatus,
      errors: this.getRecentErrors(20),
      uptime: this.getSystemUptime(),
      perRoute: this.getPerRouteMetrics(),
      callMetrics,
      alerts: this.getSystemAlerts(),
      timestamp: new Date().toISOString(),
    };
  }
}
