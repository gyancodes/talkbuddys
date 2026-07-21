import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import admin from "firebase-admin";
import { eq, inArray } from "drizzle-orm";
import { db } from "../lib/db.js";
import { pushSubscription, user } from "../db/schema.js";
import { config } from "../config/index.js";
import { logger } from "../lib/logger.js";

export interface PushPayload {
  type: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  imageUrl?: string;
}

export interface PushDeliveryResult {
  devices: number;
  sent: number;
  failed: number;
}

let firebaseInitialized = false;

function normalizePrivateKey(raw: string): string {
  let key = raw.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, "\n");
}

function formatInitError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

export class NotificationService {
  static init(): void {
    if (admin.apps.length > 0) {
      firebaseInitialized = true;
      return;
    }

    const { serviceAccountPath, projectId, privateKey, clientEmail } =
      config.push.firebase;

    const hasEnvCreds = Boolean(projectId && privateKey && clientEmail);
    const resolvedPath = serviceAccountPath
      ? resolve(process.cwd(), serviceAccountPath)
      : "";
    const hasFileCreds = Boolean(resolvedPath && existsSync(resolvedPath));

    let credentialSource: "env" | "file" | null = null;

    try {
      // Prefer env vars (Render/production). File path is for local dev only.
      if (hasEnvCreds) {
        credentialSource = "env";
        admin.initializeApp({
          credential: admin.credential.cert({
            projectId,
            privateKey: normalizePrivateKey(privateKey),
            clientEmail,
          }),
        });
      } else if (hasFileCreds) {
        credentialSource = "file";
        const serviceAccount = JSON.parse(
          readFileSync(resolvedPath, "utf8"),
        ) as admin.ServiceAccount;
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });
      } else if (serviceAccountPath) {
        logger.error(
          {
            serviceAccountPath,
            resolvedPath,
            hasEnvCreds,
            hasProjectId: Boolean(projectId),
            hasClientEmail: Boolean(clientEmail),
            hasPrivateKey: Boolean(privateKey),
          },
          "FIREBASE_SERVICE_ACCOUNT_PATH points to a missing file. On Render, remove that variable and set FIREBASE_PROJECT_ID, FIREBASE_PRIVATE_KEY, and FIREBASE_CLIENT_EMAIL.",
        );
        return;
      } else {
        logger.warn(
          "FCM not configured — set FIREBASE_PROJECT_ID + FIREBASE_PRIVATE_KEY + FIREBASE_CLIENT_EMAIL (Render) or FIREBASE_SERVICE_ACCOUNT_PATH (local)",
        );
        return;
      }

