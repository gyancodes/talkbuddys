import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { WebSocketServer, WebSocket } from "ws";
import { IncomingMessage } from "http";
import { toNodeHandler } from "better-auth/node";
import { fromNodeHeaders } from "better-auth/node";

import { config, validateConfig } from "./config/index.js";
import { connectRedis, redisClient } from "./lib/redis.js";
import { auth } from "./lib/auth.js";
import { logger } from "./lib/logger.js";
import { PresenceService } from "./services/PresenceService.js";
import { SessionService } from "./services/SessionService.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import transactionRoutes from "./routes/transaction.routes.js";
import companionRoutes from "./routes/companion.routes.js";
import adminRoutes from "./routes/admin/index.js";
import { requestIdMiddleware } from "./middleware/requestId.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import pinoHttp from "pino-http";

const app = express();

// ─── Validate config on startup ────────────────────────────────
validateConfig();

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
    customLogLevel: (res) => {
      const statusCode = res.statusCode || 0;
      if (statusCode >= 500) return "error";
      if (statusCode >= 400) return "warn";
      return "info";
    },
    // Custom success message
    customSuccessMessage: (req, res) => {
      return `${req.method} ${req.url} completed with status ${res.statusCode}`;
    },
    // Custom error message
    customErrorMessage: (req, res, err) => {
      return `${req.method} ${req.url} failed with status ${res.statusCode}: ${err.message}`;
    },
    // Add request duration to all logs
    customProps: (req) => {
      return {
        requestId: req.headers["x-request-id"],
      };
    },
  }),
);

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
  let redisHealthy = false;
  try {
    await redisClient.ping();
    redisHealthy = true;
  } catch {
    // Redis unreachable
  }

  res.json({
    success: true,
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    dependencies: {
      redis: redisHealthy ? "healthy" : "unhealthy",
    },
  });
});

// ─── Centralized error handler ──────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

// ─── Server startup ─────────────────────────────────────────────
const startServer = async () => {
  try {
    // Connect Redis
    await connectRedis();

    // Start HTTP server
    const server = app.listen(config.port, () => {
      logger.info({ port: config.port, env: config.nodeEnv }, "Server started");
    });

    // ─── WebSocket server ─────────────────────────────────────
    const wss = new WebSocketServer({ server, path: "/ws" });

    wss.on("connection", async (ws: WebSocket, req: IncomingMessage) => {
      let userId: string | null = null;

      try {
        // Authenticate via better-auth session (cookies from upgrade request)
        const session = await auth.api.getSession({
          headers: fromNodeHeaders(
            req.headers as Record<string, string | string[] | undefined>,
          ),
        });

        if (!session || !session.user) {
          logger.warn("WebSocket connection rejected — no valid session");
          ws.close(4001, "Unauthorized");
          return;
        }

        userId = session.user.id;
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
        // Refresh presence TTL on every pong
        if (userId) {
          PresenceService.refreshPresenceTTL(userId);
        }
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

        // Disconnect Redis
        try {
          await redisClient.quit();
          logger.info("Redis disconnected");
        } catch (error) {
          logger.error({ error }, "Redis disconnect failed");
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

    process.on("uncaughtException", (error) => {
      logger.error({ error }, "Uncaught exception — shutting down");
      process.exit(1);
    });
  } catch (error) {
    logger.error({ error }, "Server startup failed");
    process.exit(1);
  }
};

startServer();
