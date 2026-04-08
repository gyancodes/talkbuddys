import {
  boolean,
  integer,
  pgTable,
  real,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { presenceStateEnum, userRoleEnum, verificationStatusEnum } from "./schema.js";
import {
  DEFAULT_VIDEO_CALL_RATE,
  DEFAULT_VOICE_CALL_RATE,
} from "../constants/callRates.js";

// Compatibility tables for environments where the database schema is older
// than the current Drizzle model. These let critical auth/profile writes work
// until the missing migrations are applied.

export const authUserCompat = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: userRoleEnum("role").default("user").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const profileCompat = pgTable("profile", {
  userId: text("user_id").primaryKey(),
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
