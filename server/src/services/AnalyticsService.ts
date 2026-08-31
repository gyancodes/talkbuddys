import { Databuddy } from "@databuddy/sdk/node";
import { config } from "../config/index.js";
import { logger } from "../lib/logger.js";

class AnalyticsServiceClass {
  private client: Databuddy | null = null;
  private isInitialized = false;

  constructor() {
    this.init();
  }

  private init() {
    if (config.databuddy.disabled) {
      logger.info("[AnalyticsService] Databuddy tracking is disabled via config");
      return;
    }

    try {
      this.client = new Databuddy({
        apiKey: config.databuddy.apiKey || "dbdy_local_dev_key",
        websiteId: config.databuddy.clientId,
        apiUrl: config.databuddy.apiUrl,
        source: "talkbuddys-server",
        enableBatching: true,
        batchSize: 20,
        batchTimeout: 2000,
        enableDeduplication: true,
      });

      this.isInitialized = true;
      logger.info(
        { websiteId: config.databuddy.clientId, apiUrl: config.databuddy.apiUrl },
        "[AnalyticsService] Databuddy Node SDK initialized",
      );
    } catch (err) {
      logger.warn({ err }, "[AnalyticsService] Failed to initialize Databuddy Node SDK client");
    }
  }

  /**
   * Universal server track method
   */
  async track(event: {
    name: string;
    eventId?: string;
    properties?: Record<string, unknown>;
    userId?: string;
    sessionId?: string;
    anonymousId?: string;
    namespace?: string;
  }): Promise<void> {
    if (!this.client) return;

    try {
      await this.client.track({
        name: event.name,
        eventId: event.eventId,
        namespace: event.namespace,
        sessionId: event.sessionId,
        anonymousId: event.anonymousId,
        properties: {
          ...event.properties,
          userId: event.userId,
          environment: config.nodeEnv,
          serverTimestamp: Date.now(),
        },
      });
    } catch (err) {
      logger.debug({ err, eventName: event.name }, "[AnalyticsService] Track call error");
    }
  }

  // ─── Domain-specific helpers ─────────────────────────────────

  async trackAuth(
    action: "signup" | "login" | "session_created" | "session_revoked" | "password_reset",
    properties?: Record<string, unknown> & { userId?: string },
  ) {
    return this.track({
      name: `server_auth_${action}`,
      namespace: "auth",
      userId: properties?.userId,
      properties,
    });
  }

  async trackCall(
    action:
      | "initiated"
      | "accepted"
      | "rejected"
      | "ended"
      | "token_generated"
      | "billed"
      | "network_drop"
      | "media_toggled",
    properties?: Record<string, unknown> & { sessionId?: string; callerId?: string; calleeId?: string },
  ) {
    return this.track({
      name: `server_call_${action}`,
      namespace: "call",
      sessionId: properties?.sessionId,
      userId: properties?.callerId || properties?.calleeId,
      properties,
    });
  }

  async trackPayment(
    action:
      | "recharge_order_created"
      | "webhook_received"
      | "payment_verified"
      | "call_deducted"
      | "companion_credited"
      | "payout_requested"
      | "payout_processed"
      | "payout_rejected",
    properties?: Record<string, unknown> & { userId?: string; orderId?: string; paymentId?: string },
  ) {
    return this.track({
      name: `server_payment_${action}`,
      namespace: "finance",
      userId: properties?.userId,
      eventId: properties?.orderId || properties?.paymentId,
      properties,
    });
  }

  async trackCompanion(
    action: "applied" | "verified" | "rejected" | "rate_updated" | "status_changed" | (string & {}),
    properties?: Record<string, unknown> & { companionId?: string },
  ) {
    return this.track({
      name: `server_companion_${action}`,
      namespace: "companion",
      userId: properties?.companionId,
      properties,
    });
  }

  async trackAdmin(
    action: string,
    properties?: Record<string, unknown> & { adminId?: string; targetUserId?: string; targetType?: string; targetId?: string | null },
  ) {
    return this.track({
      name: `server_admin_${action}`,
      namespace: "admin",
      userId: properties?.adminId,
      properties,
    });
  }

  async trackError(
    error: Error | string,
    context?: Record<string, unknown> & { userId?: string; path?: string; requestId?: string },
  ) {
    const message = typeof error === "string" ? error : error.message;
    const stack = error instanceof Error ? error.stack : undefined;

    return this.track({
      name: "server_error",
      namespace: "error",
      userId: context?.userId,
      properties: {
        message,
        stack,
        ...context,
      },
    });
  }

  async trackApiRequest(
    method: string,
    path: string,
    statusCode: number,
    durationMs: number,
    userId?: string,
  ) {
    // Only track notable or aggregated API events to avoid high ingestion volume
    return this.track({
      name: "api_request",
      namespace: "api",
      userId,
      properties: {
        method,
        path,
        statusCode,
        durationMs,
        isError: statusCode >= 400,
      },
    });
  }

  /**
   * Flush queue to Databuddy servers.
   */
  async flush(): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.flush();
    } catch (err) {
      logger.debug({ err }, "[AnalyticsService] Flush failed");
    }
  }
}

export const AnalyticsService = new AnalyticsServiceClass();
