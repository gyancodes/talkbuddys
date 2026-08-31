import dotenv from "dotenv";
dotenv.config();

function requiredEnv(key: string): string {
  const value = process.env[key];
  if (!value && process.env.NODE_ENV === "production") {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value || "";
}

function optionalEnv(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

function optionalAnyEnv(keys: string[], defaultValue: string): string {
  for (const key of keys) {
    if (process.env[key]) return process.env[key]!;
  }
  return defaultValue;
}

/**
 * Razorpay key resolver — LIVE keys are always preferred.
 * Falls back to the generic key name, then to defaultValue.
 *
 * To switch back to TEST mode, swap the primary/fallback order
 * or set the generic env vars to test values.
 */
function razorpayEnv(
  liveKey: string,
  fallbackKey: string,
  defaultValue: string,
): string {
  // Always prefer live keys — test keys are kept commented out in .env
  return process.env[liveKey] || process.env[fallbackKey] || defaultValue;
}

function numberEnv(key: string, defaultValue: number): number {
  const raw = process.env[key];
  if (!raw) return defaultValue;

  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : defaultValue;
}

const PINO_LEVELS = new Set([
  "fatal",
  "error",
  "warn",
  "info",
  "debug",
  "trace",
  "success",
]);

function parseLogLevel(nodeEnv: string, raw: string | undefined): string {
  const level = raw?.trim().toLowerCase();
  if (level && PINO_LEVELS.has(level)) return level;
  return nodeEnv === "production" ? "info" : "debug";
}

function parseHttpIgnorePaths(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean),
    ),
  ];
}

const defaultDevCorsOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://admin.localhost:5173",
  "http://admin.localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:5175",
  "https://talkbuddys.com",
  "https://www.talkbuddys.com",
  "https://admin.talkbuddys.com",
  "https://api.talkbuddys.com",
].join(",");

function parseOrigins(rawOrigins: string): string[] {
  return [
    ...new Set(
      rawOrigins
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean),
    ),
  ];
}

