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

function razorpayEnv(
  testKey: string,
  liveKey: string,
  defaultValue: string,
): string {
  const preferTestKeys = process.env.NODE_ENV !== "production";
  const primaryKey = preferTestKeys ? testKey : liveKey;
  const fallbackKey = preferTestKeys ? liveKey : testKey;

  return process.env[primaryKey] || process.env[fallbackKey] || defaultValue;
}

function numberEnv(key: string, defaultValue: number): number {
  const raw = process.env[key];
  if (!raw) return defaultValue;

  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : defaultValue;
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
  corsOrigins: parseOrigins(optionalEnv("CORS_ORIGIN", defaultDevCorsOrigins)),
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

  startup: {
    dependencyTimeoutMs: numberEnv("STARTUP_DEPENDENCY_TIMEOUT_MS", 4000),
    slowPhaseWarnMs: numberEnv("STARTUP_SLOW_PHASE_WARN_MS", 1200),
  },

  logging: {
    slowRequestWarnMs: numberEnv("LOG_SLOW_REQUEST_MS", 1000),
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
    keyId: razorpayEnv(
      "RAZORPAY_TEST_KEY_ID",
      "RAZORPAY_KEY_ID",
      "mock_key_id",
    ),
    keySecret: razorpayEnv(
      "RAZORPAY_TEST_KEY_SECRET",
      "RAZORPAY_KEY_SECRET",
      "mock_key_secret",
    ),
    webhookSecret: razorpayEnv(
      "RAZORPAY_TEST_WEBHOOK_SECRET",
      "RAZORPAY_WEBHOOK_SECRET",
      "mock_webhook_secret",
    ),
  },

  wallet: {
    /** How many credits per 1 INR. Default: 1 INR = 1 credit */
    creditConversionRate: Number(process.env.CREDIT_CONVERSION_RATE) || 1,
    /** Minimum recharge amount in INR */
    minRechargeAmount: Number(process.env.MIN_RECHARGE_AMOUNT) || 50,
    /** Maximum recharge amount in INR */
    maxRechargeAmount: Number(process.env.MAX_RECHARGE_AMOUNT) || 50000,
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

    if (issues.length > 0) {
      throw new Error(
        `Missing required environment variables: ${issues.join(", ")}`,
      );
    }
  }
}
