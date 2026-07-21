/**
 * Deletion requests — users can request account deletion.
 * Admin reviews and approves/rejects. On approval, user data is anonymized.
 */
import {
  pgTable,
  text,
  timestamp,
  uuid,
  jsonb,
} from "drizzle-orm/pg-core";
import { deletionRequestStatusEnum } from "./enums.js";
import { user } from "./auth.js";

export const deletionRequest = pgTable("deletion_request", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  reason: text("reason"),
  requestedData: jsonb("requested_data"),
  status: deletionRequestStatusEnum("status").notNull().default("pending"),
  reviewedBy: text("reviewed_by").references(() => user.id),
  reviewNotes: text("review_notes"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
