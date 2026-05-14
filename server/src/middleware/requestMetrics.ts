import type { Request, Response, NextFunction } from "express";
import { recordResponseTime } from "../services/MonitoringService.js";

/**
 * Records response times for the admin monitoring API (no log lines).
 * Slow requests are already elevated to `warn` by `pino-http` `customLogLevel`.
 */
export function requestMetricsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const startedAt = process.hrtime.bigint();

  res.on("finish", () => {
    const durationMs = Number(
      (process.hrtime.bigint() - startedAt) / BigInt(1_000_000),
    );
    const path = req.originalUrl || req.url || req.path;
    recordResponseTime(path, durationMs, res.statusCode);
  });

  next();
}
