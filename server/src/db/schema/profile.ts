/**
 * User profile and social tables — profile, block, review.
 */
import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  real,
  uuid,
} from "drizzle-orm/pg-core";
import {
  DEFAULT_VIDEO_CALL_RATE,
  DEFAULT_VOICE_CALL_RATE,
} from "../../constants/callRates.js";
import { presenceStateEnum, verificationStatusEnum } from "./enums.js";
import { user } from "./auth.js";
import { callSession } from "./calls.js";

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
  gender: text("gender"),
  languages: text("languages").array(),
  interests: text("interests").array(),
  dob: timestamp("dob"),
  address: text("address"),
  phone: text("phone"),
  city: text("city"),
  country: text("country"),
  tags: text("tags").array(),
  priceVoice: integer("price_voice").default(DEFAULT_VOICE_CALL_RATE),
  priceVideo: integer("price_video").default(DEFAULT_VIDEO_CALL_RATE),
  priceChat: integer("price_chat").default(0),
  rating: real("rating").default(0),
  reviewCount: integer("review_count").default(0),
  verified: boolean("verified").default(false),
  verificationStatus: verificationStatusEnum("verification_status").default(
    "pending",
  ),
  balance: real("balance").default(0),
  earningsTotal: real("earnings_total").default(0),
  earningsPending: real("earnings_pending").default(0),
  isOnline: boolean("is_online").default(false),
  lastSeen: timestamp("last_seen"),
  presenceState: presenceStateEnum("presence_state").default("offline"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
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

/**
 * Post-call reviews — one per session per reviewer.
 */
export const review = pgTable("review", {
  id: uuid("id").primaryKey().defaultRandom(),
  callSessionId: uuid("call_session_id").references(() => callSession.id),
  reviewerId: text("reviewer_id")
    .notNull()
    .references(() => user.id),
  targetId: text("target_id")
    .notNull()
    .references(() => user.id),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
