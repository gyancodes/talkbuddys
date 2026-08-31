import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { WebSocketServer, WebSocket } from "ws";
import { IncomingMessage } from "http";
import { logger } from "./lib/logger.js";
import { toNodeHandler } from "better-auth/node";
import { fromNodeHeaders } from "better-auth/node";

import { config, validateConfig } from "./config/index.js";
import { db, verifyDatabaseConnection } from "./lib/db.js";
import { eq } from "drizzle-orm";
import * as schema from "./db/schema.js";
import { auth } from "./lib/auth.js";
import { PresenceService } from "./services/PresenceService.js";
import { MonitoringService } from "./services/MonitoringService.js";
import { SessionService } from "./services/SessionService.js";
import { UserService } from "./services/UserService.js";
import { NotificationService } from "./services/NotificationService.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import transactionRoutes from "./routes/transaction.routes.js";
import companionRoutes from "./routes/companion.routes.js";
import adminRoutes from "./routes/admin/index.js";
import pushRoutes from "./routes/pushRoutes.js";
import reviewRoutes from "./routes/review.routes.js";
import reportRoutes from "./routes/report.routes.js";
import docsRoutes from "./routes/docsRoute.js";
import deletionRequestRoutes from "./routes/deletionRequest.routes.js";
import { requestIdMiddleware } from "./middleware/requestId.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { securityHeaders, headerSizeGuard, userAgentGuard } from "./middleware/security.js";
import { authApiSecurity } from "./middleware/authApiSecurity.js";
import { createHttpLogger } from "./middleware/httpLogger.js";
import { requestMetricsMiddleware } from "./middleware/requestMetrics.js";
import { apiResponseMiddleware } from "./lib/apiResponse.js";
import { analyticsMiddleware } from "./middleware/analyticsMiddleware.js";
import { AnalyticsService } from "./services/AnalyticsService.js";

const startupBootStartedAt = Date.now();
const app = express();
app.set("trust proxy", config.trustProxy);

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

validateConfig();

function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true;

  let normalizedOrigin: string;
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
      return false;
    }
    normalizedOrigin = `${parsedOrigin.protocol}//${parsedOrigin.host}`.toLowerCase();
  } catch {
    return false;
  }

  const allowedOrigins = config.corsOrigins.map((allowed) =>
    allowed.trim().replace(/\/$/, "").toLowerCase(),
  );

  if (allowedOrigins.includes(normalizedOrigin)) {
    return true;
  }

  try {
    const { hostname } = new URL(normalizedOrigin);
    if (hostname === "talkbuddys.com" || hostname.endsWith(".talkbuddys.com")) {
      return true;
    }
    if (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname.endsWith(".localhost")
    ) {
      return true;
    }
    if (
      hostname.endsWith(".railway.app") ||
      hostname.endsWith(".vercel.app")
    ) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

// ─── Security middleware ────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(new Error("CORS origin not allowed"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "32kb" }));

// ─── Webhook raw body ────────────────────────────────────────────
// Razorpay signs the exact raw request body, so the payment webhook must
// receive the unparsed bytes. Mounted before express.json() so the global
// parser skips this path (body-parser short-circuits once req._body is set).
app.use("/api/wallet/webhook", express.raw({ type: "*/*", limit: "1mb" }));

// ─── Enhanced security guards ───────────────────────────────────
app.use(securityHeaders);
app.use(headerSizeGuard);
app.use(userAgentGuard);

// ─── Request ID + HTTP access logs + metrics ───────────────────
app.use(requestIdMiddleware);
app.use(createHttpLogger());
app.use(requestMetricsMiddleware);
app.use(analyticsMiddleware);
app.use(apiResponseMiddleware);

// ─── Rate limiting ──────────────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many requests, please try again later",
    },
  },
});

const sessionLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many session requests, please slow down",
    },
  },
});

const authSignUpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: "Too many signup attempts, please try again later",
        requestId: req.headers["x-request-id"],
      },
    });
  },
});

// ─── Better Auth routes ─────────────────────────────────────────
app.use("/api/auth/sign-up/email", authSignUpLimiter);
app.use("/api/auth", authApiSecurity);
app.all("/api/auth/*splat", toNodeHandler(auth));

// ─── API routes ─────────────────────────────────────────────────
app.use("/api/sessions", sessionLimiter, sessionRoutes);
app.use("/api/users", apiLimiter, userRoutes);
app.use("/api/wallet", apiLimiter, transactionRoutes);
app.use("/api/companions", apiLimiter, companionRoutes);
app.use("/api/admin", apiLimiter, adminRoutes);
app.use("/api/push", apiLimiter, pushRoutes);
app.use("/api/reviews", apiLimiter, reviewRoutes);
app.use("/api/reports", apiLimiter, reportRoutes);
app.use("/api/deletion-request", apiLimiter, deletionRequestRoutes);
app.use("/api/docs", docsRoutes);

