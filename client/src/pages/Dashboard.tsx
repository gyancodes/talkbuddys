import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Wallet,
  User,
  LogOut,
  Plus,
  Bell,
  Moon,
  Sun,
  Loader2,
  ShieldCheck,
  Search,
  Star,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSession, signOut } from "@/lib/auth";
import { NOINDEX_ROBOTS, useSeo } from "@/lib/seo";
import { api } from "@/lib/api";
import type { UserProfile, WalletSummary } from "@/lib/api";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { useAgora } from "@/hooks/useAgora";
import {
  useAgoraSignaling,
  type CallAcceptedEvent,
  type CallDeclinedEvent,
  type CallInvitation,
} from "@/hooks/useAgoraSignaling";
import {
  CompanionCard,
  IncomingCallModal,
  ActiveCallInterface,
  CallingModal,
} from "@/components/call";
import type { Companion } from "@/components/call";
import { TransactionHistory } from "@/components/TransactionHistory";
import { ReviewWidget } from "@/components/review/ReviewWidget";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { billingWs } from "@/lib/socket";
import { getActualRate } from "@/lib/callRates";
import {
  SimpleProfileEditor,
  type SimpleProfileForm,
} from "@/components/profile/SimpleProfileEditor";

// ─── Types ──────────────────────────────────────────────────────

interface IncomingCall {
  sessionId: string;
  callerId: string;
  callerName: string;
  callerAvatar?: string;
  callType: "video" | "voice";
}

interface ActiveCallInfo {
  sessionId: string;
  channelName: string;
  token: string;
  uid: number;
  appId: string;
  callType: "video" | "voice";
  remoteName: string;
  remoteAvatar?: string;
  remoteUserId: string;
  ratePerMinute: number;
}

// ─── Loading Spinner ────────────────────────────────────────────

const LoadingSpinner = () => (
  <div className="flex justify-center items-center h-40">
    <Loader2 className="w-8 h-8 animate-spin text-primary" />
  </div>
);

const createUserProfileForm = (
  profile?: Partial<UserProfile>,
  session?: {
    id?: string;
    name?: string | null;
    email?: string | null;
  },
): SimpleProfileForm => ({
  name: profile?.name ?? session?.name ?? "",
  email: profile?.email ?? session?.email ?? "",
  avatar: profile?.avatar ?? "",
  bio: profile?.bio ?? "",
  gender: profile?.gender ?? "",
  phone: profile?.phone ?? "",
  city: profile?.city ?? "",
  country: profile?.country ?? "",
  age: "",
  interests: profile?.interests ?? [],
  languages: [],
  tags: [],
});

// ─── Main Dashboard ─────────────────────────────────────────────

