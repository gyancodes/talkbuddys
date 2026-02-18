import pino from "pino";
import { config } from "../config/index.js";

// ─── Sensitive Fields Redaction ────────────────────────────────────
const SENSITIVE_FIELDS = [
  "password",
  "passwordHash",
  "token",
  "accessToken",
  "refreshToken",
  "idToken",
  "authorization",
  "cookie",
  "creditCard",
  "cvv",
  "ssn",
  "apiKey",
  "secret",
  "privateKey",
];

const SENSITIVE_HEADERS = [
  "authorization",
  "cookie",
  "x-api-key",
  "x-auth-token",
];

/**
 * Redacts sensitive information from objects to prevent PII leakage in logs
 */
function redactSensitiveData(obj: any): any {
  if (!obj) return obj;
  
  if (typeof obj === "string") {
    // Redact common patterns
    return obj
      .replace(/([\w-]+)=[^\s&]+/g, '$1="[REDACTED]"')
      .replace(/Bearer\s+[\w.-]+/g, "Bearer [REDACTED]")
      .replace(/token=[^\s&]+/g, "token=[REDACTED]");
  }
  
  if (typeof obj !== "object") return obj;
  
  const redacted: Record<string, any> = Array.isArray(obj) ? [] : {};
  
  for (const key of Object.keys(obj)) {
    const lowerKey = key.toLowerCase();
    
    // Skip sensitive fields
    if (SENSITIVE_FIELDS.some(f => lowerKey.includes(f.toLowerCase()))) {
      redacted[key] = "[REDACTED]";
      continue;
    }
    
    // Recursively redact nested objects
    if (typeof obj[key] === "object" && obj[key] !== null) {
      redacted[key] = redactSensitiveData(obj[key]);
    } else {
      redacted[key] = obj[key];
    }
  }
  
  return redacted;
}

// ─── Custom Serializers ───────────────────────────────────────────
export const serializers = {
  err: pino.stdSerializers.err,
  req: (req: any) => {
    const headers = { ...req.headers };
    
    // Redact sensitive headers
    for (const header of SENSITIVE_HEADERS) {
      if (headers[header]) {
        headers[header] = "[REDACTED]";
      }
    }
    
    return {
      method: req.method,
      url: req.url,
      path: req.path,
      parameters: req.params,
      headers,
      remoteAddress: req.remoteAddress,
      remotePort: req.remotePort,
    };
  },
  res: (res: any) => ({
    statusCode: res.statusCode,
    headers: res.headers,
  }),
};

// ─── Create Logger ────────────────────────────────────────────────
export const logger = pino({
  level: config.nodeEnv === "production" ? "info" : "debug",
  
  // Pretty print in development
  transport:
    config.nodeEnv !== "production"
      ? {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:yyyy-mm-dd HH:MM:ss.l",
            ignore: "pid,hostname",
            singleLine: false,
            errorProps: "summary",
          },
        }
      : undefined,

  // Formatters for structured JSON output
  formatters: {
    level: (label) => ({ level: label }),
    bindings: (bindings) => ({
      service: "talkbuddys-server",
      env: config.nodeEnv,
      ...bindings,
    }),
  },

  // Base context added to all logs
  base: {
    service: "talkbuddys-server",
    env: config.nodeEnv,
  },

  // ISO timestamp
  timestamp: pino.stdTimeFunctions.isoTime,

  // Serializers
  serializers,

  // Redact sensitive data in all logs
  redact: {
    paths: SENSITIVE_FIELDS.map(f => `*.${f}`),
    censor: "[REDACTED]",
  },
});

// ─── Audit Logger ────────────────────────────────────────────────
// Separate logger for business-critical events
export const auditLogger = logger.child({ type: "audit" });

/**
 * Log audit events (login, payment, important user actions)
 */
export function logAudit(
  event: string,
  userId: string | undefined,
  metadata: Record<string, any> = {}
): void {
  auditLogger.info({
    auditEvent: event,
    userId,
    timestamp: new Date().toISOString(),
    metadata: redactSensitiveData(metadata),
  }, `Audit: ${event}`);
}

/**
 * Log security-related events
 */
export function logSecurity(
  event: string,
  metadata: Record<string, any> = {}
): void {
  logger.warn({
    securityEvent: event,
    timestamp: new Date().toISOString(),
    metadata: redactSensitiveData(metadata),
  }, `Security: ${event}`);
}

/**
 * Create a child logger with additional context
 */
export function createLogger(context: Record<string, any>): pino.Logger {
  return logger.child(redactSensitiveData(context));
}
