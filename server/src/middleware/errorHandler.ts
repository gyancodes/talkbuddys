import { Request, Response, NextFunction } from "express";
import { AppError } from "../errors/AppError.js";
import { logger, logSecurity } from "../lib/logger.js";
import { recordError } from "../services/MonitoringService.js";

// ─── Error Classification ──────────────────────────────────────────
enum ErrorType {
  OPERATIONAL = "operational",     // Expected errors we handle (validation, auth)
  PROGRAMMER = "programmer",       // Bugs in code
  EXTERNAL = "external",           // Third-party service failures
}

/**
 * Determines the type of error for appropriate handling
 */
function classifyError(error: Error): ErrorType {
  // Operational errors are expected and handled
  if (error instanceof AppError) {
    return ErrorType.OPERATIONAL;
  }
  
  // Database, network, and external service errors
  const errorMessage = error.message.toLowerCase();
  if (
    errorMessage.includes("database") ||
    errorMessage.includes("connection") ||
    errorMessage.includes("timeout") ||
    errorMessage.includes("network") ||
errorMessage.includes("external")
  ) {
    return ErrorType.EXTERNAL;
  }
  
  // Everything else is likely a programmer error
  return ErrorType.PROGRAMMER;
}

/**
 * Determines if error should trigger security alert
 */
function isSecurityRelevant(error: Error): boolean {
  const securityPatterns = [
    /unauthorized/i,
    /forbidden/i,
    /authentication/i,
    /authorization/i,
    /access denied/i,
    /invalid token/i,
    /session.*expired/i,
    /blocked/i,
  ];
  
  return securityPatterns.some(pattern => pattern.test(error.message));
}

/**
 * Extracts useful context from request for logging
 */
function extractRequestContext(req: Request): Record<string, any> {
  return {
    requestId: req.headers["x-request-id"],
    method: req.method,
    path: req.path,
    query: req.query,
    params: req.params,
    ip: req.ip || req.socket.remoteAddress,
    userAgent: req.headers["user-agent"],
    contentType: req.headers["content-type"],
  };
}

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const requestContext = extractRequestContext(req);
  const errorType = classifyError(err);
  const isSecurity = isSecurityRelevant(err);

  recordError(
    errorType === ErrorType.OPERATIONAL ? "warn" : "error",
    err.message,
    err.stack,
  );
  
  // ─── Security Events ────────────────────────────────────────────
  if (isSecurity) {
    logSecurity("security_event", {
      errorType,
      errorMessage: err.message,
      ...requestContext,
    });
  }
  
  // ─── Error Logging Based on Type ────────────────────────────────
  switch (errorType) {
    case ErrorType.OPERATIONAL:
      // Expected errors - log at warn level
      if (err instanceof AppError) {
        logger.warn(
          {
            code: err.code,
            statusCode: err.statusCode,
            errorType,
            ...requestContext,
          },
          err.message,
        );
      }
      break;
      
    case ErrorType.EXTERNAL:
      // External service failures - log at error but include context
      logger.error(
        {
          errorType,
          errorName: err.name,
          errorMessage: err.message,
          stack: err.stack,
          ...requestContext,
        },
        "External service failure",
      );
      break;
      
    case ErrorType.PROGRAMMER:
      // Bugs in code - log at error with full stack
      logger.error(
        {
          errorType,
          errorName: err.name,
          errorMessage: err.message,
          stack: err.stack,
          ...requestContext,
        },
        "Unhandled internal error",
      );
      
      // In production, don't expose internal error details
      if (process.env.NODE_ENV === "production") {
        res.status(500).json({
          success: false,
          error: {
            code: "INTERNAL_ERROR",
            message: "An unexpected error occurred",
            requestId: requestContext.requestId,
          },
        });
        return;
      }
      
      // In development, show more details
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: err.message,
          stack: err.stack,
          errorType: ErrorType.PROGRAMMER,
        },
      });
      return;
  }
  
  // ─── Response ──────────────────────────────────────────────────
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        requestId: requestContext.requestId,
      },
    });
    return;
  }
  
  // Generic fallback for external errors
  res.status(503).json({
    success: false,
    error: {
      code: "SERVICE_UNAVAILABLE",
      message: "Service temporarily unavailable",
      requestId: requestContext.requestId,
    },
  });
};

// ─── Async Error Wrapper ────────────────────────────────────────
/**
 * Wrapper to catch async errors in route handlers
 * Usage: router.get('/', asyncHandler(async (req, res) => {...}))
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// ─── Not Found Handler ───────────────────────────────────────────
export function notFoundHandler(req: Request, res: Response): void {
  logger.warn(
    {
      method: req.method,
      path: req.path,
      ip: req.ip,
    },
    "Route not found",
  );
  
  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.path} not found`,
    },
  });
}