export default function Dashboard() {
  useSeo({
    title: "Your TalkBuddys Dashboard",
    description:
      "Browse verified companions, start a voice or video call, manage your profile and keep an eye on your coin wallet.",
    path: "/dashboard",
    robots: NOINDEX_ROBOTS,
  });

  const [activeTab, setActiveTab] = useState<"browse" | "profile" | "wallet">(
    "browse",
  );
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isDarkMode, setIsDarkMode] = useState(false);
  const isMobile = useIsMobile();

  // Auth
  const { data: session, isPending: isSessionLoading } = useSession();

  // Wallet
  const [walletSummary, setWalletSummary] = useState<WalletSummary | null>(
    null,
  );
  const [profileForm, setProfileForm] = useState<SimpleProfileForm>(
    createUserProfileForm(),
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Companions
  const [companions, setCompanions] = useState<Companion[]>([]);
  const [isLoadingCompanions, setIsLoadingCompanions] = useState(true);

  // Call state
  const [isCalling, setIsCalling] = useState(false);
  const [callingCompanion, setCallingCompanion] = useState<Companion | null>(
    null,
  );
  const [callingType, setCallingType] = useState<"video" | "voice">("video");
  const [callingSessionId, setCallingSessionId] = useState<string | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCallInfo | null>(null);
  const [isSwitchingCallType, setIsSwitchingCallType] = useState(false);
  const [pendingReview, setPendingReview] = useState<{
    targetId: string;
    targetName: string;
    sessionId: string;
  } | null>(null);

  // Agora
  const agora = useAgora();

  // Agora Signaling for real-time communication
  const appId = import.meta.env.VITE_AGORA_APP_ID || "";

  const signaling = useAgoraSignaling({
    appId,
    userId: session?.user?.id || "",
    sessionToken: session?.session?.token,
    displayName: session?.user?.name || session?.user?.email || "User",
    avatar: profileForm.avatar || undefined,
    onCallInvitation: (invitation: CallInvitation) => {
      setIncomingCall({
        sessionId: invitation.channelName, // Using channelName as sessionId
        callerId: invitation.callerId,
        callerName: invitation.callerName,
        callerAvatar: invitation.callerAvatar,
        callType: invitation.callType,
      });
    },
    onCallAccepted: async (event: CallAcceptedEvent) => {
      if (callingSessionId && event.sessionId !== callingSessionId) return;

      setIsCalling(false);

      const rate = getActualRate(callingType);

      try {
        setActiveCall({
          sessionId: event.sessionId,
          channelName: event.channelName,
          token: event.token,
          uid: event.uid,
          appId: event.appId,
          callType: event.callType || callingType,
          remoteName: callingCompanion?.name || "Companion",
          remoteAvatar: callingCompanion?.avatar,
          remoteUserId: callingCompanion?.id || "",
          ratePerMinute: rate,
        });

        await agora.joinChannel(
          event.appId,
          event.channelName,
          event.token,
          event.uid,
          event.callType || callingType,
        );
      } catch (err) {
        toast({
          title: "Error",
          description: "Failed to join call",
          variant: "destructive",
        });
      }
    },
    onCallDeclined: (event: CallDeclinedEvent) => {
      if (callingSessionId && event.sessionId !== callingSessionId) return;
      setIsCalling(false);
      setCallingCompanion(null);
      setCallingSessionId(null);
      toast({
        title: "Call Declined",
        description: "The companion declined your call.",
        variant: "destructive",
      });
    },
    onCallCanceled: async (sessionId: string) => {
      setIncomingCall((current) =>
        current?.sessionId === sessionId ? null : current,
      );

      if (activeCall && activeCall.sessionId === sessionId) {
        await agora.leaveChannel();
        setActiveCall(null);
        setCallingCompanion(null);
        setCallingSessionId(null);
        toast({
          title: "Call Ended",
          description: "The other user ended the call.",
        });
        api.wallet
          .getSummary()
          .then(setWalletSummary)
          .catch(() => {});
      }
    },
    onUserOnline: (userId: string) => {
      setCompanions((prev) =>
        prev.map((c) => (c.id === userId ? { ...c, isOnline: true, presenceState: "online" as const } : c)),
      );
    },
    onUserOffline: (userId: string) => {
      setCompanions((prev) =>
        prev.map((c) => (c.id === userId ? { ...c, isOnline: false } : c)),
      );
    },
    onBillingWarning: ({ sessionId, estimatedMinutesLeft }) => {
      if (!activeCall || activeCall.sessionId !== sessionId) return;
      toast({
        title: "Low Balance",
        description: `~${estimatedMinutesLeft} minute(s) of call time remaining.`,
        variant: "destructive",
      });
    },
    onBillingEnd: async (sessionId: string) => {
      // Backend ended the call due to insufficient balance
      setActiveCall((current) => {
        if (!current || current.sessionId !== sessionId) return current;
        return null;
      });

      await agora.leaveChannel();

      setCallingCompanion(null);
      setCallingSessionId(null);

      toast({
        title: "Call Ended",
        description: "Your balance has been exhausted.",
        variant: "destructive",
      });

      api.wallet
        .getSummary()
        .then(setWalletSummary)
        .catch(() => {});
    },
    onBalanceUpdate: ({ newBalance }) => {
      setWalletSummary((prev) =>
        prev ? { ...prev, balance: newBalance } : prev,
      );
    },
    onCallTypeChanged: async ({
      sessionId,
      callType,
      ratePerMinute,
    }) => {
      if (!activeCall || activeCall.sessionId !== sessionId) return;
      // If WE initiated the switch, handleSwitchCallType already handles
      // startVideo/stopVideo — skip to avoid double-publish.
      if (isSwitchingCallType) return;
      setActiveCall((current) =>
        current && current.sessionId === sessionId
          ? { ...current, callType, ratePerMinute }
          : current,
      );
      if (callType === "video") {
        await agora.startVideo();
      } else {
        await agora.stopVideo();
      }
    },
  });

  // Agora RTC network-drop grace timer (10s)
  const NETWORK_DROP_GRACE_MS = 10_000;
  useEffect(() => {
    if (agora.connectionState === "CONNECTED") return;

    if (agora.connectionState === "RECONNECTING" || agora.connectionState === "DISCONNECTED") {
      const timer = setTimeout(() => {
        if (!activeCall) return;
        api.sessions.end(activeCall.sessionId).catch(() => {});
        signaling.sendCallEnded(activeCall.remoteUserId, activeCall.sessionId).catch(() => {});
        agora.leaveChannel();
        setActiveCall(null);
        setCallingCompanion(null);
        setCallingSessionId(null);
        toast({
          title: "Call Ended",
          description: "Network connection lost. The call has been ended.",
          variant: "destructive",
        });
        api.wallet.getSummary().then(setWalletSummary).catch(() => {});
      }, NETWORK_DROP_GRACE_MS);
      return () => clearTimeout(timer);
    }
  }, [agora.connectionState, activeCall, signaling, toast]);

  // ─── Auth redirect ──────────────────────────────────────────
  useEffect(() => {
    if (!isSessionLoading && !session?.user) {
      navigate({ to: "/login" });
    }
  }, [session, isSessionLoading, navigate]);

  useEffect(() => {
    if (!session?.user) return;

    setProfileForm((current) =>
      current.email || current.name
        ? current
        : createUserProfileForm(undefined, {
            id: session.user.id,
            name: session.user.name,
            email: session.user.email,
          }),
    );
  }, [
    session?.user?.email,
    session?.user?.id,
    session?.user?.name,
  ]);

  // ─── Dark mode ──────────────────────────────────────────────
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const savedTheme = window.localStorage.getItem("theme");
    const shouldUseDark = savedTheme
      ? savedTheme === "dark"
      : mediaQuery.matches;

    document.documentElement.classList.toggle("dark", shouldUseDark);
    setIsDarkMode(shouldUseDark);

    const handleSystemThemeChange = (event: MediaQueryListEvent) => {
      if (window.localStorage.getItem("theme")) return;
      document.documentElement.classList.toggle("dark", event.matches);
      setIsDarkMode(event.matches);
    };

    mediaQuery.addEventListener("change", handleSystemThemeChange);

    return () => {
      mediaQuery.removeEventListener("change", handleSystemThemeChange);
    };
  }, []);

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      window.localStorage.setItem("theme", next ? "dark" : "light");
      return next;
    });
  };

  // ─── Fetch wallet and companions (with polling) ───────────────
  const refreshWalletSummary = useCallback(async () => {
    const walletRes = await api.wallet.getSummary();
    setWalletSummary(walletRes);
  }, []);

  useEffect(() => {
    if (!session?.user?.id) return;

    const fetchData = async () => {
      try {
        const [compRes, , profileRes] = await Promise.all([
          api.companions.search({}),
          refreshWalletSummary(),
          api.user.getProfile(),
        ]);

        // Handle both possible response formats for companions
        const rawList = compRes.companions || compRes || [];
        const companionList: Companion[] = rawList
          .map((c: Record<string, unknown>) => ({
            id: c.id as string,
            name: c.name as string,
            avatar: c.avatar as string | undefined,
            bio: c.bio as string | undefined,
            tags: c.tags as string[] | undefined,
            languages: c.languages as string[] | undefined,
            priceVoice: c.priceVoice as number | undefined,
            priceVideo: c.priceVideo as number | undefined,
            priceChat: (c.priceChat as number) || 0,
            rating: c.rating as number | undefined,
            reviewCount: c.reviewCount as number | undefined,
            isOnline: c.isOnline as boolean | undefined,
            presenceState: (c.presenceState as "online" | "busy" | "offline") || (c.isOnline ? "online" : "offline"),
            verified: c.verified as boolean | undefined,
          }))
          .filter((c: Companion) => c.id !== session.user?.id);

        setCompanions(companionList);
        if (profileRes) {
          setProfileForm(
            createUserProfileForm(profileRes, {
              id: session.user.id,
              name: session.user.name,
              email: session.user.email,
            }),
          );
        }
        setIsLoadingCompanions(false);
      } catch (err) {
        // Log removed for production
      }
    };

    fetchData();

    // Polling every 30 seconds as a fallback (Agora RTM handles real-time)
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [session?.user?.id, refreshWalletSummary]);

  const handleSaveProfile = useCallback(async () => {
    if (!session?.user) return;

    if (!profileForm.name.trim()) {
      toast({
        title: "Name is required",
        description: "Please enter your name before saving.",
        variant: "destructive",
      });
      return;
    }

    setIsSavingProfile(true);

    try {
      const response = await api.user.updateProfile({
        name: profileForm.name,
        avatar: profileForm.avatar,
        bio: profileForm.bio,
        gender: profileForm.gender,
        phone: profileForm.phone,
        city: profileForm.city,
        country: profileForm.country,
        interests: profileForm.interests,
      });

      if (response) {
        setProfileForm(
          createUserProfileForm(response, {
            id: session.user.id,
            name: profileForm.name,
            email: session.user.email,
          }),
        );
      }

      toast({
        title: "Profile updated",
        description: "Your profile has been saved.",
      });
    } catch (error: unknown) {
      toast({
        title: "Unable to save profile",
        description:
          error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSavingProfile(false);
    }
  }, [profileForm, session?.user, toast]);

  // ─── Sync presenceState from WS updates (busy/online/offline) ────
  useEffect(() => {
    const handlePresenceState = (payload: any) => {
      const userId = payload?.userId;
      const state = payload?.state as "online" | "busy" | "offline" | undefined;
      if (!userId || !state) return;

      setCompanions((prev) =>
        prev.map((c) =>
          c.id === userId
            ? {
                ...c,
                presenceState: state,
                isOnline: state === "online",
              }
            : c,
        ),
      );
    };

    billingWs.on("presenceUpdate", handlePresenceState);
    return () => {
      billingWs.off("presenceUpdate", handlePresenceState);
    };
  }, []);

  // ─── Call actions ───────────────────────────────────────────

  const initiateCall = useCallback(
    async (companion: Companion, callType: "video" | "voice") => {
      if (!session?.user) return;

      const rate = getActualRate(callType);
      if (walletSummary && walletSummary.balance < rate) {
        toast({
          title: "Insufficient Balance",
          description: "Please recharge your wallet to make a call.",
          variant: "destructive",
        });
        setActiveTab("wallet");
        return;
      }

      try {
        setCallingCompanion(companion);
        setCallingType(callType);
        setIsCalling(true);

        // Create session through API
        const result = await api.sessions.create(companion.id, callType);
        const sessionId = result.sessionId;
        setCallingSessionId(sessionId);

        // Notify callee via RTM
        await signaling.sendCallInvitation(companion.id, {
          channelName: sessionId,
          callerName: session.user.name || "User",
          callerAvatar: profileForm.avatar || undefined,
          callType,
          ratePerMinute: rate,
        });
      } catch (err: unknown) {
        setIsCalling(false);
        setCallingCompanion(null);
        const message =
          err instanceof Error ? err.message : "Failed to initiate call";
        toast({
          title: "Call Failed",
          description: message,
          variant: "destructive",
        });
      }
    },
    [session, walletSummary, toast, signaling],
  );

  const cancelCall = useCallback(async () => {
    if (callingSessionId && callingCompanion) {
      try {
        await api.sessions.end(callingSessionId);
        // Notify callee that call was canceled via RTM
        await signaling.sendCallEnded(callingCompanion.id, callingSessionId);
      } catch {
        // ignore
      }
    }
    setIsCalling(false);
    setCallingCompanion(null);
    setCallingSessionId(null);
  }, [callingSessionId, callingCompanion, signaling]);

  const handleAcceptIncoming = useCallback(async () => {
    if (!incomingCall) return;
    try {
      const result = await api.sessions.accept(incomingCall.sessionId);
      setIncomingCall(null);

      // Join Agora channel with the returned data
      const {
        channelName,
        token,
        uid,
        appId,
        callType,
        callerToken,
        callerUid,
        callerId,
      } = result;
      setActiveCall({
        sessionId: incomingCall.sessionId,
        channelName,
        token,
        uid,
        appId,
        callType: callType || incomingCall.callType,
        remoteName: incomingCall.callerName,
        remoteAvatar: incomingCall.callerAvatar,
        remoteUserId: callerId || incomingCall.callerId,
        ratePerMinute: 0, // Companion doesn't pay
      });

      // Relay caller's token via RTM so they can join the channel
      await signaling.sendCallAccepted(callerId || incomingCall.callerId, {
        sessionId: incomingCall.sessionId,
        channelName,
        token: callerToken,
        uid: callerUid,
        appId,
        callType: callType || incomingCall.callType,
      });

      await agora.joinChannel(
        appId,
        channelName,
        token,
        uid,
        callType || incomingCall.callType,
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to accept call";
      toast({ title: "Error", description: message, variant: "destructive" });
      setIncomingCall(null);
    }
  }, [incomingCall, agora, toast, signaling]);

  const handleDeclineIncoming = useCallback(async () => {
    if (!incomingCall) return;
    try {
      await api.sessions.decline(incomingCall.sessionId);
      // Notify caller via RTM
      await signaling.sendCallDeclined(
        incomingCall.callerId,
        incomingCall.sessionId,
      );
    } catch {
      // ignore
    }
    setIncomingCall(null);
  }, [incomingCall, signaling]);

  const handleEndCall = useCallback(async () => {
    if (activeCall) {
      try {
        await api.sessions.end(activeCall.sessionId);
        if (activeCall.remoteUserId) {
          await signaling.sendCallEnded(activeCall.remoteUserId, activeCall.sessionId);
        }
        setPendingReview({
          targetId: activeCall.remoteUserId,
          targetName: activeCall.remoteName,
          sessionId: activeCall.sessionId,
        });
      } catch {
        // ignore
      }
    }
    await agora.leaveChannel();
    setActiveCall(null);
    setCallingCompanion(null);
    setCallingSessionId(null);
    api.wallet.getSummary().then(setWalletSummary).catch(() => {});
  }, [activeCall, agora, signaling]);

  const handleLowBalance = useCallback(
    (remainingMinutes: number) => {
      toast({
        title: "⚠️ Low Balance",
        description: `~${remainingMinutes} minute(s) of call time remaining.`,
        variant: "destructive",
      });
    },
    [toast],
  );

  const handleBalanceExhausted = useCallback(async () => {
    if (activeCall) {
      try {
        await api.sessions.end(activeCall.sessionId);
      } catch {
        // ignore
      }
    }
    await agora.leaveChannel();
    setActiveCall(null);
    toast({
      title: "Call Ended",
      description: "Your balance has been exhausted.",
      variant: "destructive",
    });
    api.wallet.getSummary().then(setWalletSummary).catch(() => {});
  }, [activeCall, agora, toast]);

  const handleSwitchCallType = useCallback(
    async (newCallType: "video" | "voice") => {
      if (!activeCall || isSwitchingCallType) return;
      if (activeCall.callType === newCallType) return;

      setIsSwitchingCallType(true);
      try {
        const result = await api.sessions.switchCallType(
          activeCall.sessionId,
          newCallType,
        );

        setActiveCall((current) =>
          current && current.sessionId === activeCall.sessionId
            ? {
                ...current,
                callType: result.callType,
                ratePerMinute: result.ratePerMinute,
              }
            : current,
        );

        if (newCallType === "video") {
          await agora.startVideo();
          toast({
            title: "Switched to Video",
            description: `Now billing at ₹${result.ratePerMinute}/min.`,
          });
        } else {
          await agora.stopVideo();
          toast({
            title: "Switched to Voice",
            description: `Now billing at ₹${result.ratePerMinute}/min.`,
          });
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Failed to switch call type";
        toast({
          title: "Switch Failed",
          description: message,
          variant: "destructive",
        });
      } finally {
        setIsSwitchingCallType(false);
      }
    },
    [activeCall, isSwitchingCallType, agora, toast],
  );

  // ─── Loading state ──────────────────────────────────────────

  if (isSessionLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session?.user) return null;

  const userData = {
    name: profileForm.name || session.user.name || "User",
    email: profileForm.email || session.user.email || "",
    balance: walletSummary?.balance || 0,
    totalCredited: walletSummary?.totalCredited || 0,
    totalDebited: walletSummary?.totalDebited || 0,
    lastTransactionAt: walletSummary?.lastTransactionAt || null,
    bio: profileForm.bio,
    avatar: profileForm.avatar,
    totalCalls: 0,
    totalHours: 0,
    memberSince: "",
  };

  return (
    <>
      {/* Active Call Interface (fullscreen overlay) */}
      <ActiveCallInterface
        isActive={!!activeCall}
        callType={activeCall?.callType || "video"}
        sessionId={activeCall?.sessionId || ""}
        remoteName={activeCall?.remoteName || ""}
        remoteAvatar={activeCall?.remoteAvatar}
        localAudioTrack={agora.localAudioTrack}
        localVideoTrack={agora.localVideoTrack}
        remoteUsers={agora.remoteUsers}
        isAudioMuted={agora.isAudioMuted}
        isVideoMuted={agora.isVideoMuted}
        connectionState={agora.connectionState}
        ratePerMinute={activeCall?.ratePerMinute || 0}
        walletBalance={walletSummary?.balance || 0}
        isCaller={true}
        onToggleAudio={agora.toggleAudio}
        onToggleVideo={agora.toggleVideo}
        onSwitchCamera={agora.switchCamera}
        onEndCall={handleEndCall}
        onLowBalance={handleLowBalance}
        onBalanceExhausted={handleBalanceExhausted}
        onSwitchCallType={handleSwitchCallType}
        isSwitchingCallType={isSwitchingCallType}
      />

      {/* Calling Modal (ringing state) */}
      <CallingModal
        isOpen={isCalling}
        companionName={callingCompanion?.name || ""}
        companionAvatar={callingCompanion?.avatar}
        callType={callingType}
        onCancel={cancelCall}
      />

      {/* Incoming Call Modal */}
      <IncomingCallModal
        isOpen={!!incomingCall}
        callerName={incomingCall?.callerName || ""}
        callerAvatar={incomingCall?.callerAvatar}
        callType={incomingCall?.callType || "voice"}
        onAccept={handleAcceptIncoming}
        onDecline={handleDeclineIncoming}
      />

      {/* Post-call Review Dialog */}
      <Dialog
        open={!!pendingReview}
        onOpenChange={(open) => { if (!open) setPendingReview(null); }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-400 fill-current" />
              Rate Your Call
            </DialogTitle>
          </DialogHeader>
          {pendingReview && (
            <ReviewWidget
              targetId={pendingReview.targetId}
              targetName={pendingReview.targetName}
              callSessionId={pendingReview.sessionId}
              onComplete={() => setPendingReview(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Main Dashboard Layout */}
      <div className="min-h-screen bg-background">
        {/* Top Navigation */}
        <nav className="sticky top-0 z-40 bg-background/80 backdrop-blur-xl border-b border-border/50">
          <div className="max-w-5xl mx-auto px-4 md:px-8 h-14 md:h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-bold font-display tracking-tight text-foreground">
                TalkBuddys
              </h1>
            </div>

            <div className="flex items-center gap-1">
              {/* Wallet balance badge */}
              <button
                onClick={() => setActiveTab("wallet")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 text-xs font-semibold border border-emerald-200 dark:border-emerald-800"
              >
                <Wallet className="w-3.5 h-3.5" />{walletSummary?.balance || 0}
              </button>

              <button onClick={toggleDarkMode} className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors relative">
                <Bell className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  signOut();
                  navigate({ to: "/login" });
                }}
                className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-destructive transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </nav>

        {/* Tab Navigation — hidden on mobile (bottom nav used instead) */}
        <div className="max-w-5xl mx-auto px-4 md:px-8 pt-4 hidden md:block">
          <div className="flex gap-1 bg-muted p-0.5 rounded-lg w-fit">
            {(["browse", "profile", "wallet"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                aria-pressed={activeTab === tab}
                className={cn(
                  "px-4 py-1.5 rounded-md text-sm font-medium transition-all capitalize",
                  activeTab === tab
                    ? "bg-background shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div key={activeTab} className={cn("reveal-content max-w-5xl mx-auto px-4 md:px-8 py-6", isMobile && "pb-24")}>
          {activeTab === "browse" && (
            <BrowseTab
              companions={companions}
              isLoading={isLoadingCompanions}
              onVideoCall={(c) => initiateCall(c, "video")}
              onVoiceCall={(c) => initiateCall(c, "voice")}
            />
          )}
          {activeTab === "wallet" && (
            <WalletTab
              user={userData}
              onWalletUpdated={refreshWalletSummary}
            />
          )}
          {activeTab === "profile" && (
            <SimpleProfileEditor
              title="Your profile"
              description="Keep it simple and up to date."
              form={profileForm}
              onChange={setProfileForm}
              onSave={handleSaveProfile}
              isSaving={isSavingProfile}
              saveLabel="Save profile"
              showInterests={true}
            />
          )}
        </div>

        {/* Mobile Bottom Navigation */}
        {isMobile && (
          <nav className="fixed bottom-0 left-0 right-0 z-40 bg-background/90 backdrop-blur-xl border-t border-border/50">
            <div className="flex items-center justify-around h-14 max-w-md mx-auto">
              {([
                { key: "browse" as const, icon: Search, label: "Browse" },
                { key: "profile" as const, icon: User, label: "Profile" },
                { key: "wallet" as const, icon: Wallet, label: "Wallet" },
              ]).map(({ key, icon: Icon, label }) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  aria-pressed={activeTab === key}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-0.5 w-16 h-full transition-all",
                    activeTab === key
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className={cn("w-5 h-5 motion-safe:transition-transform", activeTab === key && "scale-110 motion-safe:-translate-y-0.5")} />
                  <span className="text-[10px] font-semibold">{label}</span>
                  {activeTab === key && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-primary" />
                  )}
                </button>
              ))}
            </div>
          </nav>
        )}
      </div>
    </>
  );
}

// ─── Browse Tab ─────────────────────────────────────────────────

interface BrowseTabProps {
  companions: Companion[];
  isLoading: boolean;
  onVideoCall: (c: Companion) => void;
  onVoiceCall: (c: Companion) => void;
}

function BrowseTab({
  companions,
  isLoading,
  onVideoCall,
  onVoiceCall,
}: BrowseTabProps) {
  const onlineCount = companions.filter(
    (c) => c.isOnline || c.presenceState === "online",
  ).length;

  const sorted = [...companions].sort((a, b) => {
    const order: Record<string, number> = { online: 0, busy: 1, offline: 2 };
    const aState = a.presenceState || (a.isOnline ? "online" : "offline");
    const bState = b.presenceState || (b.isOnline ? "online" : "offline");
    return (order[aState] ?? 2) - (order[bState] ?? 2);
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Live Now
          </h2>
          {onlineCount > 0 && (
            <span className="text-sm text-muted-foreground font-medium">
              {onlineCount} online
            </span>
          )}
        </div>
        <p className="text-sm text-muted-foreground font-medium hidden sm:block">
          {companions.length} companion{companions.length !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Companion Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-[320px] rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : companions.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <User className="w-7 h-7 text-muted-foreground" />
          </div>
          <h3 className="font-semibold text-foreground">No companions available</h3>
          <p className="text-muted-foreground text-sm mt-1">
            Check back later for available companions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {sorted.map((companion, i) => (
            <motion.div
              key={companion.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <CompanionCard
                companion={companion}
                onVideoCall={onVideoCall}
                onVoiceCall={onVoiceCall}
              />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Wallet Tab ─────────────────────────────────────────────────

interface UserData {
  name: string;
  email: string;
  balance: number;
  totalCredited: number;
  totalDebited: number;
  lastTransactionAt: string | null;
  bio: string;
  avatar: string;
  totalCalls: number;
  totalHours: number;
  memberSince: string;
}

function WalletTab({
  user,
  onWalletUpdated,
}: {
  user: UserData;
  onWalletUpdated: () => Promise<void>;
}) {
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleAddMoney = async () => {
    if (!amount || Number(amount) <= 0) return;
    setLoading(true);
    try {
      toast({
        title: "Processing Payment",
        description: `Creating order for ₹${amount}...`,
      });

      const order = await api.wallet.createOrder(Number(amount));
      const payment = await openRazorpayCheckout(order, {
        name: user.name,
        email: user.email,
      });
      const result = await api.wallet.verifyPayment(
        payment.razorpay_order_id,
        payment.razorpay_payment_id,
        payment.razorpay_signature,
      );

      toast({
        title: "Credits Added!",
        description: `+${result.credits} credits added. New balance: ${result.newBalance}`,
      });
      await onWalletUpdated();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Payment failed. Please try again.";
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
    setAmount("");
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-2xl font-bold text-foreground tracking-tight">Wallet</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage your credits and view transaction history.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Balance Card */}
        <div className="relative bg-card border border-border/50 rounded-xl p-5 md:p-6 overflow-hidden shadow-sm">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-primary" />
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              Available Balance
            </span>
          </div>
          <div className="text-3xl font-bold text-foreground">
            {user.balance.toLocaleString("en-IN")}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">credits</div>

          <div className="mt-6 grid grid-cols-2 gap-4 text-sm pt-4 border-t border-border/30">
            <div>
              <div className="text-xs text-muted-foreground">Total Added</div>
              <div className="text-emerald-600 dark:text-emerald-400 font-bold text-base">
                +{user.totalCredited.toLocaleString("en-IN")}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Total Spent</div>
              <div className="text-red-500 dark:text-red-400 font-bold text-base">
                -{user.totalDebited.toLocaleString("en-IN")}
              </div>
            </div>
          </div>
        </div>

        {/* Add Credits */}
        <div className="bg-card border border-border/50 rounded-xl p-5 md:p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-foreground mb-4">Add Credits</h3>

          <div className="grid grid-cols-3 gap-2 mb-4">
            {[100, 500, 1000].map((val) => (
              <button
                key={val}
                onClick={() => setAmount(val.toString())}
                aria-pressed={amount === val.toString()}
                disabled={loading}
                className={cn(
                  "py-2.5 rounded-lg border text-sm font-medium transition-all motion-safe:enabled:active:scale-95 motion-safe:aria-pressed:-translate-y-0.5 aria-pressed:shadow-sm",
                  amount === val.toString()
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-foreground hover:border-primary/50",
                )}
              >
                ₹{val}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div>
              <Label htmlFor="custom-amount" className="text-xs font-medium text-foreground">
                Custom Amount
              </Label>
              <div className="relative mt-1.5">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                  ₹
                </span>
                <Input
                  id="custom-amount"
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={loading}
                  className="pl-7"
                  placeholder="0"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                1 INR = 1 Credit · Min ₹50 · Max ₹50,000
              </p>
            </div>

            <Button
              onClick={handleAddMoney}
              disabled={loading || !amount || Number(amount) <= 0}
              className="w-full"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Plus className="w-4 h-4 mr-2" />
              )}
              {loading ? "Processing..." : "Add Credits"}
            </Button>

            <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="w-3 h-3" />
              Secure payment processing
            </div>
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-card border border-border/50 rounded-xl p-5 md:p-6 shadow-sm">
        <TransactionHistory pageSize={10} showFilters={true} collapsible={true} />
      </div>
    </div>
  );
}

// ─── Profile Tab ────────────────────────────────────────────────

