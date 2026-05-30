import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { reportStatusEnum } from "./enums.js";
import { user } from "./auth.js";

export const report = pgTable("report", {
  id: uuid("id").primaryKey().defaultRandom(),
  reporterId: text("reporter_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  reportedUserId: text("reported_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  description: text("description"),
  callSessionId: uuid("call_session_id"),
  status: reportStatusEnum("status").notNull().default("pending"),
  resolvedBy: text("resolved_by").references(() => user.id),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
