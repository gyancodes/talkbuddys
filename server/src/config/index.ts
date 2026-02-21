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

const defaultDevCorsOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:5175",
].join(",");

function parseOrigins(rawOrigins: string): string[] {
  return [...new Set(rawOrigins.split(",").map((o) => o.trim()).filter(Boolean))];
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
  },

  auth: {
    secret: requiredEnv("BETTER_AUTH_SECRET"),
    baseUrl: optionalEnv("BETTER_AUTH_URL", "http://localhost:3001"),
  },

  redis: {
    url: optionalEnv("REDIS_URL", "redis://localhost:6379"),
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
    keyId: optionalEnv("RAZORPAY_KEY_ID", "mock_key_id"),
    keySecret: optionalEnv("RAZORPAY_KEY_SECRET", "mock_key_secret"),
    webhookSecret: optionalEnv("RAZORPAY_WEBHOOK_SECRET", "mock_webhook_secret"),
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
    if (!config.redis.url) issues.push("REDIS_URL");

    if (issues.length > 0) {
      throw new Error(
        `Missing required environment variables: ${issues.join(", ")}`,
      );
    }
  }
}
