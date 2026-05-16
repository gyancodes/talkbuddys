import type { NextFunction, Request, Response } from "express";

type JsonBody = Record<string, unknown>;

const DEFAULT_SUCCESS_MESSAGES: Record<number, string> = {
  200: "Request completed successfully",
  201: "Resource created successfully",
  202: "Request accepted",
  204: "Request completed successfully",
};

const DEFAULT_ERROR_MESSAGES: Record<number, string> = {
  400: "Bad request",
  401: "Authentication required",
  402: "Payment required",
  403: "Forbidden",
  404: "Resource not found",
  409: "Conflict",
  429: "Too many requests",
  500: "Internal server error",
  503: "Service unavailable",
};

function isPlainObject(value: unknown): value is JsonBody {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function defaultSuccessMessage(statusCode: number): string {
  return DEFAULT_SUCCESS_MESSAGES[statusCode] ?? "Request completed successfully";
}

function defaultErrorMessage(statusCode: number): string {
  return DEFAULT_ERROR_MESSAGES[statusCode] ?? "Request failed";
}

function extractErrorDetails(error: unknown): {
  message?: string;
  code?: string;
  errors?: unknown[];
  details?: unknown;
  requestId?: unknown;
} {
  if (typeof error === "string") {
    return { message: error };
  }

  if (!isPlainObject(error)) {
    return {};
  }

  return {
    message: typeof error.message === "string" ? error.message : undefined,
    code: typeof error.code === "string" ? error.code : undefined,
    errors: Array.isArray(error.errors) ? error.errors : undefined,
    details: error.details,
    requestId: error.requestId,
  };
}

function successEnvelope(body: unknown, statusCode: number): JsonBody {
  if (isPlainObject(body) && body.success === true) {
    const {
      success: _success,
      message,
      data,
      meta,
      error: _error,
      ...rest
    } = body;

    const payloadData =
      data !== undefined
        ? data
        : Object.keys(rest).length > 0
          ? rest
          : null;

    return {
      success: true,
      message:
        typeof message === "string" ? message : defaultSuccessMessage(statusCode),
      data: payloadData,
      meta: isPlainObject(meta) ? meta : {},
      error: null,
    };
  }

  return {
    success: true,
    message: defaultSuccessMessage(statusCode),
    data: body ?? null,
    meta: {},
    error: null,
  };
}

function errorEnvelope(
  body: unknown,
  statusCode: number,
  req: Request,
): JsonBody {
  const requestId = req.requestId ?? req.headers["x-request-id"];
  const bodyObject = isPlainObject(body) ? body : {};
  const extracted = extractErrorDetails(bodyObject.error);
  const message =
    (typeof bodyObject.message === "string" && bodyObject.message) ||
    extracted.message ||
    defaultErrorMessage(statusCode);
  const errorCode =
    (typeof bodyObject.errorCode === "string" && bodyObject.errorCode) ||
    extracted.code ||
    (statusCode >= 500 ? "INTERNAL_ERROR" : "BAD_REQUEST");
  const errors =
    (Array.isArray(bodyObject.errors) && bodyObject.errors) ||
    extracted.errors ||
    (Array.isArray(extracted.details) ? extracted.details : []);

  return {
    success: false,
    message,
    data: null,
    meta: {},
    errors,
    errorCode,
    error: {
      code: errorCode,
      message,
      requestId: extracted.requestId ?? requestId,
      ...(extracted.details !== undefined ? { details: extracted.details } : {}),
    },
  };
}

function shouldSkipEnvelope(req: Request, res: Response): boolean {
  if (!req.originalUrl.startsWith("/api")) return true;
  if (req.originalUrl.startsWith("/api/auth")) return true;
  if (req.originalUrl.startsWith("/api/wallet/webhook")) return true;
  const contentType = res.getHeader("content-type");
  return typeof contentType === "string" && contentType.includes("text/csv");
}

export function apiResponseMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const originalJson = res.json.bind(res);

  res.json = (body: unknown): Response => {
    if (shouldSkipEnvelope(req, res)) {
      return originalJson(body);
    }

    const statusCode = res.statusCode || 200;
    const normalized =
      statusCode >= 400 ||
      (isPlainObject(body) && body.success === false) ||
      (isPlainObject(body) && "error" in body && !("data" in body))
        ? errorEnvelope(body, statusCode, req)
        : successEnvelope(body, statusCode);

    return originalJson(normalized);
  };

  next();
}

export function sendSuccess(
  res: Response,
  message: string,
  data: unknown = null,
  meta: JsonBody = {},
  statusCode = 200,
): Response {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta,
    error: null,
  });
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  errorCode: string,
  errors: unknown[] = [],
): Response {
  return res.status(statusCode).json({
    success: false,
    message,
    errors,
    errorCode,
  });
}