// ─── Health check ───────────────────────────────────────────────
app.get("/api/health", async (_req, res) => {
  res.json({
    success: true,
    message: "Service is healthy",
    data: {
      timestamp: new Date().toISOString(),
      uptime: Math.floor(process.uptime()),
    },
    meta: {},
    error: null,
  });
});

// ─── Centralized error handler ──────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

// ─── Server startup ─────────────────────────────────────────────
const startServer = async () => {
  try {
    logger.info(
      { port: config.port, env: config.nodeEnv, pid: process.pid },
      "Starting server",
    );

    NotificationService.init();

    const server = app.listen(config.port, () => {
      const startupMs = Date.now() - startupBootStartedAt;
      logger.info({ port: config.port, startupMs }, "Server listening");
    });

    const wss = new WebSocketServer({ server, path: "/ws", perMessageDeflate: false });

    void (async () => {
      const dbStatus = await verifyDatabaseConnection(
        config.startup.dependencyTimeoutMs,
      );

      if (dbStatus.healthy) {
        const totalMs = Date.now() - startupBootStartedAt;
        logger.info({ startupMs: totalMs, dbMs: dbStatus.durationMs }, "Server ready");
      } else {
        logger.error({ dbMs: dbStatus.durationMs, error: dbStatus.error }, "DB preflight failed");
      }
    })().catch((error) => {
      logger.error({ error: getErrorMessage(error) }, "Dependency init failed");
    });

    // ─── Network-drop detection: grace periods ─────────────────
    const networkDisconnectTimers = new Map<string, NodeJS.Timeout>();
    const NETWORK_DROP_GRACE_MS = 10_000;   // active call — how long before force-ending

    // ─── Admin monitoring WebSocket push ────────────────────────
    const adminMonitoringClients = new Map<string, WebSocket>();
    const monitoringPushInterval = setInterval(async () => {
      if (adminMonitoringClients.size === 0) return;
      try {
        const monitoringData = await MonitoringService.getCombined();
        const message = JSON.stringify({
          type: "adminMonitoringUpdate",
          payload: monitoringData,
        });
        for (const [adminId, ws] of adminMonitoringClients) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(message);
          } else {
            adminMonitoringClients.delete(adminId);
          }
        }
      } catch (error) {
        logger.error({ error }, "Failed to push admin monitoring data");
      }
    }, 5000);

    const forceEndDueToNetworkDrop = async (droppedUserId: string, sessionId: string) => {
      try {
        const session = await SessionService.getSessionById(sessionId);
        if (!session || (session.state !== "active" && session.state !== "initiated")) return;

        await SessionService.endSession(sessionId);
        const otherUserId = session.callerId === droppedUserId ? session.calleeId : session.callerId;

        await PresenceService.notifyCallEnded(sessionId, session.callerId, session.calleeId, "network_drop");

        // Fetch both parties' profiles for names in FCM payloads
        const callerInfo = await UserService.getUserById(session.callerId);
        const calleeInfo = await UserService.getUserById(session.calleeId);

        NotificationService.sendToUser(session.callerId, {
          type: "call_ended",
          title: "Call Ended",
          body: "Call ended due to network disconnection.",
          data: {
            sessionId,
            reason: "network_drop",
            calleeId: session.calleeId,
            calleeName: calleeInfo?.name || "",
          },
        }).catch((err) => logger.warn({ err }, "FCM call_ended failed"));
        NotificationService.sendToUser(session.calleeId, {
          type: "call_ended",
          title: "Call Ended",
          body: "Call ended due to network disconnection.",
          data: {
            sessionId,
            reason: "network_drop",
            callerId: session.callerId,
            callerName: callerInfo?.name || "",
          },
        }).catch((err) => logger.warn({ err }, "FCM call_ended failed"));

        await PresenceService.setUserPresence(session.callerId, "online");
        await PresenceService.setUserPresence(session.calleeId, "online");
        PresenceService.broadcastPresenceUpdate(session.callerId, "online");
        PresenceService.broadcastPresenceUpdate(session.calleeId, "online");

        logger.info({ sessionId, droppedUserId, otherUserId }, "Force-ended session due to network drop");
      } catch (error) {
        logger.error({ error, sessionId, droppedUserId }, "Failed to force-end on network drop");
      }
    };

    wss.on("connection", async (ws: WebSocket, req: IncomingMessage) => {
      let userId: string | null = null;

      try {
        // 0. Validate Origin header
        const origin = req.headers.origin;
        if (origin && !isAllowedOrigin(origin)) {
          logger.warn({ origin }, "WS rejected — origin not allowed");
          ws.close(4003, "Origin not allowed");
          return;
        }

        // 1. Try Authorization header token (preferred — avoids tokens in URLs/logs)
        let queryToken: string | null = null;
        try {
          const host = req.headers.host || "localhost";
          const url = new URL(req.url || "/", `http://${host}`);
          queryToken = url.searchParams.get("token");
        } catch {
          const match = (req.url || "").match(/[?&]token=([^&]+)/);
          if (match) queryToken = decodeURIComponent(match[1]);
        }

        const authHeader = req.headers.authorization || "";
        const headerToken = authHeader.startsWith("Bearer ")
          ? authHeader.slice("Bearer ".length).trim()
          : null;
        const wsToken = headerToken || queryToken;

        if (wsToken) {
          const [dbSession] = await db
            .select({
              userId: schema.session.userId,
              expiresAt: schema.session.expiresAt,
            })
            .from(schema.session)
            .where(eq(schema.session.token, wsToken))
            .limit(1);

          if (dbSession && new Date(dbSession.expiresAt) > new Date()) {
            userId = dbSession.userId;
          }
        }

        // 2. Fall back to Better Auth token verification
        if (!userId && wsToken) {
          try {
            const authSession = await auth.api.getSession({
              headers: new Headers({
                authorization: `Bearer ${wsToken}`,
              }),
            });

            if (authSession?.user) {
              userId = authSession.user.id;
            }
          } catch {
            // Ignore fallback error
          }
        }

        // 3. Fall back to cookie-based auth (local development)
        if (!userId) {
          const authSession = await auth.api.getSession({
            headers: fromNodeHeaders(
              req.headers as Record<string, string | string[] | undefined>,
            ),
          });

          if (authSession?.user) {
            userId = authSession.user.id;
          }
        }

        if (!userId) {
          logger.warn("WS rejected — no valid session");
          ws.close(4001, "Unauthorized");
          return;
        }

        PresenceService.addClient(userId, ws);

        // Cancel any pending network-drop timer (user reconnected within grace period)
        const pendingTimer = networkDisconnectTimers.get(userId);
        if (pendingTimer) {
          clearTimeout(pendingTimer);
          networkDisconnectTimers.delete(userId);
          logger.info({ userId }, "Network-drop grace timer cancelled — user reconnected");
        }

        try {
          const [userProfile] = await db
            .select({ isOnline: schema.profile.isOnline, role: schema.user.role })
            .from(schema.profile)
            .innerJoin(schema.user, eq(schema.user.id, schema.profile.userId))
            .where(eq(schema.profile.userId, userId))
            .limit(1);

          if (userProfile?.isOnline) {
            PresenceService.broadcastPresenceUpdate(userId, "online");
          }
        } catch (err) {
          logger.warn({ err, userId }, "WS presence broadcast failed");
        }

        logger.info({ userId }, "WS connected");
      } catch (error) {
        logger.warn({ error }, "WS auth failed");
        ws.close(4001, "Unauthorized");
        return;
      }

      // ─── Server-initiated heartbeat ─────────────────────────
      let isAlive = true;

      const heartbeatInterval = setInterval(() => {
        if (!isAlive) {
          logger.info({ userId }, "WebSocket heartbeat failed — terminating");
          clearInterval(heartbeatInterval);
          ws.terminate();
          return;
        }
        isAlive = false;
        ws.ping();
      }, 30000);

      ws.on("pong", () => {
        isAlive = true;
      });

      // ─── Message handler (billing WS — minimal) ──────────────
      ws.on("message", async (data) => {
        try {
          const message = JSON.parse(data.toString());

          switch (message.type) {
            case "ping":
              ws.send(
                JSON.stringify({
                  type: "pong",
                  payload: { timestamp: Date.now() },
                }),
              );
              break;

            case "subscribeMonitoring":
              if (userId) {
                adminMonitoringClients.set(userId, ws);
                logger.info({ userId }, "Admin subscribed to monitoring updates");
                // Send immediate initial data
                try {
                  const initialData = await MonitoringService.getCombined();
                  ws.send(JSON.stringify({
                    type: "adminMonitoringUpdate",
                    payload: initialData,
                  }));
                } catch (err) {
                  logger.warn({ err }, "Failed to send initial monitoring data");
                }
              }
              break;

            case "unsubscribeMonitoring":
              if (userId) {
                adminMonitoringClients.delete(userId);
                logger.info({ userId }, "Admin unsubscribed from monitoring updates");
              }
              break;

            default:
              break;
          }
        } catch (error) {
          logger.warn({ error, userId }, "Invalid billing WS message");
        }
      });

      // ─── Connection close ─────────────────────────────────────
      ws.on("close", async () => {
        clearInterval(heartbeatInterval);

        if (userId) {
          // Cancel any existing timer
          const existingTimer = networkDisconnectTimers.get(userId);
          if (existingTimer) clearTimeout(existingTimer);

          // Check if user is in an active call
          let activeSession: Awaited<ReturnType<typeof SessionService.getActiveSessionForUser>> | null = null;
          try {
            activeSession = await SessionService.getActiveSessionForUser(userId);
          } catch (err) {
            logger.warn({ err, userId }, "Failed to check active session on WS close");
          }

          if (activeSession && activeSession.state === "active") {
            // Active call: start force-end timer. When it fires, forceEndDueToNetworkDrop
            // restores both parties back to their toggled state.
            const timer = setTimeout(() => {
              networkDisconnectTimers.delete(userId);
              forceEndDueToNetworkDrop(userId, activeSession!.id);
            }, NETWORK_DROP_GRACE_MS);
            networkDisconnectTimers.set(userId, timer);
            logger.info({ userId, sessionId: activeSession.id }, "WS closed during active call — started force-end timer");
          } else {
            // Not in a call: companion's DB presence stays as they toggled it.
            // The WS connection is just a transport — losing it does not change
            // the companion's availability. Only manual toggle or call lifecycle
            // (start/end) can change the DB presence.
            logger.info({ userId }, "WS closed — companion presence unchanged (manual toggle controls status)");
          }

          // Remove from in-memory map only (DB presence is untouched)
          PresenceService.removeClient(userId);
          adminMonitoringClients.delete(userId);
        }
      });

      ws.on("error", (error) => {
        logger.error({ error, userId }, "WebSocket error");
      });
    });

    // ─── Stale session cleanup (every 30s) ────────────────────
    const cleanupInterval = setInterval(async () => {
      try {
        const timedOut = await SessionService.timeoutStaleSessions(60000);

        for (const session of timedOut) {
          await PresenceService.notifyUser(session.callerId, {
            type: "callTimeout",
            payload: {
              sessionId: session.id,
              timestamp: Date.now(),
            },
          });

          logger.info({ sessionId: session.id }, "Session timed out");
        }
      } catch (error) {
        logger.error({ error }, "Session cleanup error");
      }
    }, 30000);

    // ─── Graceful shutdown ────────────────────────────────────
    const gracefulShutdown = async (signal: string) => {
      logger.info(
        { signal },
        "Shutdown signal received — shutting down gracefully",
      );

      clearInterval(cleanupInterval);
      clearInterval(monitoringPushInterval);

      // Clear all network-drop grace timers
      for (const [id, timer] of networkDisconnectTimers) {
        clearTimeout(timer);
        logger.info({ userId: id }, "Cleared network-drop timer during shutdown");
      }
      networkDisconnectTimers.clear();

      server.close(async () => {
        logger.info("HTTP server closed");

        // Close all WebSocket connections
        wss.clients.forEach((client) => {
          client.close(1001, "Server shutting down");
        });
        logger.info("WebSocket connections closed");

        try {
          await AnalyticsService.flush();
          logger.info("Analytics events flushed");
        } catch {
          // Ignore flush errors on shutdown
        }

        process.exit(0);
      });

      // Force shutdown after 30 seconds
      setTimeout(() => {
        logger.error("Forced shutdown after 30s timeout");
        process.exit(1);
      }, 30000);
    };

    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));

    // Unhandled rejection safety net
    process.on("unhandledRejection", (reason) => {
      logger.error({ reason }, "Unhandled promise rejection");
    });

    process.on("warning", (warning) => {
      logger.warn(
        {
          name: warning.name,
          message: warning.message,
          stack: warning.stack,
        },
        "Node.js runtime warning",
      );
    });

    process.on("uncaughtException", (error) => {
      logger.error({ error }, "Uncaught exception — shutting down");
      process.exit(1);
    });
  } catch (error) {
    logger.error({ error: getErrorMessage(error), startupMs: Date.now() - startupBootStartedAt }, "Server startup failed");
    process.exit(1);
  }
};

startServer();
