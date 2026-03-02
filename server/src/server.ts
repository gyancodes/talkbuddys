import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { WebSocketServer, WebSocket } from "ws";
import { IncomingMessage } from "http";
import { toNodeHandler } from "better-auth/node";
import { fromNodeHeaders } from "better-auth/node";

import { config, validateConfig } from "./config/index.js";
import { db, verifyDatabaseConnection } from "./lib/db.js";
import { eq } from "drizzle-orm";
import * as schema from "./db/schema.js";
import { auth } from "./lib/auth.js";
import { logger } from "./lib/logger.js";
import { PresenceService } from "./services/PresenceService.js";
import { SessionService } from "./services/SessionService.js";
import { recordResponseTime } from "./services/MonitoringService.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import transactionRoutes from "./routes/transaction.routes.js";
import companionRoutes from "./routes/companion.routes.js";
import adminRoutes from "./routes/admin/index.js";
import { requestIdMiddleware } from "./middleware/requestId.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import pinoHttp from "pino-http";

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

// ─── Security middleware ────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: config.corsOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    // allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
  }),
);
app.use(express.json({ limit: "1mb" }));

// ─── Request ID + HTTP logging ──────────────────────────────────
app.use(requestIdMiddleware);
app.use(
  pinoHttp({
    logger,
    autoLogging: {
      ignore: (req) => {
        // Don't log health checks or auth endpoints (too noisy)
        const url = (req as IncomingMessage).url || "";
        return url === "/api/health" || url.startsWith("/api/auth");
      },
    },
    // Custom log level based on response status
    customLogLevel: (_req, res, err) => {
      const statusCode = res.statusCode || 0;
      const responseTime =
        typeof (res as { responseTime?: number }).responseTime === "number"
          ? (res as { responseTime?: number }).responseTime!
          : 0;

      if (err || statusCode >= 500) return "error";
      if (responseTime >= config.logging.slowRequestWarnMs) return "warn";
      if (statusCode >= 400) return "warn";
      return "info";
    },
    // Custom success message
    customSuccessMessage: (req, res) => {
      return `${req.method} ${req.url} completed with status ${res.statusCode}`;
    },
    // Custom error message
    customErrorMessage: (req, res, err) => {
      const errorMessage = err instanceof Error ? err.message : "unknown error";
      return `${req.method} ${req.url} failed with status ${res.statusCode}: ${errorMessage}`;
    },
    // Add request duration to all logs
    customProps: (req) => {
      const requestIdHeader = req.headers["x-request-id"];
      const requestId = Array.isArray(requestIdHeader)
        ? requestIdHeader[0]
        : requestIdHeader;

      return {
        requestId,
      };
    },
  }),
);

app.use((req, res, next) => {
  const startedAt = process.hrtime.bigint();

  res.on("finish", () => {
    const durationMs = Number(
      (process.hrtime.bigint() - startedAt) / BigInt(1_000_000),
    );
    const path = req.originalUrl || req.url || req.path;

    recordResponseTime(path, durationMs, res.statusCode);

    if (durationMs < config.logging.slowRequestWarnMs) return;

    const requestIdHeader = req.headers["x-request-id"];
    const requestId = Array.isArray(requestIdHeader)
      ? requestIdHeader[0]
      : requestIdHeader;

    logger.warn(
      {
        requestId,
        method: req.method,
        path,
        statusCode: res.statusCode,
        durationMs,
        thresholdMs: config.logging.slowRequestWarnMs,
      },
      "Slow request detected",
    );
  });

  next();
});

// ─── Rate limiting ──────────────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60,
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
  max: 10,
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

// ─── Better Auth routes ─────────────────────────────────────────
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
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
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

        logger.info({ userId }, "WebSocket connected");

        // Broadcast presence to other users
        await PresenceService.broadcastPresenceUpdate(userId, "online");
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

      // ─── Message handler ─────────────────────────────────────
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

            case "status_update":
              if (
                message.payload &&
                typeof message.payload.isOnline === "boolean"
              ) {
                const newState = message.payload.isOnline
                  ? "online"
                  : "offline";
                await PresenceService.setUserPresence(userId!, newState);

                // Broadcast presence change to all connected users
                await PresenceService.broadcastPresenceUpdate(
                  userId!,
                  newState,
                );

                // Acknowledge update
                ws.send(
                  JSON.stringify({
                    type: "status_updated",
                    payload: {
                      isOnline: message.payload.isOnline,
                      timestamp: Date.now(),
                    },
                  }),
                );
              }
              break;

            default:
              logger.debug(
                { userId, type: message.type },
                "WebSocket message received",
              );
          }
        } catch (error) {
          logger.warn({ error, userId }, "Invalid WebSocket message");
          ws.send(
            JSON.stringify({
              type: "error",
              payload: { message: "Invalid message format" },
            }),
          );
        }
      });

      // ─── Connection close ─────────────────────────────────────
      ws.on("close", async () => {
        clearInterval(heartbeatInterval);

        if (userId) {
          PresenceService.removeClient(userId);
          await PresenceService.broadcastPresenceUpdate(userId, "offline");
          logger.info({ userId }, "WebSocket disconnected");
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
