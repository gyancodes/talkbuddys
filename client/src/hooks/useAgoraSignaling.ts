import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { billingWs } from "@/lib/socket";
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
  displayName?: string;
  avatar?: string;
  onCallInvitation?: (invitation: CallInvitation) => void;
  onCallAccepted?: (event: CallAcceptedEvent) => void;
  onCallDeclined?: (event: CallDeclinedEvent) => void;
  onCallCanceled?: (channelName: string) => void;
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
  } = options;
  const { toast } = useToast();
  const toastRef = useRef(toast);

  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rtmRef = useRef<RTMClient | null>(null);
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
  });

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
  ]);

  // ─── RTM message handler ─────────────────────────────────────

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
          callbacksRef.current.onCallAccepted?.(accepted);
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
      console.error("[RTM] Failed to parse message:", err);
    }
  }, []);

  // ─── Presence event handler ───────────────────────────────────

  const handlePresenceEvent = useCallback(
    (event: any) => {
      const presenceUserId = event.publisher;
      if (!presenceUserId) return;

      if (
        event.eventType === "REMOTE_JOIN" ||
        event.eventType === "REMOTE_STATE_CHANGED"
      ) {
        onlineUsersRef.current.add(presenceUserId);
        callbacksRef.current.onUserOnline?.(presenceUserId);
      } else if (
        event.eventType === "REMOTE_LEAVE" ||
        event.eventType === "REMOTE_TIMEOUT"
      ) {
        onlineUsersRef.current.delete(presenceUserId);
        callbacksRef.current.onUserOffline?.(presenceUserId);
      } else if (event.eventType === "SNAPSHOT" && event.snapshot) {
        // Initial snapshot of who's online
        for (const user of event.snapshot) {
          if (user.userId && user.userId !== userId) {
            onlineUsersRef.current.add(user.userId);
            callbacksRef.current.onUserOnline?.(user.userId);
          }
        }
      }
    },
    [userId],
  );

  // ─── Connect to Agora RTM ────────────────────────────────────

  const connect = useCallback(async () => {
    if (rtmRef.current || !userId || isConnecting) return;

    setIsConnecting(true);
    setError(null);

    try {
      // Fetch RTM token from our server
      const { token, appId } = await api.user.getRtmToken();

      // Create RTM client
      const rtm = new AgoraRTM.RTM(appId, userId, {
        logLevel: "warn",
      });

      // Add event listeners
      rtm.addEventListener("message", handleRtmMessage);
      rtm.addEventListener("presence", handlePresenceEvent);

      // Login
      await rtm.login({ token });

      // Subscribe to own user channel (for receiving P2P call messages)
      // In RTM v2, publishing with channelType: 'USER' delivers to the userId directly
      // — no explicit subscribe needed for user channels

      // Subscribe to the shared presence channel
      await rtm.subscribe(PRESENCE_CHANNEL, {
        withPresence: true,
        withMessage: false,
      });

      rtmRef.current = rtm;
      setIsConnected(true);
      setIsConnecting(false);

      console.log("[RTM] Connected and subscribed to presence channel");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to connect to Agora RTM";
      console.error("[RTM] Connection error:", err);
      setError(message);
      setIsConnecting(false);
    }
  }, [userId, handleRtmMessage, handlePresenceEvent]);

  // ─── Disconnect ───────────────────────────────────────────────

  const disconnect = useCallback(async () => {
    const rtm = rtmRef.current;
    if (!rtm) return;

    try {
      rtm.removeEventListener("message", handleRtmMessage);
      rtm.removeEventListener("presence", handlePresenceEvent);
      await rtm.unsubscribe(PRESENCE_CHANNEL);
      await rtm.logout();
    } catch (err) {
      console.error("[RTM] Disconnect error:", err);
    }

    rtmRef.current = null;
    setIsConnected(false);
    setIsConnecting(false);
  }, [handleRtmMessage, handlePresenceEvent]);

  // ─── Send P2P message via RTM ─────────────────────────────────

  const sendRtmMessage = useCallback(
    async (targetUserId: string, message: RTMMessage): Promise<boolean> => {
      const rtm = rtmRef.current;
      if (!rtm) {
        console.warn("[RTM] Not connected, cannot send message");
        return false;
      }

      try {
        await rtm.publish(targetUserId, JSON.stringify(message), {
          channelType: "USER",
        });
        return true;
      } catch (err) {
        console.error("[RTM] Failed to send message:", err);
        return false;
      }
    },
    [],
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
        callerAvatar: avatar,
        callType: invitation.callType,
      };
      return sendRtmMessage(calleeId, msg);
    },
    [userId, displayName, avatar, sendRtmMessage],
  );

  const sendCallAccepted = useCallback(
    async (
      callerId: string,
      data: Omit<RTMCallAcceptedMessage, "type">,
    ): Promise<boolean> => {
      return sendRtmMessage(callerId, { type: "callAccepted", ...data });
    },
    [sendRtmMessage],
  );

  const sendCallDeclined = useCallback(
    async (callerId: string, sessionId: string): Promise<boolean> => {
      return sendRtmMessage(callerId, { type: "callDeclined", sessionId });
    },
    [sendRtmMessage],
  );

  const sendCallEnded = useCallback(
    async (otherUserId: string, sessionId: string): Promise<boolean> => {
      return sendRtmMessage(otherUserId, { type: "callEnded", sessionId });
    },
    [sendRtmMessage],
  );

  // ─── Presence helpers ────────────────────────────────────────

  const setUserOnline = useCallback(async () => {
    const rtm = rtmRef.current;
    if (!rtm) return;
    try {
      await rtm.presence.setState(PRESENCE_CHANNEL, "MESSAGE", {
        status: "online",
      });
    } catch (err) {
      console.error("[RTM] Failed to set online state:", err);
    }
  }, []);

  const setUserOffline = useCallback(async () => {
    const rtm = rtmRef.current;
    if (!rtm) return;
    try {
      await rtm.presence.removeState(PRESENCE_CHANNEL, "MESSAGE");
    } catch (err) {
      console.error("[RTM] Failed to remove state:", err);
    }
  }, []);

  const subscribePresenceChannel = useCallback(async (_channelName: string) => {
    // Already subscribed to PRESENCE_CHANNEL on connect
  }, []);

  const subscribeToUserPresence = useCallback(async (_targetUserId: string) => {
    // Presence is handled via the shared PRESENCE_CHANNEL subscription
  }, []);

  const unsubscribeFromUserPresence = useCallback(
    async (_targetUserId: string) => {
      // Presence is handled via the shared PRESENCE_CHANNEL subscription
    },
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
      // Delay to let any previous StrictMode cleanup (RTM logout) finish
      await new Promise((r) => setTimeout(r, 500));
      if (!isMounted) return;

      // Connect to Agora RTM
      await connect();

      // Connect billing WS for server-initiated billing events
      if (isMounted) {
        billingWs.connect();
      }
    };

    init();

    const handleBillingEnd = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      if (!sessionId) return;
      callbacksRef.current.onBillingEnd?.(sessionId);
    };

    const handleBillingWarning = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      const remainingBalance = Number(payload?.remainingBalance ?? 0);
      const estimatedMinutesLeft = Number(payload?.estimatedMinutesLeft ?? 0);
      if (!sessionId) return;
      callbacksRef.current.onBillingWarning?.({
        sessionId,
        remainingBalance,
        estimatedMinutesLeft,
      });
    };

    const handleBalanceUpdate = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      const newBalance = Number(payload?.newBalance ?? 0);
      const deducted = Number(payload?.deducted ?? 0);
      if (!sessionId) return;
      callbacksRef.current.onBalanceUpdate?.({
        sessionId,
        newBalance,
        deducted,
      });
    };

    billingWs.on("callBillingEnd", handleBillingEnd);
    billingWs.on("callBillingWarning", handleBillingWarning);
    billingWs.on("walletBalanceUpdate", handleBalanceUpdate);

    return () => {
      isMounted = false;
      billingWs.off("callBillingEnd", handleBillingEnd);
      billingWs.off("callBillingWarning", handleBillingWarning);
      billingWs.off("walletBalanceUpdate", handleBalanceUpdate);
      billingWs.disconnect();
      disconnect();
    };
  }, [userId, connect, disconnect]);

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
