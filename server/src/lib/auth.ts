import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import { compatDb, pool } from "./db.js";
import { config } from "../config/index.js";
import { log } from "./logger.js";
import * as schema from "../db/schema.js";
import { authUserCompat, profileCompat } from "../db/compatSchema.js";
import {
  DEFAULT_VIDEO_CALL_RATE,
  DEFAULT_VOICE_CALL_RATE,
} from "../constants/callRates.js";
import { EmailService } from "../services/EmailService.js";
import { AnalyticsService } from "../services/AnalyticsService.js";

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

  plugins: [
    emailOTP({
      async sendVerificationOTP({ email, otp, type }, request) {
        if (type === "sign-in") {
          // You could also send an OTP for sign in if configured
          return;
        }
        await EmailService.sendOTP({
          to: email,
          otp,
          // user name is not easily available here, so we just pass email for now
          // or we can just omit user
        });
      },
    }),
  ],

  // ─── Email + Password auth ─────────────────────────────────
  emailAndPassword: {
    enabled: true,
    // minPasswordLength: 10,
    minPasswordLength: 1, // Let users keep any password for now
    maxPasswordLength: 128,
    // Prevent timing attacks on email enumeration
    autoSignIn: false,
    resetPasswordTokenExpiresIn: 3600 * 1, // 1 hour
    sendResetPassword: async ({ user, url, token }, request) => {
      // `url` from better-auth points at the server callback route
      // (/api/auth/reset-password/:token?callbackURL=...). It validates the
      // token, then redirects to the client reset page with ?token=...
      const origin =
        (request as Request | undefined)?.headers?.get("origin") ||
        config.email.appBaseUrl;

      const finalUrl = new URL(url);
      if (!finalUrl.searchParams.get("callbackURL")) {
        finalUrl.searchParams.set("callbackURL", `${origin}/reset-password`);
      }

      await EmailService.sendPasswordReset({
        to: user.email,
        url: finalUrl.href,
        token,
        user,
      });
    },
    onPasswordReset: async ({ user }) => {
      log.auth.info({ userId: user.id }, "Password reset completed");
      void AnalyticsService.trackAuth("password_reset", { userId: user.id });
    },
  },

  // ─── User config ───────────────────────────────────────────
  user: {
    fields: {
      image: "name", // Map 'image' to 'name' to satisfy queries without the physical column
    },
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "user",
        input: true, // Allow role to be set during signup
      },
    },
  },

  // ─── Session config (hardened) ─────────────────────────────
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh session token every 24h
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
    cookie: {
      sameSite: config.nodeEnv === "production" ? "none" : "lax",
      secure: config.nodeEnv === "production",
      httpOnly: true, // Prevents XSS from reading session cookie
      ...(config.auth.cookieDomain
        ? { domain: config.auth.cookieDomain }
        : {}),
    },
  },

  // ─── Rate limiting (built-in) ──────────────────────────────
  rateLimit: {
    enabled: false,
    window: 60,
    max: 100,
  },

  // ─── Account security ─────────────────────────────────────
  account: {
    accountLinking: {
      enabled: false, // Disable account linking for security
    },
  },

  // ─── Database hooks ────────────────────────────────────────
  databaseHooks: {
    session: {
      create: {
        before: async (sessionData) => {
          // ── Single-session enforcement ──────────────────────
          // Delete ALL existing sessions for this user before
          // the new one is inserted. This ensures only one
          // active session per user/companion at any time.
          const userId = (sessionData as any).userId;
          if (userId) {
            try {
              await authDb
                .delete(schema.session)
                .where(eq(schema.session.userId, userId));
              log.auth.info(
                { userId },
                "Revoked previous sessions (single-session enforcement)",
              );
              void AnalyticsService.trackAuth("session_revoked", { userId });
            } catch (err) {
              log.auth.error(
                { err, userId },
                "Failed to revoke previous sessions",
              );
            }
          }
          void AnalyticsService.trackAuth("session_created", { userId });
          return { data: sessionData };
        },
      },
    },
    user: {
      create: {
        before: async (user) => {
          const requestedRole = (user as any).role;
          if (
            requestedRole === "user" ||
            requestedRole === "companion" ||
            requestedRole === "admin"
          ) {
            return { data: user };
          }

          if (requestedRole !== undefined) {
            log.auth.warn(
              { requestedRole, email: user.email },
              "Blocked unsafe signup role during user creation",
            );
          }

          return {
            data: {
              ...user,
              role: "user",
            },
          };
        },
        after: async (user) => {
          // Auto-create profile for companion accounts with pending status
          const userRole = (user as any).role;
          if (userRole === "companion") {
            try {
              await compatDb
                .insert(profileCompat)
                .values({
                  userId: user.id,
                  verified: false,
                  verificationStatus: "pending",
                  presenceState: "offline",
                  isOnline: false,
                  priceVoice: DEFAULT_VOICE_CALL_RATE,
                  priceVideo: DEFAULT_VIDEO_CALL_RATE,
                })
                .onConflictDoUpdate({
                  target: profileCompat.userId,
                  set: {
                    verified: false,
                    verificationStatus: "pending",
                    updatedAt: new Date(),
                  },
                });
              log.auth.info(
                { userId: user.id },
                "Auto-created pending profile for companion",
              );

              // The "under verification" email is sent later — at the
              // moment the companion actually uploads the voice sample
              // (see /api/companions/apply). We don't send it here at
              // signup time because the user hasn't even verified their
              // email yet.
            } catch (error) {
              log.auth.error(
                { err: error, userId: user.id },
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
              log.auth.error(
                { err: error, userId: user.id },
                "Failed to auto-create user profile",
              );
            }
          }

          void AnalyticsService.trackAuth("signup", {
            userId: user.id,
            role: userRole,
            email: user.email,
          });
        },
      },
    },
  },
  logger: {
    disabled: false,
    level: config.nodeEnv === "production" ? "error" : "debug",
    log: (level, message, ...meta) => {
      const detail =
        meta.length === 1 ? { detail: meta[0] } : meta.length ? { meta } : {};
      if (level === "error") log.auth.error(detail, String(message));
      else if (level === "warn") log.auth.warn(detail, String(message));
      else if (level === "info") log.auth.info(detail, String(message));
      else log.auth.debug(detail, String(message));
    },
  },
});

log.auth.info("Better Auth initialized with Drizzle adapter");
