import admin from "firebase-admin";
import webpush from "web-push";
import { eq, inArray } from "drizzle-orm";
import { db } from "../lib/db.js";
import { pushSubscription, user } from "../db/schema.js";
import { config } from "../config/index.js";
import { logger, logAudit } from "../lib/logger.js";

export interface PushPayload {
  type: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  imageUrl?: string;
}

let firebaseInitialized = false;
let webPushConfigured = false;

export class NotificationService {
  static init(): void {
    if (config.push.firebase.serviceAccountPath || config.push.firebase.projectId) {
      try {
        if (config.push.firebase.serviceAccountPath) {
          admin.initializeApp({ credential: admin.credential.applicationDefault() });
        } else {
          admin.initializeApp({
            credential: admin.credential.cert({
              projectId: config.push.firebase.projectId,
              privateKey: config.push.firebase.privateKey.replace(/\\n/g, "\n"),
              clientEmail: config.push.firebase.clientEmail,
            }),
          });
        }
        firebaseInitialized = true;
        logger.info("Firebase Admin SDK initialized");
      } catch (error) {
        logger.error({ error }, "Failed to initialize Firebase Admin SDK");
      }
    }

    if (config.push.webPush.publicKey && config.push.webPush.privateKey) {
      webpush.setVapidDetails(
        config.push.webPush.subject,
        config.push.webPush.publicKey,
        config.push.webPush.privateKey,
      );
      webPushConfigured = true;
      logger.info("Web Push VAPID configured");
    }
  }

  static async sendToUser(
    userId: string,
    payload: PushPayload,
  ): Promise<void> {
    const subs = await db
      .select()
      .from(pushSubscription)
      .where(eq(pushSubscription.userId, userId));

    if (subs.length === 0) return;

    const results = await Promise.allSettled(
      subs.map((sub) => this.deliver(sub, payload)),
    );

    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      if (result.status === "rejected") {
        logger.warn(
          { userId, platform: subs[i].platform, error: result.reason },
          "Push delivery failed",
        );

        if (this.isUnregisteredError(result.reason)) {
          await db
            .delete(pushSubscription)
            .where(eq(pushSubscription.id, subs[i].id));
        }
      }
    }
  }

  static async sendToAll(payload: PushPayload): Promise<void> {
    const subs = await db.select().from(pushSubscription);

    const results = await Promise.allSettled(
      subs.map((sub) => this.deliver(sub, payload)),
    );

    const failed = results.filter((r) => r.status === "rejected").length;
    if (failed > 0) {
      logger.warn({ total: subs.length, failed }, "Broadcast push partial failure");
    }
  }

  static async sendToRole(
    role: "user" | "companion" | "admin",
    payload: PushPayload,
  ): Promise<void> {
    const userIds = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.role, role));

    if (userIds.length === 0) return;

    const subs = await db
      .select()
      .from(pushSubscription)
      .where(
        inArray(
          pushSubscription.userId,
          userIds.map((u) => u.id),
        ),
      );

    await Promise.allSettled(
      subs.map((sub) => this.deliver(sub, payload)),
    );
  }

  private static async deliver(
    sub: typeof pushSubscription.$inferSelect,
    payload: PushPayload,
  ): Promise<void> {
    const message = {
      type: payload.type,
      title: payload.title,
      body: payload.body,
      ...(payload.data || {}),
      ...(payload.imageUrl ? { imageUrl: payload.imageUrl } : {}),
      sentAt: new Date().toISOString(),
    };

    if (sub.platform === "android" || sub.platform === "ios") {
      if (!firebaseInitialized) return;

      await admin.messaging().send({
        token: sub.token,
        data: message as Record<string, string>,
        android: {
          priority: "high",
          notification: {
            channelId: payload.type === "incoming_call" ? "incoming_calls" : "general",
            priority: "high",
            sound: payload.type === "incoming_call" ? "ringtone" : "default",
            visibility: "public",
          },
        },
        apns: {
          payload: {
            aps: {
              sound: payload.type === "incoming_call" ? "ringtone.wav" : "default",
              contentAvailable: true,
              mutableContent: true,
            },
          },
        },
      });
    } else if (sub.platform === "web") {
      if (!webPushConfigured || !sub.webPushKeys) return;

      await webpush.sendNotification(
        {
          endpoint: sub.token,
          keys: sub.webPushKeys,
        },
        JSON.stringify({
          ...message,
          icon: "/favicon.ico",
          badge: "/badge.png",
          tag: message.type,
          requireInteraction: message.type === "incoming_call",
        }),
      );
    }
  }

  private static isUnregisteredError(error: unknown): boolean {
    const msg = String(error);
    return (
      msg.includes("NotRegistered") ||
      msg.includes("unregistered") ||
      msg.includes("410") ||
      msg.includes("invalid-registration-token") ||
      msg.includes("registration-token-not-registered")
    );
  }
}
