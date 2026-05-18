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
import { SessionService } from "./services/SessionService.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import transactionRoutes from "./routes/transaction.routes.js";
import companionRoutes from "./routes/companion.routes.js";
import adminRoutes from "./routes/admin/index.js";
import { requestIdMiddleware } from "./middleware/requestId.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { securityHeaders, headerSizeGuard, userAgentGuard } from "./middleware/security.js";
import { authApiSecurity } from "./middleware/authApiSecurity.js";
import { createHttpLogger } from "./middleware/httpLogger.js";
import { requestMetricsMiddleware } from "./middleware/requestMetrics.js";
import { apiResponseMiddleware } from "./lib/apiResponse.js";

const startupBootStartedAt = Date.now();
const app = express();
app.set("trust proxy", true);

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function logStartupPhase(
  phase: string,
  durationMs: number,
  details?: Record<string, unknown>,
): void {
  const payload = { phase, durationMs, ...details };
  if (durationMs >= config.startup.slowPhaseWarnMs) {
    logger.warn(payload, "Startup phase completed slowly");
    return;
  }

  logger.info(payload, "Startup phase completed");
}

// ─── Validate config on startup ────────────────────────────────
const configValidationStartedAt = Date.now();
validateConfig();
logStartupPhase("config-validation", Date.now() - configValidationStartedAt);

// ─── Razorpay credential check ──────────────────────────────────
logger.info(
  {
    keyIdPresent: !!config.razorpay.keyId,
    keyIdPrefix: config.razorpay.keyId
      ? `${config.razorpay.keyId.substring(0, 7)}...`
      : "MISSING",
    keySecretPresent: !!config.razorpay.keySecret,
    keySecretLength: config.razorpay.keySecret?.length || 0,
    nodeEnv: config.nodeEnv,
    envKeys: Object.keys(process.env).filter((k) =>
      k.startsWith("RAZORPAY"),
    ),
  },
  "Razorpay configuration status",
);

// ─── Security middleware ────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: config.corsOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "32kb" }));

// ─── Enhanced security guards ───────────────────────────────────
app.use(securityHeaders);
app.use(headerSizeGuard);
app.use(userAgentGuard);

// ─── Request ID + HTTP access logs + metrics ───────────────────
app.use(requestIdMiddleware);
app.use(createHttpLogger());
app.use(requestMetricsMiddleware);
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
      {
        port: config.port,
        env: config.nodeEnv,
        pid: process.pid,
        nodeVersion: process.version,
      },
      "Starting server bootstrap",
    );

    const listenStartedAt = Date.now();
    const server = app.listen(config.port, () => {
      logger.info({ port: config.port, env: config.nodeEnv }, "Server started");
    });
    logStartupPhase("http-listen-bind", Date.now() - listenStartedAt, {
      port: config.port,
    });

    const websocketInitStartedAt = Date.now();
    const wss = new WebSocketServer({ server, path: "/ws" });
    logStartupPhase(
      "websocket-server-init",
      Date.now() - websocketInitStartedAt,
      {
        path: "/ws",
      },
    );

    const dependencyChecksStartedAt = Date.now();
    void (async () => {
      const databaseStatus = await verifyDatabaseConnection(
        config.startup.dependencyTimeoutMs,
      );

      if (databaseStatus.healthy) {
        logStartupPhase("database-preflight", databaseStatus.durationMs);
      } else {
        logger.error(
          {
            phase: "database-preflight",
            durationMs: databaseStatus.durationMs,
            error: databaseStatus.error,
          },
          "Database preflight failed. DB-backed routes will return errors until database is reachable.",
        );
      }

      logStartupPhase(
        "dependency-checks-total",
        Date.now() - dependencyChecksStartedAt,
      );
      logStartupPhase(
        "server-bootstrap-total",
        Date.now() - startupBootStartedAt,
      );
    })().catch((error) => {
      logger.error(
        { error: getErrorMessage(error) },
        "Dependency initialization failed unexpectedly",
      );
    });

    wss.on("connection", async (ws: WebSocket, req: IncomingMessage) => {
      let userId: string | null = null;

      try {
        // 1. Try token-based auth from query param (production cross-origin)
        const url = new URL(req.url || "", `http://${req.headers.host}`);
        const queryToken = url.searchParams.get("token");

        if (queryToken) {
          const [dbSession] = await db
            .select({
              userId: schema.session.userId,
              expiresAt: schema.session.expiresAt,
            })
            .from(schema.session)
            .where(eq(schema.session.token, queryToken))
            .limit(1);

          if (dbSession && new Date(dbSession.expiresAt) > new Date()) {
            userId = dbSession.userId;
            logger.debug({ userId }, "WebSocket authenticated via token");
          }
        }

        // 2. Fall back to cookie-based auth (local development)
        if (!userId) {
          const authSession = await auth.api.getSession({
            headers: fromNodeHeaders(
              req.headers as Record<string, string | string[] | undefined>,
            ),
          });

          if (authSession?.user) {
            userId = authSession.user.id;
            logger.debug({ userId }, "WebSocket authenticated via cookie");
          }
        }

        if (!userId) {
          logger.warn("WebSocket connection rejected — no valid session");
          ws.close(4001, "Unauthorized");
          return;
        }

        PresenceService.addClient(userId, ws);

        // Broadcast presence immediately if this user was marked online
        // (e.g. companion who toggled online before WS connected)
        try {
          const [userProfile] = await db
            .select({
              isOnline: schema.profile.isOnline,
              role: schema.user.role,
            })
            .from(schema.profile)
            .innerJoin(schema.user, eq(schema.user.id, schema.profile.userId))
            .where(eq(schema.profile.userId, userId))
            .limit(1);

          if (userProfile?.isOnline) {
            PresenceService.broadcastPresenceUpdate(userId, "online");
          }
        } catch (err) {
          logger.warn({ err, userId }, "Failed to check profile for presence broadcast on connect");
        }

        logger.info({ userId }, "Billing WebSocket connected");
      } catch (error) {
        logger.warn({ error }, "WebSocket auth failed");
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

            default:
              // No other client messages expected on the billing WS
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
          // Broadcast offline status BEFORE removing the client
          // so all connected dashboards update instantly
          PresenceService.broadcastPresenceUpdate(userId, "offline");

          // Update persistent presence in DB
          try {
            await PresenceService.setUserPresence(userId, "offline");
          } catch (err) {
            logger.warn({ err, userId }, "Failed to set offline presence on WS close");
          }

          PresenceService.removeClient(userId);
          logger.info({ userId }, "Billing WebSocket disconnected");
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

      server.close(async () => {
        logger.info("HTTP server closed");

        // Close all WebSocket connections
        wss.clients.forEach((client) => {
          client.close(1001, "Server shutting down");
        });
        logger.info("WebSocket connections closed");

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
    logger.error(
      {
        error: getErrorMessage(error),
        durationMs: Date.now() - startupBootStartedAt,
      },
      "Server startup failed",
    );
    process.exit(1);
  }
};

startServer();
