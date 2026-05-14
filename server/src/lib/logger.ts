import pino from "pino";
import { config } from "../config/index.js";

/** Log routing for dashboards and tail filters (e.g. `channel:api`). */
export type LogChannel = "app" | "api" | "db" | "auth" | "error" | "security";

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

/** Between pino `info` (30) and `warn` (40) for high-signal positive events. */
const CUSTOM_LEVELS = { success: 35 } as const;

function redactSensitiveData(obj: unknown): unknown {
  if (obj == null) return obj;

  if (typeof obj === "string") {
    return obj
      .replace(/([\w-]+)=[^\s&]+/g, '$1="[REDACTED]"')
      .replace(/Bearer\s+[\w.-]+/g, "Bearer [REDACTED]")
      .replace(/token=[^\s&]+/g, "token=[REDACTED]");
  }

  if (typeof obj !== "object") return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => redactSensitiveData(item));
  }

  const source = obj as Record<string, unknown>;
  const redacted: Record<string, unknown> = {};

  for (const key of Object.keys(source)) {
    const lowerKey = key.toLowerCase();

    if (SENSITIVE_FIELDS.some((f) => lowerKey.includes(f.toLowerCase()))) {
      redacted[key] = "[REDACTED]";
      continue;
    }

    const val = source[key];
    if (typeof val === "object" && val !== null) {
      redacted[key] = redactSensitiveData(val);
    } else {
      redacted[key] = val;
    }
  }

  return redacted;
}

export type RootLogger = pino.Logger & { success: pino.LogFn };

function createRootLogger(): RootLogger {
  const isProd = config.nodeEnv === "production";

  const base = pino({
    level: config.logging.level,
    customLevels: CUSTOM_LEVELS,
    useOnlyCustomLevels: false,

    transport: isProd
      ? undefined
      : {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:yyyy-mm-dd HH:MM:ss.l",
            ignore: "pid,hostname",
            singleLine: false,
            messageFormat: "{channel} {module} | {msg}",
          },
        },

    formatters: {
      level: (label) => ({ level: label }),
      bindings: (bindings) => ({
        service: "talkbuddys-server",
        env: config.nodeEnv,
        ...bindings,
      }),
    },

    base: {
      service: "talkbuddys-server",
      env: config.nodeEnv,
    },

    timestamp: pino.stdTimeFunctions.isoTime,

    serializers: {
      err: pino.stdSerializers.err,
    },

    redact: {
      paths: SENSITIVE_FIELDS.map((f) => `*.${f}`),
      censor: "[REDACTED]",
    },
  });

  return base as unknown as RootLogger;
}

const root = createRootLogger();

function child(channel: LogChannel, extra?: Record<string, unknown>): RootLogger {
  return root.child({ channel, ...extra }) as unknown as RootLogger;
}

/**
 * Domain-scoped loggers. Use these so production JSON is easy to filter
 * (`channel:db`, `channel:auth`, …).
 */
export const log = {
  app: child("app"),
  api: child("api"),
  db: child("db"),
  auth: child("auth"),
  /** Operational / handler failures (`channel` remains `"error"` in JSON). */
  errors: child("error"),
  security: child("security"),
};

/** Backward-compatible default: general application events (same as `log.app`). */
export const logger = log.app;

/** High-signal “happy path” events (custom pino level `success`). */
export function logSuccess(
  context: Record<string, unknown>,
  message: string,
): void {
  root.success({ ...context, channel: "app" }, message);
}

const auditLogger = root.child({ channel: "app", audit: true });

export function logAudit(
  event: string,
  userId: string | undefined,
  metadata: Record<string, unknown> = {},
): void {
  auditLogger.info(
    {
      auditEvent: event,
      userId,
      metadata: redactSensitiveData(metadata) as Record<string, unknown>,
    },
    `Audit: ${event}`,
  );
}

export function logSecurity(
  event: string,
  metadata: Record<string, unknown> = {},
): void {
  log.security.warn(
    {
      securityEvent: event,
      metadata: redactSensitiveData(metadata) as Record<string, unknown>,
    },
    `Security: ${event}`,
  );
}

/**
 * Module-scoped logger: adds `module` field for locating call sites in large codebases.
 */
export function createModuleLogger(
  module: string,
  channel: LogChannel = "app",
): RootLogger {
  return root.child({
    channel,
    module,
  }) as unknown as RootLogger;
}

/** Alias for `createModuleLogger` (common naming convention). */
export const createLogger = createModuleLogger;