export const config = {
  port: Number(process.env.PORT) || 3001,
  nodeEnv: optionalEnv("NODE_ENV", "development"),
  /** Number of trusted reverse proxies in front of the app. Controls how many
   *  x-forwarded-for hops express trusts for client IP extraction. Set 0 if the
   *  app is exposed directly (prevents IP spoofing). */
  trustProxy: Number(process.env.TRUST_PROXY) || 1,
  corsOrigins: parseOrigins(
    optionalAnyEnv(["CORS_ORIGIN", "CORS_ORIGINS"], defaultDevCorsOrigins),
  ),
  get corsOrigin(): string {
    return this.corsOrigins[0];
  },

  database: {
    url: requiredEnv("DATABASE_URL"),
    connectionTimeoutMs: numberEnv("DB_CONNECTION_TIMEOUT_MS", 5000),
    idleTimeoutMs: numberEnv("DB_IDLE_TIMEOUT_MS", 10000),
  },

  auth: {
    secret: requiredEnv("BETTER_AUTH_SECRET"),
    baseUrl: optionalEnv("BETTER_AUTH_URL", "http://localhost:3001"),
    cookieDomain: process.env.COOKIE_DOMAIN || undefined,
  },

  email: {
    /** Resend API key (preferred provider). Empty string disables Resend. */
    resendApiKey: optionalEnv("RESEND_API_KEY", ""),
    /** Must use a verified Resend domain in production (never onboarding@resend.dev). */
    resendFromEmail: optionalEnv(
      "RESEND_FROM_EMAIL",
      "TalkBuddys <no-reply@auth.talkbuddys.com>",
    ),
    smtpHost: optionalEnv("SMTP_HOST", ""),
    smtpPort: numberEnv("SMTP_PORT", 587),
    smtpSecure: optionalEnv("SMTP_SECURE", "false") === "true",
    smtpUser: optionalEnv("SMTP_USER", ""),
    smtpPass: optionalEnv("SMTP_PASS", ""),
    fromEmail: optionalEnv("SMTP_FROM_EMAIL", "no-reply@talkbuddys.com"),
    fromName: optionalEnv("SMTP_FROM_NAME", "TalkBuddys"),
    /** Where password-reset links point (client app). */
    appBaseUrl: optionalEnv("APP_BASE_URL", "http://localhost:5173"),
  },

  startup: {
    dependencyTimeoutMs: numberEnv("STARTUP_DEPENDENCY_TIMEOUT_MS", 4000),
    slowPhaseWarnMs: numberEnv("STARTUP_SLOW_PHASE_WARN_MS", 1200),
  },

  logging: {
    level: parseLogLevel(
      optionalEnv("NODE_ENV", "development"),
      process.env.LOG_LEVEL,
    ),
    slowRequestWarnMs: numberEnv("LOG_SLOW_REQUEST_MS", 1000),
    /** Access-log suppression (comma-separated). Use `/prefix/*` for prefixes. */
    httpIgnorePaths: parseHttpIgnorePaths(
      optionalEnv("LOG_HTTP_IGNORE", "/api/health,/api/auth/*"),
    ),
    /** When true, logs pool connect/acquire/remove at debug (can be noisy). */
    logDbPoolEvents: optionalEnv("LOG_DB_POOL_EVENTS", "false") === "true",
  },

  videoSdk: {
    apiKey: requiredEnv("VIDEO_SDK_API_KEY"),
    secret: requiredEnv("VIDEO_SDK_SECRET"),
    tokenExpiry: Number(process.env.VIDEO_SDK_TOKEN_EXPIRY) || 600,
  },

  agora: {
    appId: requiredEnv("AGORA_APP_ID"),
    appCertificate: requiredEnv("AGORA_APP_CERTIFICATE"),
    tokenExpiry: Number(process.env.AGORA_TOKEN_EXPIRY) || 3600, // 1 hour default
  },

  razorpay: {
    // ── LIVE keys (active) ──────────────────────────────────────
    keyId: razorpayEnv(
      "RAZORPAY_KEY_ID",
      "RAZORPAY_LIVE_KEY_ID",
      "",
    ),
    keySecret: razorpayEnv(
      "RAZORPAY_KEY_SECRET",
      "RAZORPAY_LIVE_KEY_SECRET",
      "",
    ),
    webhookSecret: razorpayEnv(
      "RAZORPAY_WEBHOOK_SECRET",
      "RAZORPAY_LIVE_WEBHOOK_SECRET",
      "",
    ),
    // ── TEST keys (uncomment below & comment above to revert) ──
    // keyId: razorpayEnv("RAZORPAY_TEST_KEY_ID", "RAZORPAY_KEY_ID", ""),
    // keySecret: razorpayEnv("RAZORPAY_TEST_KEY_SECRET", "RAZORPAY_KEY_SECRET", ""),
    // webhookSecret: razorpayEnv("RAZORPAY_TEST_WEBHOOK_SECRET", "RAZORPAY_WEBHOOK_SECRET", ""),
  },

  wallet: {
    /** How many credits per 1 INR. Default: 1 INR = 1 credit */
    creditConversionRate: Number(process.env.CREDIT_CONVERSION_RATE) || 1,
    /** Minimum recharge amount in INR */
    minRechargeAmount: Number(process.env.MIN_RECHARGE_AMOUNT) || 50,
    /** Maximum recharge amount in INR */
    maxRechargeAmount: Number(process.env.MAX_RECHARGE_AMOUNT) || 50000,
  },

  push: {
    firebase: {
      serviceAccountPath: optionalEnv("FIREBASE_SERVICE_ACCOUNT_PATH", ""),
      projectId: optionalEnv("FIREBASE_PROJECT_ID", ""),
      clientEmail: optionalEnv("FIREBASE_CLIENT_EMAIL", ""),
      privateKey: optionalEnv("FIREBASE_PRIVATE_KEY", ""),
      /** Storage bucket for user-uploaded files (e.g. avatars). */
      storageBucket: optionalEnv("FIREBASE_STORAGE_BUCKET", ""),
    },
  },

  /** Cloudflare R2 — free tier: 10 GB storage/mo, zero egress. */
  r2: {
    accountId: optionalEnv("R2_ACCOUNT_ID", ""),
    accessKeyId: optionalEnv("R2_ACCESS_KEY_ID", ""),
    secretAccessKey: optionalEnv("R2_SECRET_ACCESS_KEY", ""),
    bucket: optionalEnv("R2_BUCKET", ""),
    /**
     * Public base URL where uploaded files are served from.
     * For a custom domain: https://cdn.yourdomain.com
     * For the r2.dev public bucket URL: https://pub-<hash>.r2.dev
     * (Enable "Public Access" on the bucket in the Cloudflare dashboard.)
     */
    publicUrl: optionalEnv("R2_PUBLIC_URL", "").replace(/\/+$/, ""),
  },

  databuddy: {
    apiKey: optionalEnv("DATABUDDY_API_KEY", ""),
    clientId: optionalAnyEnv(
      ["DATABUDDY_CLIENT_ID", "DATABUDDY_WEBSITE_ID"],
      "53c79234-bd08-41ee-acca-d464da7568ee",
    ),
    apiUrl: optionalEnv("DATABUDDY_API_URL", "https://basket.databuddy.cc"),
    disabled: optionalEnv("DATABUDDY_DISABLED", "false") === "true",
  },
};

/**
 * Validates all critical config values on startup.
 * Throws in production if any required value is missing.
 */
export function validateConfig(): void {
  const issues: string[] = [];

  if (config.nodeEnv === "production") {
    if (!config.database.url) issues.push("DATABASE_URL");
    if (!config.auth.secret) issues.push("BETTER_AUTH_SECRET");
    if (!config.videoSdk.secret) issues.push("VIDEO_SDK_SECRET");
    if (!config.agora.appId) issues.push("AGORA_APP_ID");
    if (!config.agora.appCertificate) issues.push("AGORA_APP_CERTIFICATE");

    // Resend must use a verified domain — never the test-only onboarding address.
    if (config.email.resendApiKey) {
      if (config.email.resendFromEmail.includes("onboarding@resend.dev")) {
        throw new Error(
          "RESEND_FROM_EMAIL must use a verified Resend domain in production " +
            "(not onboarding@resend.dev). Verify a domain at https://resend.com/domains " +
            "and set RESEND_FROM_EMAIL to something like 'TalkBuddys <auth@yourdomain.com>'.",
        );
      }
    }

    if (issues.length > 0) {
      throw new Error(
        `Missing required environment variables: ${issues.join(", ")}`,
      );
    }
  }
}
