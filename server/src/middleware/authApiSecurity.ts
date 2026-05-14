import { Request, Response, NextFunction } from "express";
import { logger, logSecurity } from "../lib/logger.js";

const ALLOWED_AUTH_CONTENT_TYPES = [
  "application/json",
  "application/x-www-form-urlencoded",
];

const SIGN_IN_FIELDS = new Set([
  "email",
  "password",
  "callbackURL",
  "rememberMe",
]);

const SIGN_UP_FIELDS = new Set([
  "name",
  "email",
  "password",
  "image",
  "callbackURL",
  "rememberMe",
  "role",
]);

const SAFE_SIGNUP_ROLES = new Set(["user", "companion"]);
const DANGEROUS_BODY_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

type RequestBody = Record<string, unknown>;

function authError(
  req: Request,
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: unknown,
): void {
  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      requestId: req.headers["x-request-id"],
      ...(details ? { details } : {}),
    },
  });
}

function isPlainBody(value: unknown): value is RequestBody {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasDangerousKey(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((nested) => hasDangerousKey(nested));
  }

  if (!isPlainBody(value)) return false;

  for (const [key, nested] of Object.entries(value)) {
    if (DANGEROUS_BODY_KEYS.has(key)) return true;
    if (hasDangerousKey(nested)) return true;
  }

  return false;
}

function getUnknownFields(body: RequestBody, allowed: Set<string>): string[] {
  return Object.keys(body).filter((field) => !allowed.has(field));
}

function normalizeAuthBody(body: RequestBody): void {
  if (typeof body.email === "string") {
    body.email = body.email.trim().toLowerCase();
  }

  if (typeof body.name === "string") {
    body.name = body.name.trim().replace(/\s+/g, " ");
  }

  if (typeof body.callbackURL === "string") {
    body.callbackURL = body.callbackURL.trim();
  }

  if (typeof body.image === "string") {
    body.image = body.image.trim();
  }
}

function isSafeCallbackUrl(rawUrl: unknown, req: Request): boolean {
  if (rawUrl === undefined) return true;
  if (typeof rawUrl !== "string" || rawUrl.length > 2048) return false;
  if (rawUrl.startsWith("/")) return !rawUrl.startsWith("//");

  try {
    const parsed = new URL(rawUrl);
    const origin = req.headers.origin;
    return typeof origin === "string" && parsed.origin === origin;
  } catch {
    return false;
  }
}

function isSafeImageUrl(rawUrl: unknown): boolean {
  if (rawUrl === undefined || rawUrl === "") return true;
  if (typeof rawUrl !== "string" || rawUrl.length > 2048) return false;

  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isStrongSignupPassword(password: unknown): boolean {
  if (typeof password !== "string") return false;
  if (password.length < 10 || password.length > 128) return false;

  const hasLowercase = /[a-z]/.test(password);
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  return hasLowercase && hasUppercase && hasNumber && hasSymbol;
}

function validateCommonAuthBody(
  req: Request,
  res: Response,
  body: RequestBody,
  allowedFields: Set<string>,
): boolean {
  if (hasDangerousKey(body)) {
    logSecurity("auth_body_pollution_attempt", {
      path: req.originalUrl,
      ip: req.ip,
    });
    authError(req, res, 400, "BAD_REQUEST", "Invalid request body");
    return false;
  }

  const unknownFields = getUnknownFields(body, allowedFields);
  if (unknownFields.length > 0) {
    authError(req, res, 400, "VALIDATION_ERROR", "Unsupported auth fields", {
      fields: unknownFields,
    });
    return false;
  }

  normalizeAuthBody(body);

  if (!isSafeCallbackUrl(body.callbackURL, req)) {
    authError(req, res, 400, "VALIDATION_ERROR", "Invalid callback URL");
    return false;
  }

  return true;
}

function validateSignInBody(
  req: Request,
  res: Response,
  body: RequestBody,
): boolean {
  if (!validateCommonAuthBody(req, res, body, SIGN_IN_FIELDS)) return false;

  if (typeof body.email !== "string" || typeof body.password !== "string") {
    authError(req, res, 400, "VALIDATION_ERROR", "Email and password are required");
    return false;
  }

  return true;
}

function validateSignUpBody(
  req: Request,
  res: Response,
  body: RequestBody,
): boolean {
  if (!validateCommonAuthBody(req, res, body, SIGN_UP_FIELDS)) return false;

  if (
    typeof body.name !== "string" ||
    typeof body.email !== "string" ||
    typeof body.password !== "string"
  ) {
    authError(req, res, 400, "VALIDATION_ERROR", "Name, email, and password are required");
    return false;
  }

  if (!isStrongSignupPassword(body.password)) {
    authError(
      req,
      res,
      400,
      "WEAK_PASSWORD",
      "Password must be 10-128 characters and include uppercase, lowercase, number, and symbol",
    );
    return false;
  }

  if (body.role !== undefined && typeof body.role !== "string") {
    authError(req, res, 400, "VALIDATION_ERROR", "Invalid account role");
    return false;
  }

  if (typeof body.role === "string" && !SAFE_SIGNUP_ROLES.has(body.role)) {
    logSecurity("blocked_privileged_signup_role", {
      attemptedRole: body.role,
      email: body.email,
      ip: req.ip,
    });
    authError(req, res, 403, "FORBIDDEN", "Invalid account role");
    return false;
  }

  if (!isSafeImageUrl(body.image)) {
    authError(req, res, 400, "VALIDATION_ERROR", "Invalid image URL");
    return false;
  }

  return true;
}

function hasAllowedContentType(req: Request): boolean {
  const contentType = req.headers["content-type"];
  if (typeof contentType !== "string") return false;
  const normalized = contentType.split(";")[0].trim().toLowerCase();
  return ALLOWED_AUTH_CONTENT_TYPES.includes(normalized);
}

function hasDeclaredBody(req: Request): boolean {
  const contentLength = req.headers["content-length"];
  const transferEncoding = req.headers["transfer-encoding"];

  if (typeof transferEncoding === "string" && transferEncoding.length > 0) {
    return true;
  }

  if (typeof contentLength !== "string") return false;
  const parsedLength = Number(contentLength);
  return Number.isFinite(parsedLength) && parsedLength > 0;
}

export const authApiSecurity = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Vary", "Origin");

  if (req.method === "OPTIONS") {
    next();
    return;
  }

  const path = req.path.replace(/\/+$/, "") || "/";
  const shouldValidateBody =
    req.method === "POST" &&
    (path === "/sign-in/email" || path === "/sign-up/email");

  if (
    MUTATING_METHODS.has(req.method) &&
    (shouldValidateBody || hasDeclaredBody(req)) &&
    !hasAllowedContentType(req)
  ) {
    authError(
      req,
      res,
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Auth requests must use application/json or application/x-www-form-urlencoded",
    );
    return;
  }

  if (!shouldValidateBody) {
    next();
    return;
  }

  if (!isPlainBody(req.body)) {
    logger.warn(
      { path: req.originalUrl, ip: req.ip },
      "Rejected auth request with non-object body",
    );
    authError(req, res, 400, "VALIDATION_ERROR", "Invalid request body");
    return;
  }

  const isValid =
    path === "/sign-in/email"
      ? validateSignInBody(req, res, req.body)
      : validateSignUpBody(req, res, req.body);

  if (!isValid) return;
  next();
};
