import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { billingWs } from "@/lib/socket";
import { analytics } from "@/lib/analytics";
import AgoraRTM from "agora-rtm";
import type { RTMClient } from "agora-rtm";

// ─── Exported types ─────────────────────────────────────────────

export interface CallInvitation {
  callerId: string;
  callerName: string;
  callerAvatar?: string;
  channelName: string;
  callType: "video" | "voice";
  ratePerMinute: number;
  timestamp: number;
}

export interface CallAcceptedEvent {
  sessionId: string;
  channelName: string;
  token: string;
  uid: number;
  appId: string;
  callType: "video" | "voice";
}

export interface CallDeclinedEvent {
  sessionId: string;
}

// ─── RTM message types (internal) ───────────────────────────────

interface RTMCallMessage {
  type: "call";
  sessionId: string;
  callerId: string;
  callerName: string;
  callerAvatar?: string;
  callType: "video" | "voice";
}

interface RTMCallAcceptedMessage {
  type: "callAccepted";
  sessionId: string;
  channelName: string;
  token: string;
  uid: number;
  appId: string;
  callType: "video" | "voice";
}

interface RTMCallDeclinedMessage {
  type: "callDeclined";
  sessionId: string;
}

interface RTMCallEndedMessage {
  type: "callEnded";
  sessionId: string;
}

type RTMMessage =
  | RTMCallMessage
  | RTMCallAcceptedMessage
  | RTMCallDeclinedMessage
  | RTMCallEndedMessage;

// ─── Hook options ───────────────────────────────────────────────

interface UseAgoraSignalingOptions {
  appId: string;
  userId: string;
  sessionToken?: string;
  displayName?: string;
  avatar?: string;
  onCallInvitation?: (invitation: CallInvitation) => void;
  onCallAccepted?: (event: CallAcceptedEvent) => void;
  onCallDeclined?: (event: CallDeclinedEvent) => void;
  onCallCanceled?: (sessionId: string) => void;
  onUserOnline?: (userId: string) => void;
  onUserOffline?: (userId: string) => void;
  /** Called when backend ends a call due to billing (insufficient balance). */
  onBillingEnd?: (sessionId: string) => void;
  /** Called when backend sends a low-balance warning during a call. */
  onBillingWarning?: (data: {
    sessionId: string;
    remainingBalance: number;
    estimatedMinutesLeft: number;
  }) => void;
  /** Called when backend sends a real-time balance update. */
  onBalanceUpdate?: (data: {
    newBalance: number;
    deducted: number;
    sessionId: string;
  }) => void;
  /** Called when the call type is switched mid-call (voice ↔ video) with the new rate. */
  onCallTypeChanged?: (data: {
    sessionId: string;
    callType: "video" | "voice";
    ratePerMinute: number;
    companionRatePerMinute: number;
  }) => void;
}

interface UseAgoraSignalingReturn {
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  /** Send an RTM call invitation to the callee (publish to their user channel). */
  sendCallInvitation: (
    calleeId: string,
    invitation: Omit<CallInvitation, "callerId" | "timestamp">,
  ) => Promise<boolean>;
  /** Relay call-accepted tokens to the caller via RTM. */
  sendCallAccepted: (
    callerId: string,
    data: Omit<RTMCallAcceptedMessage, "type">,
  ) => Promise<boolean>;
  /** Notify the caller that the call was declined via RTM. */
  sendCallDeclined: (callerId: string, sessionId: string) => Promise<boolean>;
  /** Notify the other party that the call ended via RTM. */
  sendCallEnded: (otherUserId: string, sessionId: string) => Promise<boolean>;
  /** Subscribe to a shared presence channel. */
  subscribePresenceChannel: (channelName: string) => Promise<void>;
  setUserOnline: () => Promise<void>;
  setUserOffline: () => Promise<void>;
  subscribeToUserPresence: (userId: string) => Promise<void>;
  unsubscribeFromUserPresence: (userId: string) => Promise<void>;
  getOnlineUsers: () => Promise<string[]>;
}

// ─── Shared presence channel name ───────────────────────────────
const PRESENCE_CHANNEL = "tb_presence";

// ─── Shared RTM instance to prevent multiple logins per tab ──────
let sharedRtm: any = null;
let sharedIsConnecting = false;
let sharedIsConnected = false;
let currentUserId: string | null = null;
// Reference to the connect function for auto-reconnect on kicked sessions
let reconnectFn: (() => Promise<void>) | null = null;
// Debounce reconnect to prevent rapid-fire reconnect loops
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

// ─── Hook implementation ────────────────────────────────────────

