/**
 * Call session tables.
 */
import {
  pgTable,
  text,
  timestamp,
  integer,
  real,
  uuid,
} from "drizzle-orm/pg-core";
import { sessionStateEnum, callTypeEnum } from "./enums.js";
import { user } from "./auth.js";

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
  roomId: text("room_id"), // Agora channel name
  channelName: text("channel_name"), // Agora channel name (explicit)
  startTime: timestamp("start_time").notNull().defaultNow(),
  endTime: timestamp("end_time"),
  duration: integer("duration"), // in seconds
  perMinuteRate: real("per_minute_rate"), // rate charged per minute
  cost: real("cost"), // calculated total cost
  totalAmount: real("total_amount"), // total amount charged
  status: sessionStateEnum("status").default("initiated"),
});
