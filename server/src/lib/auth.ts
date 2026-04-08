import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/node-postgres";
import { compatDb, pool } from "./db.js";
import { config } from "../config/index.js";
import { logger } from "./logger.js";
import * as schema from "../db/schema.js";
import { authUserCompat, profileCompat } from "../db/compatSchema.js";
import {
  DEFAULT_VIDEO_CALL_RATE,
  DEFAULT_VOICE_CALL_RATE,
} from "../constants/callRates.js";

const authDb = drizzle(pool);

export const auth = betterAuth({
  database: drizzleAdapter(authDb, {
    provider: "pg",
    schema: {
      user: authUserCompat,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  secret: config.auth.secret,
  baseURL: config.auth.baseUrl,
  basePath: "/api/auth",
  trustedOrigins: config.corsOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "user",
        input: true, // Allow role to be set during signup
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh session every 24h
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
    cookie: {
      sameSite: config.nodeEnv === "production" ? "none" : "lax",
      secure: config.nodeEnv === "production",
      ...(config.auth.cookieDomain ? { domain: config.auth.cookieDomain } : {}),
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          // Auto-create profile for companion accounts with verified status
          const userRole = (user as any).role;
          if (userRole === "companion") {
            try {
              await compatDb
                .insert(profileCompat)
                .values({
                  userId: user.id,
                  verified: true,
                  verificationStatus: "approved",
                  presenceState: "offline",
                  isOnline: false,
                  priceVoice: DEFAULT_VOICE_CALL_RATE,
                  priceVideo: DEFAULT_VIDEO_CALL_RATE,
                })
                .onConflictDoUpdate({
                  target: profileCompat.userId,
                  set: {
                    verified: true,
                    verificationStatus: "approved",
                    updatedAt: new Date(),
                  },
                });
              logger.info(
                { userId: user.id },
                "Auto-created verified profile for companion",
              );
            } catch (error) {
              logger.error(
                { error, userId: user.id },
                "Failed to auto-create companion profile",
              );
            }
          } else {
            // Create a basic profile for regular users too
            try {
              await compatDb
                .insert(profileCompat)
                .values({
                  userId: user.id,
                  presenceState: "offline",
                  isOnline: false,
                })
                .onConflictDoUpdate({
                  target: profileCompat.userId,
                  set: { updatedAt: new Date() },
                });
            } catch (error) {
              logger.error(
                { error, userId: user.id },
                "Failed to auto-create user profile",
              );
            }
          }
        },
      },
    },
  },
  logger: {
    disabled: false,
    level: config.nodeEnv === "production" ? "error" : "debug",
  },
});

logger.info("Better Auth initialized with Drizzle adapter");