export function useAgoraSignaling(
  options: UseAgoraSignalingOptions,
): UseAgoraSignalingReturn {
  const {
    userId,
    displayName,
    avatar,
    onCallInvitation,
    onCallAccepted,
    onCallDeclined,
    onCallCanceled,
    onUserOnline,
    onUserOffline,
    onBillingEnd,
    onBillingWarning,
    onBalanceUpdate,
    onCallTypeChanged,
  } = options;
  const { toast } = useToast();
  const toastRef = useRef(toast);

  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onlineUsersRef = useRef<Set<string>>(new Set());

  // Keep callback refs stable
  const callbacksRef = useRef({
    onCallInvitation,
    onCallAccepted,
    onCallDeclined,
    onCallCanceled,
    onUserOnline,
    onUserOffline,
    onBillingEnd,
    onBillingWarning,
    onBalanceUpdate,
    onCallTypeChanged,
  });

  // Deduplicate callAccepted events that may arrive over both RTM and WS
  // (web->web relaying + server push). Keyed by sessionId.
  const handledAcceptedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  useEffect(() => {
    callbacksRef.current = {
      onCallInvitation,
      onCallAccepted,
      onCallDeclined,
      onCallCanceled,
      onUserOnline,
      onUserOffline,
      onBillingEnd,
      onBillingWarning,
      onBalanceUpdate,
      onCallTypeChanged,
    };
  }, [
    onCallInvitation,
    onCallAccepted,
    onCallDeclined,
    onCallCanceled,
    onUserOnline,
    onUserOffline,
    onBillingEnd,
    onBillingWarning,
    onBalanceUpdate,
    onCallTypeChanged,
  ]);

  // ─── RTM message handler ─────────────────────────────────────

  const dispatchCallAccepted = useCallback((accepted: CallAcceptedEvent) => {
    if (handledAcceptedRef.current.has(accepted.sessionId)) return;
    handledAcceptedRef.current.add(accepted.sessionId);
    callbacksRef.current.onCallAccepted?.(accepted);
  }, []);

  const handleRtmMessage = useCallback((event: any) => {
    try {
      const raw =
        typeof event.message === "string"
          ? event.message
          : new TextDecoder().decode(event.message);
      const msg: RTMMessage = JSON.parse(raw);

      switch (msg.type) {
        case "call": {
          const invitation: CallInvitation = {
            callerId: msg.callerId,
            callerName: msg.callerName,
            callerAvatar: msg.callerAvatar,
            channelName: msg.sessionId,
            callType: msg.callType,
            ratePerMinute: 0,
            timestamp: Date.now(),
          };
          callbacksRef.current.onCallInvitation?.(invitation);
          toastRef.current({
            title: "Incoming Call",
            description: `${invitation.callerName} is calling you`,
          });
          break;
        }
        case "callAccepted": {
          const accepted: CallAcceptedEvent = {
            sessionId: msg.sessionId,
            channelName: msg.channelName,
            token: msg.token,
            uid: msg.uid,
            appId: msg.appId,
            callType: msg.callType,
          };
          dispatchCallAccepted(accepted);
          break;
        }
        case "callDeclined": {
          callbacksRef.current.onCallDeclined?.({ sessionId: msg.sessionId });
          toastRef.current({
            title: "Call Declined",
            description: "The call was declined.",
            variant: "destructive",
          });
          break;
        }
        case "callEnded": {
          callbacksRef.current.onCallCanceled?.(msg.sessionId);
          break;
        }
      }
    } catch (err) {
      // Parse fail
    }
  }, [dispatchCallAccepted]);

  // ─── Presence event handler ───────────────────────────────────

  const handlePresenceEvent = useCallback(
    (event: any) => {
      const presenceUserId = event.publisher;
      if (!presenceUserId) return;

      const eventType = event.eventType;

      // Helper to extract status from various possible structures in Agora RTM v2
      const getStatus = (evt: any) => {
        if (!evt.states) return null;
        // Check direct states or nested MESSAGE/states property (v2.x variations)
        const s =
          evt.states.status ||
          evt.states.MESSAGE?.status ||
          (evt.states instanceof Map ? evt.states.get("status") : null);
        return s;
      };

      const status = getStatus(event);

      if (eventType === "REMOTE_JOIN" || eventType === "REMOTE_STATE_CHANGED") {
        if (status === "online") {
          onlineUsersRef.current.add(presenceUserId);
          callbacksRef.current.onUserOnline?.(presenceUserId);
        } else if (status === "offline") {
          onlineUsersRef.current.delete(presenceUserId);
          callbacksRef.current.onUserOffline?.(presenceUserId);
        }
      } else if (
        eventType === "REMOTE_LEAVE" ||
        eventType === "REMOTE_TIMEOUT"
      ) {
        onlineUsersRef.current.delete(presenceUserId);
        callbacksRef.current.onUserOffline?.(presenceUserId);
      } else if (eventType === "SNAPSHOT" && event.snapshot) {
        for (const user of event.snapshot) {
          if (user.userId && user.userId !== userId) {
            const userStatus =
              user.states?.status ||
              user.states?.MESSAGE?.status ||
              (user.states instanceof Map ? user.states.get("status") : null);
            if (userStatus === "online") {
              onlineUsersRef.current.add(user.userId);
              callbacksRef.current.onUserOnline?.(user.userId);
            }
          }
        }
      }
    },
    [userId],
  );

  // ─── Connect to Agora RTM ────────────────────────────────────

  const connect = useCallback(async () => {
    if (!userId) return;

    // If we're already connecting or already connected AS THIS USER, skip.
    if (sharedIsConnecting) return;
    if (sharedIsConnected && currentUserId === userId && sharedRtm) {
      // Still need to ensure listeners are attached for THIS instance
      sharedRtm.removeEventListener("message", handleRtmMessage);
      sharedRtm.removeEventListener("presence", handlePresenceEvent);
      sharedRtm.addEventListener("message", handleRtmMessage);
      sharedRtm.addEventListener("presence", handlePresenceEvent);

      setIsConnected(true);
      return;
    }

    // If the user changed, we should probably logout and re-create.
    // For now, let's just re-login if the ID differs, but v2 requires a new instance for a new ID.
    if (sharedRtm && currentUserId !== userId) {
      try {
        await sharedRtm.logout();
      } catch (err) {}
      sharedRtm = null;
      sharedIsConnected = false;
    }

    sharedIsConnecting = true;
    currentUserId = userId;
    setIsConnecting(true);
    setError(null);

    try {
      const { token, appId: tokenAppId } = await api.user.getRtmToken();

      if (!sharedRtm) {
        sharedRtm = new AgoraRTM.RTM(tokenAppId, userId, {
          logLevel: "error",
        });
      }

      sharedRtm.removeEventListener("message", handleRtmMessage);
      sharedRtm.removeEventListener("presence", handlePresenceEvent);
      sharedRtm.addEventListener("message", handleRtmMessage);
      sharedRtm.addEventListener("presence", handlePresenceEvent);

      // Listen for status changes (e.g. kicked by another session)
      sharedRtm.addEventListener("status", (event: any) => {
        if (
          event?.state === "DISCONNECTED" ||
          event?.reason === "KICKED" ||
          event?.reason === "REMOTE_LOGIN"
        ) {
          // Session was stolen by another tab/device — reset and auto-reconnect
          sharedIsConnected = false;
          sharedIsConnecting = false;
          sharedRtm = null;

          if (reconnectTimer) clearTimeout(reconnectTimer);
          reconnectTimer = setTimeout(() => {
            reconnectFn?.();
          }, 3000);
        }
      });

      // Only login if not already connected
      if (!sharedIsConnected) {
        await sharedRtm.login({ token });
        sharedIsConnected = true;

        await sharedRtm.subscribe(PRESENCE_CHANNEL, {
          withPresence: true,
          withMessage: false,
        });
      }

      setIsConnected(true);
      setIsConnecting(false);
      sharedIsConnecting = false;
      // Store reconnect function for kicked-session recovery
      reconnectFn = connect;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to connect";
      setError(message);
      setIsConnecting(false);
      sharedIsConnecting = false;
      sharedIsConnected = false;
    }
  }, [userId, handleRtmMessage, handlePresenceEvent]);

  // ─── Disconnect ───────────────────────────────────────────────

  const disconnect = useCallback(async () => {
    if (!sharedRtm) return;
    try {
      sharedRtm.removeEventListener("message", handleRtmMessage);
      sharedRtm.removeEventListener("presence", handlePresenceEvent);
    } catch (err) {}
    setIsConnected(false);
    setIsConnecting(false);
  }, [handleRtmMessage, handlePresenceEvent]);

  // ─── Send P2P message via RTM ─────────────────────────────────

  const sendRtmMessage = useCallback(
    async (targetUserId: string, message: RTMMessage): Promise<boolean> => {
      // If RTM was kicked/disconnected, attempt reconnect before giving up
      if (!sharedRtm || !sharedIsConnected) {
        try {
          await connect();
        } catch {
          return false;
        }
        if (!sharedRtm) return false;
      }
      try {
        await sharedRtm.publish(targetUserId, JSON.stringify(message), {
          channelType: "USER",
        });
        return true;
      } catch (err) {
        // If publish fails, try one reconnect and retry
        try {
          sharedIsConnected = false;
          sharedRtm = null;
          await connect();
          if (!sharedRtm) return false;
          await sharedRtm.publish(targetUserId, JSON.stringify(message), {
            channelType: "USER",
          });
          return true;
        } catch {
          return false;
        }
      }
    },
    [connect],
  );

  // ─── Public call signaling methods ────────────────────────────

  const sendCallInvitation = useCallback(
    async (
      calleeId: string,
      invitation: Omit<CallInvitation, "callerId" | "timestamp">,
    ): Promise<boolean> => {
      const msg: RTMCallMessage = {
        type: "call",
        sessionId: invitation.channelName,
        callerId: userId,
        callerName: displayName || "User",
        callType: invitation.callType,
      };
      analytics.call.initiated(calleeId, invitation.callType, {
        sessionId: invitation.channelName,
      });
      return sendRtmMessage(calleeId, msg);
    },
    [userId, displayName, avatar, sendRtmMessage],
  );

  const sendCallAccepted = useCallback(
    async (
      callerId: string,
      data: Omit<RTMCallAcceptedMessage, "type">,
    ): Promise<boolean> => {
      analytics.call.accepted(data.sessionId, {
        callerId,
        callType: data.callType,
      });
      return sendRtmMessage(callerId, { type: "callAccepted", ...data });
    },
    [sendRtmMessage],
  );

  const sendCallDeclined = useCallback(
    async (callerId: string, sessionId: string): Promise<boolean> => {
      analytics.call.rejected(sessionId, "declined_by_callee", { callerId });
      return sendRtmMessage(callerId, { type: "callDeclined", sessionId });
    },
    [sendRtmMessage],
  );

  const sendCallEnded = useCallback(
    async (otherUserId: string, sessionId: string): Promise<boolean> => {
      analytics.call.ended(sessionId, 0, { otherUserId });
      return sendRtmMessage(otherUserId, { type: "callEnded", sessionId });
    },
    [sendRtmMessage],
  );

  // ─── Presence helpers ────────────────────────────────────────

  const setUserOnline = useCallback(async () => {
    if (!sharedRtm) return;
    try {
      await sharedRtm.presence.setState(PRESENCE_CHANNEL, "MESSAGE", {
        status: "online",
      });
    } catch (err) {}
  }, []);

  const setUserOffline = useCallback(async () => {
    if (!sharedRtm) return;
    try {
      await sharedRtm.presence.setState(PRESENCE_CHANNEL, "MESSAGE", {
        status: "offline",
      });
    } catch (err) {}
  }, []);

  const subscribePresenceChannel = useCallback(
    async (_channelName: string) => {},
    [],
  );
  const subscribeToUserPresence = useCallback(
    async (_targetUserId: string) => {},
    [],
  );
  const unsubscribeFromUserPresence = useCallback(
    async (_targetUserId: string) => {},
    [],
  );
  const getOnlineUsers = useCallback(async (): Promise<string[]> => {
    return Array.from(onlineUsersRef.current);
  }, []);

  // ─── Lifecycle: connect RTM + billing WS ─────────────────────

  useEffect(() => {
    if (!userId) return;

    let isMounted = true;
    const init = async () => {
      await new Promise((r) => setTimeout(r, 100));
      if (!isMounted) return;
      connect();
      if (isMounted && options.sessionToken) {
        billingWs.connect(options.sessionToken);
      }
    };

    init();

    const handleBillingEnd = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      if (sessionId) callbacksRef.current.onBillingEnd?.(sessionId);
    };

    const handleBillingWarning = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      const remainingBalance = Number(payload?.remainingBalance ?? 0);
      const estimatedMinutesLeft = Number(payload?.estimatedMinutesLeft ?? 0);
      if (sessionId) {
        callbacksRef.current.onBillingWarning?.({
          sessionId,
          remainingBalance,
          estimatedMinutesLeft,
        });
      }
    };

    const handleBalanceUpdate = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      const newBalance = Number(payload?.newBalance ?? 0);
      const deducted = Number(payload?.deducted ?? 0);
      if (sessionId) {
        callbacksRef.current.onBalanceUpdate?.({
          sessionId,
          newBalance,
          deducted,
        });
      }
    };

    const handleCallTypeChanged = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      const callType = payload?.callType;
      const ratePerMinute = Number(payload?.ratePerMinute ?? 0);
      const companionRatePerMinute = Number(
        payload?.companionRatePerMinute ?? 0,
      );
      if (sessionId && (callType === "video" || callType === "voice")) {
        callbacksRef.current.onCallTypeChanged?.({
          sessionId,
          callType,
          ratePerMinute,
          companionRatePerMinute,
        });
      }
    };

    const handleCallEnded = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      if (sessionId) {
        callbacksRef.current.onCallCanceled?.(sessionId);
      }
    };

    // ─── Real-time presence updates via WS (instant, no Agora RTM latency) ───
    const handleIncomingCall = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      const callerId = payload?.callerId || "";
      const callerName = payload?.callerName || "User";
      const callerAvatar = payload?.callerAvatar;
      const callType = payload?.callType || "voice";
      const channelName = payload?.channelName || sessionId;

      if (!sessionId || !callerId) return;

      callbacksRef.current.onCallInvitation?.({
        callerId,
        callerName,
        callerAvatar,
        channelName,
        callType,
        ratePerMinute: 0,
        timestamp: Date.now(),
      });
    };

    const handlePresenceUpdate = (payload: any) => {
      const presenceUserId = payload?.userId;
      const state = payload?.state;
      if (!presenceUserId) return;

      if (state === "online") {
        onlineUsersRef.current.add(presenceUserId);
        callbacksRef.current.onUserOnline?.(presenceUserId);
      } else if (state === "offline" || state === "busy") {
        onlineUsersRef.current.delete(presenceUserId);
        callbacksRef.current.onUserOffline?.(presenceUserId);
      }
    };

    // ─── Server-pushed callAccepted/callDeclined (cross-platform) ───
    // The server delivers the caller's Agora credentials over WS so a web
    // caller can join even when the callee is Android/iOS (no RTM relay).
    const handleWsCallAccepted = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      const channelName = payload?.channelName || "";
      const token = payload?.token || "";
      const uid = Number(payload?.uid || 0);
      const appId = payload?.appId || "";
      const callType = payload?.callType || "voice";

      if (!sessionId || !channelName || !token || !appId) return;

      dispatchCallAccepted({
        sessionId,
        channelName,
        token,
        uid,
        appId,
        callType,
      });
    };

    const handleWsCallDeclined = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      if (!sessionId) return;

      callbacksRef.current.onCallDeclined?.({ sessionId });
      toastRef.current({
        title: "Call Declined",
        description: "The call was declined.",
        variant: "destructive",
      });
    };

    billingWs.on("callBillingEnd", handleBillingEnd);
    billingWs.on("callBillingWarning", handleBillingWarning);
    billingWs.on("walletBalanceUpdate", handleBalanceUpdate);
    billingWs.on("callEnded", handleCallEnded);
    billingWs.on("incomingCall", handleIncomingCall);
    billingWs.on("presenceUpdate", handlePresenceUpdate);
    billingWs.on("callAccepted", handleWsCallAccepted);
    billingWs.on("callDeclined", handleWsCallDeclined);
    billingWs.on("callTypeChanged", handleCallTypeChanged);

    return () => {
      isMounted = false;
      billingWs.off("callBillingEnd", handleBillingEnd);
      billingWs.off("callBillingWarning", handleBillingWarning);
      billingWs.off("walletBalanceUpdate", handleBalanceUpdate);
      billingWs.off("callEnded", handleCallEnded);
      billingWs.off("incomingCall", handleIncomingCall);
      billingWs.off("presenceUpdate", handlePresenceUpdate);
      billingWs.off("callAccepted", handleWsCallAccepted);
      billingWs.off("callDeclined", handleWsCallDeclined);
      billingWs.off("callTypeChanged", handleCallTypeChanged);
      billingWs.disconnect();
      disconnect();
    };
  }, [userId, connect, disconnect, dispatchCallAccepted, options.sessionToken]);

  // ─── Update billing WS token once session finishes loading ────
  const prevSessionTokenRef = useRef<string | undefined>(options.sessionToken);
  useEffect(() => {
    const prevToken = prevSessionTokenRef.current;
    const nextToken = options.sessionToken;
    prevSessionTokenRef.current = nextToken;
    if (!prevToken && nextToken) {
      billingWs.setToken(nextToken);
    }
  }, [options.sessionToken]);

  return {
    isConnected,
    isConnecting,
    error,
    connect,
    disconnect,
    sendCallInvitation,
    sendCallAccepted,
    sendCallDeclined,
    sendCallEnded,
    subscribePresenceChannel,
    setUserOnline,
    setUserOffline,
    subscribeToUserPresence,
    unsubscribeFromUserPresence,
    getOnlineUsers,
  };
}
