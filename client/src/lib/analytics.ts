import {
  track as dbTrack,
  trackError as dbTrackError,
  clear as dbClear,
  flush as dbFlush,
  getAnonymousId as dbGetAnonymousId,
  getSessionId as dbGetSessionId,
  getTracker,
  isTrackerAvailable,
} from "@databuddy/sdk/react";

/**
 * Universal client tracking wrapper for TalkBuddys.
 * Safe to call anywhere on the frontend (SSR/browser/offline).
 */
export const analytics = {
  /**
   * Track a custom event.
   */
  track(eventName: string, properties?: Record<string, unknown>) {
    try {
      dbTrack(eventName, {
        timestamp: Date.now(),
        url: typeof window !== "undefined" ? window.location.href : undefined,
        pathname: typeof window !== "undefined" ? window.location.pathname : undefined,
        ...properties,
      });
    } catch (err) {
      console.warn("[Databuddy] Failed to track event:", eventName, err);
    }
  },

  /**
   * Track a client-side error.
   */
  trackError(message: string, properties?: Record<string, unknown>) {
    try {
      dbTrackError(message, {
        pathname: typeof window !== "undefined" ? window.location.pathname : undefined,
        ...properties,
      });
    } catch (err) {
      console.warn("[Databuddy] Failed to track error:", message, err);
    }
  },

  /**
   * Manually record a screen/page view.
   */
  trackPageView(pageName?: string, properties?: Record<string, unknown>) {
    try {
      const tracker = getTracker();
      if (tracker && typeof tracker.screenView === "function") {
        tracker.screenView({
          pageName: pageName || (typeof window !== "undefined" ? window.location.pathname : undefined),
          ...properties,
        });
      } else {
        dbTrack("screen_view", {
          pageName: pageName || (typeof window !== "undefined" ? window.location.pathname : undefined),
          ...properties,
        });
      }
    } catch (err) {
      console.warn("[Databuddy] Failed to track page view:", err);
    }
  },

  /**
   * Set global properties attached to all future tracked events (e.g. user role, auth status).
   */
  setGlobalProperties(properties: Record<string, unknown>) {
    try {
      const tracker = getTracker();
      if (tracker && typeof tracker.setGlobalProperties === "function") {
        tracker.setGlobalProperties(properties);
      }
    } catch (err) {
      console.warn("[Databuddy] Failed to set global properties:", err);
    }
  },

  /**
   * Reset session and anonymous identity (e.g. on logout).
   */
  clear() {
    try {
      dbClear();
    } catch (err) {
      console.warn("[Databuddy] Failed to clear session:", err);
    }
  },

  /**
   * Force flush queued events immediately.
   */
  flush() {
    try {
      dbFlush();
    } catch (err) {
      console.warn("[Databuddy] Failed to flush events:", err);
    }
  },

  /**
   * Get current tracking IDs.
   */
  getIds() {
    return {
      anonymousId: dbGetAnonymousId(),
      sessionId: dbGetSessionId(),
      isAvailable: isTrackerAvailable(),
    };
  },

  // ─── Domain-specific helpers ─────────────────────────────────

  auth: {
    loginAttempt(method: "email" | "otp" | "oauth", email?: string) {
      analytics.track("auth_login_attempt", { method, emailDomain: email ? email.split("@")[1] : undefined });
    },
    loginSuccess(userIdOrProps?: string | Record<string, unknown>, role?: string, method?: string) {
      if (typeof userIdOrProps === "object" && userIdOrProps !== null) {
        analytics.setGlobalProperties(userIdOrProps);
        analytics.track("auth_login_success", userIdOrProps);
      } else {
        analytics.setGlobalProperties({ userId: userIdOrProps, role });
        analytics.track("auth_login_success", { userId: userIdOrProps, role, method });
      }
    },
    loginFailed(reason: string, methodOrProps?: string | Record<string, unknown>) {
      if (typeof methodOrProps === "object" && methodOrProps !== null) {
        analytics.track("auth_login_failed", { reason, ...methodOrProps });
      } else {
        analytics.track("auth_login_failed", { reason, method: methodOrProps });
      }
    },
    signupAttempt(role: "user" | "companion", email?: string) {
      analytics.track("auth_signup_attempt", { role, emailDomain: email ? email.split("@")[1] : undefined });
    },
    signupSuccess(userIdOrProps?: string | Record<string, unknown>, role?: string) {
      if (typeof userIdOrProps === "object" && userIdOrProps !== null) {
        analytics.setGlobalProperties(userIdOrProps);
        analytics.track("auth_signup_success", userIdOrProps);
      } else {
        analytics.setGlobalProperties({ userId: userIdOrProps, role });
        analytics.track("auth_signup_success", { userId: userIdOrProps, role });
      }
    },
    signupFailed(reason: string, roleOrProps?: string | Record<string, unknown>) {
      if (typeof roleOrProps === "object" && roleOrProps !== null) {
        analytics.track("auth_signup_failed", { reason, ...roleOrProps });
      } else {
        analytics.track("auth_signup_failed", { reason, role: roleOrProps });
      }
    },
    logout() {
      analytics.track("auth_logout");
      analytics.clear();
    },
    passwordResetRequest(email?: string) {
      analytics.track("auth_password_reset_request", { emailDomain: email ? email.split("@")[1] : undefined });
    },
    passwordResetSuccess() {
      analytics.track("auth_password_reset_success");
    },
  },

  call: {
    initiated(companionId: string, callType: "voice" | "video", rateOrProps?: number | Record<string, unknown>) {
      if (typeof rateOrProps === "object" && rateOrProps !== null) {
        analytics.track("call_initiated", { companionId, callType, ...rateOrProps });
      } else {
        analytics.track("call_initiated", { companionId, callType, ratePerMin: rateOrProps });
      }
    },
    received(callerId: string, callType: "voice" | "video") {
      analytics.track("call_incoming_received", { callerId, callType });
    },
    accepted(sessionId: string, callTypeOrProps?: "voice" | "video" | Record<string, unknown>) {
      if (typeof callTypeOrProps === "object" && callTypeOrProps !== null) {
        analytics.track("call_accepted", { sessionId, ...callTypeOrProps });
      } else {
        analytics.track("call_accepted", { sessionId, callType: callTypeOrProps });
      }
    },
    rejected(sessionId: string, reason?: string, props?: Record<string, unknown>) {
      analytics.track("call_rejected", { sessionId, reason, ...props });
    },
    connected(sessionId: string, callType: "voice" | "video") {
      analytics.track("call_connected", { sessionId, callType });
    },
    ended(sessionId: string, durationSeconds?: number, endReasonOrProps?: string | Record<string, unknown>) {
      if (typeof endReasonOrProps === "object" && endReasonOrProps !== null) {
        analytics.track("call_ended", { sessionId, durationSeconds, ...endReasonOrProps });
      } else {
        analytics.track("call_ended", { sessionId, durationSeconds, endReason: endReasonOrProps });
      }
    },
    mediaToggled(sessionIdOrMedia: string, mediaOrEnabled: string | boolean, enabled?: boolean) {
      if (typeof enabled === "boolean") {
        analytics.track("call_media_toggled", { sessionId: sessionIdOrMedia, media: mediaOrEnabled, enabled });
      } else {
        analytics.track("call_media_toggled", { media: sessionIdOrMedia, enabled: Boolean(mediaOrEnabled) });
      }
    },
    qualityWarning(type: string, message: string) {
      analytics.track("call_quality_warning", { type, message });
    },
    reviewSubmitted(companionId: string, rating: number, hasFeedback: boolean) {
      analytics.track("call_review_submitted", { companionId, rating, hasFeedback });
    },
  },

  wallet: {
    rechargeModalOpened(currentBalance: number) {
      analytics.track("wallet_recharge_modal_opened", { currentBalance });
    },
    packSelected(amount: number, credits: number) {
      analytics.track("wallet_pack_selected", { amount, credits });
    },
    paymentInitiated(amount: number, orderIdOrProps?: string | Record<string, unknown>) {
      if (typeof orderIdOrProps === "object" && orderIdOrProps !== null) {
        analytics.track("wallet_payment_initiated", { amount, ...orderIdOrProps });
      } else {
        analytics.track("wallet_payment_initiated", { amount, orderId: orderIdOrProps });
      }
    },
    paymentSuccess(paymentIdOrAmount: string | number, amountOrPaymentId: number | string, orderIdOrProps?: string | Record<string, unknown>) {
      if (typeof orderIdOrProps === "object" && orderIdOrProps !== null) {
        analytics.track("wallet_payment_success", { paymentId: paymentIdOrAmount, amount: amountOrPaymentId, ...orderIdOrProps });
      } else {
        analytics.track("wallet_payment_success", { paymentId: paymentIdOrAmount, amount: amountOrPaymentId, orderId: orderIdOrProps });
      }
    },
    paymentFailed(reason: string, orderIdOrProps?: string | Record<string, unknown>) {
      if (typeof orderIdOrProps === "object" && orderIdOrProps !== null) {
        analytics.track("wallet_payment_failed", { reason, ...orderIdOrProps });
      } else {
        analytics.track("wallet_payment_failed", { reason, orderId: orderIdOrProps });
      }
    },
  },

  companion: {
    statusChanged(isOnline: boolean) {
      analytics.track("companion_availability_toggled", { isOnline });
    },
    rateUpdated(priceVoice: number, priceVideo: number) {
      analytics.track("companion_rate_updated", { priceVoice, priceVideo });
    },
    applicationSubmitted() {
      analytics.track("companion_application_submitted");
    },
    payoutRequested(amount: number, upiIdMasked?: string) {
      analytics.track("companion_payout_requested", { amount, upiIdMasked });
    },
  },
};
