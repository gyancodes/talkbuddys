import { z } from "zod";

export const subscribePushSchema = z.object({
  platform: z.enum(["android", "web", "ios"]),
  token: z.string().min(1, "Token is required"),
  webPushKeys: z
    .object({
      p256dh: z.string(),
      auth: z.string(),
    })
    .optional(),
  deviceInfo: z.record(z.unknown()).optional(),
});

export const unsubscribePushSchema = z.object({
  token: z.string().min(1, "Token is required"),
});

export const sendPushSchema = z.object({
  userId: z.string().optional(),
  role: z.enum(["user", "companion", "admin"]).optional(),
  broadcast: z.boolean().optional(),
  type: z.string().min(1),
  title: z.string().min(1),
  body: z.string().min(1),
  data: z.record(z.string()).optional(),
  imageUrl: z.string().url().optional(),
});
