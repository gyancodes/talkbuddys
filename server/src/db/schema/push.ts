import { pgTable, text, timestamp, uuid, jsonb } from "drizzle-orm/pg-core";
import { user } from "./auth.js";

export const pushSubscription = pgTable("push_subscription", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  platform: text("platform").notNull().$type<"android" | "ios">(),
  token: text("token").notNull().unique(),
  deviceInfo: jsonb("device_info").$type<Record<string, unknown> | null>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
