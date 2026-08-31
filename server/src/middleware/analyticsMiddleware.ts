import { Request, Response, NextFunction } from "express";
import { AnalyticsService } from "../services/AnalyticsService.js";

const IGNORED_PATHS = new Set([
  "/api/health",
  "/favicon.ico",
]);

export function analyticsMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (IGNORED_PATHS.has(req.path)) {
    return next();
  }

  const startTime = Date.now();

  res.on("finish", () => {
    const durationMs = Date.now() - startTime;
    const userId = (req as Request & { user?: { id: string } }).user?.id;

    // Track slow requests, errors, or standard API calls
    if (res.statusCode >= 400 || durationMs > 1000 || req.method !== "GET") {
      void AnalyticsService.trackApiRequest(
        req.method,
        req.path,
        res.statusCode,
        durationMs,
        userId,
      );
    }
  });

  next();
}
