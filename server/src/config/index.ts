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

export const config = {
  port: Number(process.env.PORT) || 3001,
  nodeEnv: optionalEnv("NODE_ENV", "development"),
  corsOrigins: optionalEnv("CORS_ORIGIN", "http://localhost:5173")
    .split(",")
    .map((o) => o.trim()),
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
    if (!config.redis.url) issues.push("REDIS_URL");

    if (issues.length > 0) {
      throw new Error(
        `Missing required environment variables: ${issues.join(", ")}`,
      );
    }
  }
}