      firebaseInitialized = true;
      logger.info(
        {
          projectId: admin.app().options.projectId,
          credentialSource,
        },
        "Firebase Admin SDK initialized for FCM",
      );
    } catch (error) {
      const message = formatInitError(error);
      logger.error(
        {
          credentialSource,
          errMsg: message,
          hasEnvCreds,
          hasFileCreds,
        },
        "Failed to initialize Firebase Admin SDK",
      );

      if (message.toLowerCase().includes("private key")) {
        logger.error(
          "FIREBASE_PRIVATE_KEY is invalid. Paste the full key from the service account JSON as one line with \\n between lines, or use Render's multiline secret input.",
        );
      }
    }
  }

  static isConfigured(): boolean {
    return firebaseInitialized;
  }

  static async sendToUser(
    userId: string,
    payload: PushPayload,
  ): Promise<PushDeliveryResult> {
    const subs = await db
      .select()
      .from(pushSubscription)
      .where(eq(pushSubscription.userId, userId));

    return this.deliverToSubscriptions(subs, payload, { userId });
  }

  static async sendToAll(payload: PushPayload): Promise<PushDeliveryResult> {
    const subs = await db.select().from(pushSubscription);
    return this.deliverToSubscriptions(subs, payload);
  }

  static async sendToRole(
    role: "user" | "companion" | "admin",
    payload: PushPayload,
  ): Promise<PushDeliveryResult> {
    const userIds = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.role, role));

    if (userIds.length === 0) {
      return { devices: 0, sent: 0, failed: 0 };
    }

    const subs = await db
      .select()
      .from(pushSubscription)
      .where(
        inArray(
          pushSubscription.userId,
          userIds.map((u) => u.id),
        ),
      );

    return this.deliverToSubscriptions(subs, payload, { role });
  }

  private static async deliverToSubscriptions(
    subs: (typeof pushSubscription.$inferSelect)[],
    payload: PushPayload,
    context?: Record<string, unknown>,
  ): Promise<PushDeliveryResult> {
    const mobileSubs = subs.filter(
      (s) => s.platform === "android" || s.platform === "ios",
    );

    if (mobileSubs.length === 0) {
      logger.info(
        { ...context, type: payload.type },
        "No push devices registered",
      );
      return { devices: 0, sent: 0, failed: 0 };
    }

    if (!firebaseInitialized) {
      logger.error(
        { ...context, type: payload.type, devices: mobileSubs.length },
        "FCM send skipped — Firebase Admin SDK not initialized",
      );
      return { devices: mobileSubs.length, sent: 0, failed: mobileSubs.length };
    }

    const results = await Promise.allSettled(
      mobileSubs.map((sub) => this.deliver(sub, payload)),
    );

    let sent = 0;
    let failed = 0;

    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      if (result.status === "fulfilled") {
        sent++;
        continue;
      }

      failed++;
      logger.warn(
        {
          ...context,
          platform: mobileSubs[i].platform,
          error: result.reason,
        },
        "Push delivery failed",
      );

      if (this.isUnregisteredError(result.reason)) {
        await db
          .delete(pushSubscription)
          .where(eq(pushSubscription.id, mobileSubs[i].id));
      }
    }

    if (sent > 0) {
      logger.info(
        {
          ...context,
          type: payload.type,
          sent,
          failed,
          devices: mobileSubs.length,
        },
        "FCM push delivered",
      );
    }

    return { devices: mobileSubs.length, sent, failed };
  }

  private static toFcmData(payload: PushPayload): Record<string, string> {
    const raw: Record<string, unknown> = {
      type: payload.type,
      title: payload.title,
      body: payload.body,
      ...(payload.data || {}),
      ...(payload.imageUrl ? { imageUrl: payload.imageUrl } : {}),
      sentAt: new Date().toISOString(),
    };

    return Object.fromEntries(
      Object.entries(raw).map(([key, value]) => [
        key,
        value == null ? "" : String(value),
      ]),
    );
  }

  private static readonly CALL_EVENT_TYPES = new Set([
    "incoming_call",
    "call_accepted",
    "call_declined",
    "call_ended",
  ]);

  private static async deliver(
    sub: typeof pushSubscription.$inferSelect,
    payload: PushPayload,
  ): Promise<void> {
    const data = this.toFcmData(payload);
    const isCallEvent = this.CALL_EVENT_TYPES.has(payload.type);
    const isIncomingCall = payload.type === "incoming_call";

    const message: admin.messaging.Message = {
      token: sub.token,
      data,
      android: {
        priority: isCallEvent ? "high" : "normal",
      },
      apns: {
        headers: {
          "apns-priority": isCallEvent ? "10" : "5",
        },
        payload: {
          aps: {
            sound: isIncomingCall ? "ringtone.wav" : "default",
            contentAvailable: isCallEvent,
            mutableContent: isCallEvent,
          },
        },
      },
    };

    if (!isIncomingCall) {
      message.notification = {
        title: payload.title,
        body: payload.body,
      };
      (message.android as admin.messaging.AndroidConfig).notification = {
        channelId: "general",
        priority: isCallEvent ? "high" : "default",
        sound: "default",
        visibility: isCallEvent ? "public" : "private",
      };
    }

    await admin.messaging().send(message);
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
