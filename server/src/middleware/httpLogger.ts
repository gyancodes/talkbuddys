import pinoHttp from "pino-http";
import { randomUUID } from "crypto";
import type { IncomingMessage, ServerResponse } from "http";
import type { Request, Response } from "express";
import { log } from "../lib/logger.js";
import { config } from "../config/index.js";

function pathMatchesHttpIgnore(url: string, pattern: string): boolean {
  const pathOnly = url.split("?")[0] || "";
  if (pattern.endsWith("/*")) {
    return pathOnly.startsWith(pattern.slice(0, -2));
  }
  return pathOnly === pattern;
}

function shouldIgnoreHttpLog(req: IncomingMessage): boolean {
  const url = req.url || "";
  return config.logging.httpIgnorePaths.some((p) => pathMatchesHttpIgnore(url, p));
}

function getRequestId(req: IncomingMessage): string | undefined {
  const raw = req.headers["x-request-id"];
  const id = Array.isArray(raw) ? raw[0] : raw;
  return typeof id === "string" ? id : undefined;
}

function getExpressUserId(req: IncomingMessage): string | undefined {
  const extended = req as Request & { user?: { id?: string } };
  return extended.user?.id;
}

export function createHttpLogger() {
  return pinoHttp({
    logger: log.api,

    genReqId: (req) =>
      (req as Request).requestId || getRequestId(req) || randomUUID(),

    autoLogging: {
      ignore: (req) => shouldIgnoreHttpLog(req),
    },

    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },

    customSuccessMessage: (req, res) => {
      const path = (req as Request).originalUrl || req.url || "";
      return `${req.method} ${path} ${res.statusCode}`;
    },

    customErrorMessage: (req, res, err) => {
      const path = (req as Request).originalUrl || req.url || "";
      const msg = err instanceof Error ? err.message : "unknown error";
      return `${req.method} ${path} ${res.statusCode} ${msg}`;
    },

    serializers: {
      req: (req: IncomingMessage) => ({
        method: req.method,
        url: req.url,
        id: getRequestId(req),
      }),
      res: (res: ServerResponse) => ({
        statusCode: res.statusCode,
      }),
    },

    customProps: (req, res) => {
      const expressReq = req as Request;
      const responseTime =
        typeof (res as Response & { responseTime?: number }).responseTime ===
        "number"
          ? (res as Response & { responseTime?: number }).responseTime
          : undefined;

      return {
        requestId: getRequestId(req),
        method: req.method,
        route: typeof expressReq.route?.path === "string"
          ? expressReq.baseUrl + expressReq.route.path
          : expressReq.originalUrl?.split("?")[0] || req.url?.split("?")[0],
        userId: getExpressUserId(req),
        responseTimeMs: responseTime,
      };
    },
  });
}
