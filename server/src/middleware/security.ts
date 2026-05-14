import { Request, Response, NextFunction } from "express";
import { log } from "../lib/logger.js";

/**
 * Adds secure response headers to every API response.
 * Supplements helmet() with auth-specific protections.
 */
export const securityHeaders = (
  _req: Request,
  res: Response,
  next: NextFunction,
): void => {
  // Prevent browsers from MIME-sniffing (helmet does this too, but explicit)
  res.setHeader("X-Content-Type-Options", "nosniff");

  // Prevent clickjacking on auth pages
  res.setHeader("X-Frame-Options", "DENY");

  // Disable browser caching for authenticated API responses
  res.setHeader(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate",
  );
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");

  // Referrer policy — don't leak auth tokens in referer header
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

  // Permissions policy — disable unnecessary browser features
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()",
  );

  next();
};

/**
 * Blocks requests with oversized headers (potential header injection).
 * Legitimate requests rarely exceed these limits.
 */
export const headerSizeGuard = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  // Authorization header max length (tokens rarely exceed 4KB)
  const authHeader = req.headers.authorization || "";
  if (authHeader.length > 4096) {
    log.security.warn(
      { ip: req.ip, length: authHeader.length },
      "Rejected request with oversized Authorization header",
    );
    res.status(400).json({
      success: false,
      error: {
        code: "BAD_REQUEST",
        message: "Request headers too large",
      },
    });
    return;
  }

  // Cookie header max length
  const cookieHeader = req.headers.cookie || "";
  if (cookieHeader.length > 8192) {
    log.security.warn(
      { ip: req.ip, length: cookieHeader.length },
      "Rejected request with oversized Cookie header",
    );
    res.status(400).json({
      success: false,
      error: {
        code: "BAD_REQUEST",
        message: "Request headers too large",
      },
    });
    return;
  }

  next();
};

/**
 * Blocks requests with suspicious User-Agent strings that indicate
 * automated tools commonly used for credential stuffing.
 */
const BLOCKED_USER_AGENTS = [
  "sqlmap",
  "nikto",
  "nessus",
  "masscan",
  "zgrab",
  "gobuster",
  "dirbuster",
];

export const userAgentGuard = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const ua = (req.headers["user-agent"] || "").toLowerCase();

  if (BLOCKED_USER_AGENTS.some((blocked) => ua.includes(blocked))) {
    log.security.warn(
      { ip: req.ip, userAgent: req.headers["user-agent"] },
      "Blocked suspicious user agent",
    );
    res.status(403).json({
      success: false,
      error: {
        code: "FORBIDDEN",
        message: "Request blocked",
      },
    });
    return;
  }

  next();
};
