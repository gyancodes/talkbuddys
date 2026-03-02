import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { wsClient } from "@/lib/socket";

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

interface UseAgoraSignalingOptions {
  appId: string;
  userId: string;
  /** Session token from better-auth for WebSocket authentication */
  sessionToken?: string;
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
  sendCallInvitation: (
    calleeId: string,
    invitation: Omit<CallInvitation, "callerId" | "timestamp">,
  ) => Promise<boolean>;
  acceptCall: (callerId: string, channelName: string) => Promise<boolean>;
  declineCall: (
    callerId: string,
    channelName: string,
    reason?: string,
  ) => Promise<boolean>;
  cancelCall: (calleeId: string, channelName: string) => Promise<boolean>;
  setUserOnline: () => Promise<void>;
  setUserOffline: () => Promise<void>;
  subscribeToUserPresence: (userId: string) => Promise<void>;
  unsubscribeFromUserPresence: (userId: string) => Promise<void>;
  getOnlineUsers: () => Promise<string[]>;
}

export function useAgoraSignaling(
  options: UseAgoraSignalingOptions,
): UseAgoraSignalingReturn {
  const {
    userId,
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
  const isConnectedRef = useRef(false);
  const isConnectingRef = useRef(false);
  const onlineUsersRef = useRef<Set<string>>(new Set());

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

  useEffect(() => {
    isConnectedRef.current = isConnected;
  }, [isConnected]);

  useEffect(() => {
    isConnectingRef.current = isConnecting;
  }, [isConnecting]);

  const connect = useCallback(async () => {
    if (isConnectedRef.current || isConnectingRef.current) return;
    setError(null);
    setIsConnecting(true);
    // Set auth token before connecting (for cross-origin production auth)
    if (options.sessionToken) {
      wsClient.setAuthToken(options.sessionToken);
    }
    wsClient.connect();
  }, [options.sessionToken]);

  const disconnect = useCallback(async () => {
    wsClient.disconnect();
    setIsConnected(false);
    setIsConnecting(false);
  }, []);

  const setUserOnline = useCallback(async () => {
    wsClient.send("status_update", { isOnline: true });
  }, []);

  const setUserOffline = useCallback(async () => {
    wsClient.send("status_update", { isOnline: false });
  }, []);

  const subscribeToUserPresence = useCallback(async (_targetUserId: string) => {
    // Presence is broadcast from backend, no per-user subscription required.
  }, []);

  const unsubscribeFromUserPresence = useCallback(
    async (_targetUserId: string) => {
      // Presence is broadcast from backend, no per-user subscription required.
    },
    [],
  );

  const getOnlineUsers = useCallback(async (): Promise<string[]> => {
    return Array.from(onlineUsersRef.current);
  }, []);

  // Server already creates/dispatches invitations through /api/sessions/create.
  const sendCallInvitation = useCallback(
    async (
      _calleeId: string,
      _invitation: Omit<CallInvitation, "callerId" | "timestamp">,
    ): Promise<boolean> => {
      return true;
    },
    [],
  );

  // Call lifecycle is handled by session APIs and backend WebSocket events.
  const acceptCall = useCallback(
    async (_callerId: string, _channelName: string): Promise<boolean> => true,
    [],
  );

  const declineCall = useCallback(
    async (
      _callerId: string,
      _channelName: string,
      _reason?: string,
    ): Promise<boolean> => true,
    [],
  );

  const cancelCall = useCallback(
    async (_calleeId: string, _channelName: string): Promise<boolean> => true,
    [],
  );

  useEffect(() => {
    if (!userId) return;

    const handleConnect = () => {
      setIsConnected(true);
      setIsConnecting(false);
      setError(null);
    };

    const handleDisconnect = () => {
      setIsConnected(false);
    };

    const handleSocketError = (socketError: unknown) => {
      const message =
        socketError instanceof Error
          ? socketError.message
          : "Failed to connect to signaling server";
      setError(message);
      setIsConnected(false);
      setIsConnecting(false);
      console.error("[Signaling] WebSocket error:", socketError);
    };

    const handleIncomingCall = (payload: any) => {
      const invitation: CallInvitation = {
        callerId: payload?.callerId || "",
        callerName: payload?.callerName || "Unknown",
        callerAvatar: payload?.callerAvatar,
        channelName: payload?.sessionId || "",
        callType: payload?.callType === "video" ? "video" : "voice",
        ratePerMinute: 0,
        timestamp: Number(payload?.timestamp || Date.now()),
      };

      if (!invitation.callerId || !invitation.channelName) return;
      callbacksRef.current.onCallInvitation?.(invitation);
      toastRef.current({
        title: "Incoming Call",
        description: `${invitation.callerName} is calling you`,
      });
    };

    const handleCallAccepted = (payload: any) => {
      const accepted: CallAcceptedEvent = {
        sessionId: payload?.sessionId || "",
        channelName: payload?.channelName || payload?.roomId || "",
        token: payload?.token || "",
        uid: Number(payload?.uid || 0),
        appId: payload?.appId || "",
        callType: payload?.callType === "voice" ? "voice" : "video",
      };

      if (!accepted.sessionId || !accepted.channelName) return;
      callbacksRef.current.onCallAccepted?.(accepted);
    };

    const handleCallDeclined = (payload: any) => {
      const event: CallDeclinedEvent = {
        sessionId: payload?.sessionId || "",
      };
      callbacksRef.current.onCallDeclined?.(event);
      toastRef.current({
        title: "Call Declined",
        description: "The call was declined.",
        variant: "destructive",
      });
    };

    const handleCallEnded = (payload: any) => {
      const sessionId = payload?.sessionId || "";
      if (sessionId) {
        callbacksRef.current.onCallCanceled?.(sessionId);
      }
    };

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

    const handlePresence = (payload: any) => {
      const presenceUserId = payload?.userId;
      const state = payload?.state;
      if (!presenceUserId || typeof state !== "string") return;

      if (state === "online" || state === "busy") {
        onlineUsersRef.current.add(presenceUserId);
        callbacksRef.current.onUserOnline?.(presenceUserId);
        return;
      }

      if (state === "offline") {
        onlineUsersRef.current.delete(presenceUserId);
        callbacksRef.current.onUserOffline?.(presenceUserId);
      }
    };

    wsClient.on("connect", handleConnect);
    wsClient.on("disconnect", handleDisconnect);
    wsClient.on("error", handleSocketError);
    wsClient.on("call", handleIncomingCall);
    wsClient.on("callAccepted", handleCallAccepted);
    wsClient.on("callDeclined", handleCallDeclined);
    wsClient.on("callEnded", handleCallEnded);
    wsClient.on("callBillingEnd", handleBillingEnd);
    wsClient.on("callBillingWarning", handleBillingWarning);
    wsClient.on("walletBalanceUpdate", handleBalanceUpdate);
    wsClient.on("presence", handlePresence);

    connect();

    return () => {
      wsClient.off("connect", handleConnect);
      wsClient.off("disconnect", handleDisconnect);
      wsClient.off("error", handleSocketError);
      wsClient.off("call", handleIncomingCall);
      wsClient.off("callAccepted", handleCallAccepted);
      wsClient.off("callDeclined", handleCallDeclined);
      wsClient.off("callEnded", handleCallEnded);
      wsClient.off("callBillingEnd", handleBillingEnd);
      wsClient.off("callBillingWarning", handleBillingWarning);
      wsClient.off("walletBalanceUpdate", handleBalanceUpdate);
      wsClient.off("presence", handlePresence);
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
    acceptCall,
    declineCall,
    cancelCall,
    setUserOnline,
    setUserOffline,
    subscribeToUserPresence,
    unsubscribeFromUserPresence,
    getOnlineUsers,
  };
}
