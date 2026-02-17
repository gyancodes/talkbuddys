import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  real,
  uuid,
  pgEnum,
} from "drizzle-orm/pg-core";

// ─── Enums ──────────────────────────────────────────────────────
export const presenceStateEnum = pgEnum("presence_state", [
  "online",
  "busy",
  "offline",
]);

export const sessionStateEnum = pgEnum("session_state", [
  "initiated",
  "active",
  "ended",
  "declined",
  "timeout",
]);

export const callTypeEnum = pgEnum("call_type", ["voice", "video"]);
export const userRoleEnum = pgEnum("user_role", ["user", "companion", "admin"]);

// ─── Better Auth Tables ─────────────────────────────────────────
// These tables are managed by better-auth migrations.
// We define them here so Drizzle can query them.

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: userRoleEnum("role").default("user").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ─── Application Tables ─────────────────────────────────────────

/**
 * Extended user profile for the app.
 * References the better-auth `user` table.
 */
export const profile = pgTable("profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  bio: text("bio"),
  avatar: text("avatar"),
  tags: text("tags").array(),
  priceVoice: integer("price_voice").default(0),
  priceVideo: integer("price_video").default(0),
  rating: real("rating").default(0),
  verified: boolean("verified").default(false),
  balance: integer("balance").default(0),
  earnings: integer("earnings").default(0),
  isOnline: boolean("is_online").default(false),
  presenceState: presenceStateEnum("presence_state").default("offline"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Call sessions between two users.
 */
export const callSession = pgTable("call_session", {
  id: uuid("id").primaryKey().defaultRandom(),
  callerId: text("caller_id")
    .notNull()
    .references(() => user.id),
  calleeId: text("callee_id")
    .notNull()
    .references(() => user.id),
  state: sessionStateEnum("state").notNull().default("initiated"),
  callType: callTypeEnum("call_type").notNull().default("voice"),
  roomId: text("room_id"),
  startTime: timestamp("start_time").notNull().defaultNow(),
  endTime: timestamp("end_time"),
  duration: integer("duration"), // in seconds
  cost: real("cost"), // calculated cost
});

/**
 * User blocks — if A blocks B, B cannot call A.
 */
export const block = pgTable("block", {
  id: uuid("id").primaryKey().defaultRandom(),
  blockerId: text("blocker_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  blockedId: text("blocked_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
