import { Request, Response, NextFunction } from "express";
import { AppError } from "../errors/AppError.js";
import { log, logSecurity } from "../lib/logger.js";
import { recordError } from "../services/MonitoringService.js";

enum ErrorType {
  OPERATIONAL = "operational",
  PROGRAMMER = "programmer",
  EXTERNAL = "external",
}

function classifyError(error: Error): ErrorType {
  if (error instanceof AppError) {
    return ErrorType.OPERATIONAL;
  }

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

  return ErrorType.PROGRAMMER;
}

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

  return securityPatterns.some((pattern) => pattern.test(error.message));
}

function extractRequestContext(req: Request): Record<string, unknown> {
  const requestId = req.requestId ?? req.headers["x-request-id"];
  return {
    requestId: Array.isArray(requestId) ? requestId[0] : requestId,
    method: req.method,
    path: req.path,
    route: req.route ? `${req.baseUrl}${req.route.path}` : req.path,
    query: req.query,
    params: req.params,
    ip: req.ip || req.socket.remoteAddress,
    userAgent: req.headers["user-agent"],
    userId: (req as Request & { user?: { id: string } }).user?.id,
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

  if (isSecurity) {
    logSecurity("security_event", {
      errorType,
      errorMessage: err.message,
      ...requestContext,
    });
  }

  switch (errorType) {
    case ErrorType.OPERATIONAL:
      if (err instanceof AppError) {
        log.errors.warn(
          {
            err,
            errorType,
            code: err.code,
            statusCode: err.statusCode,
            ...requestContext,
          },
          err.message,
        );
      }
      break;

    case ErrorType.EXTERNAL:
      log.errors.error(
        {
          err,
          errorType,
          ...requestContext,
        },
        "External service failure",
      );
      break;

    case ErrorType.PROGRAMMER:
      log.errors.error(
        {
          err,
          errorType,
          ...requestContext,
        },
        "Unhandled internal error",
      );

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

  res.status(503).json({
    success: false,
    error: {
      code: "SERVICE_UNAVAILABLE",
      message: "Service temporarily unavailable",
      requestId: requestContext.requestId,
    },
  });
};

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req: Request, res: Response): void {
  const requestId = req.requestId ?? req.headers["x-request-id"];

  log.api.warn(
    {
      requestId: Array.isArray(requestId) ? requestId[0] : requestId,
      method: req.method,
      path: req.path,
      route: req.originalUrl?.split("?")[0],
      ip: req.ip,
    },
    "Route not found",
  );

  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.path} not found`,
      requestId: Array.isArray(requestId) ? requestId[0] : requestId,
    },
  });
}
