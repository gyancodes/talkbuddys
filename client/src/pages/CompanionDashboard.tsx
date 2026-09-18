import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession, signOut } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { UserProfile, PayoutRecord, ReportRecord } from "@/lib/api";
import { useAgora } from "@/hooks/useAgora";
import { NOINDEX_ROBOTS, useSeo } from "@/lib/seo";
import {
  useAgoraSignaling,
  type CallInvitation,
} from "@/hooks/useAgoraSignaling";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { IncomingCallModal, ActiveCallInterface } from "@/components/call";
import {
  Loader2,
  Clock,
  LogOut,
  Video,
  Phone,
  Sun,
  Moon,
  User,
  Headphones,
  Bell,
  ToggleLeft,
  ToggleRight,
  Flag,
  MoreVertical,
  CheckCircle2,
  PhoneOff,
  TimerOff,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  SimpleProfileEditor,
  type SimpleProfileForm,
} from "@/components/profile/SimpleProfileEditor";
import { AudioRecorder } from "@/components/ui/AudioRecorder";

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

interface CompanionProfile {
  name: string;
  email: string;
  bio: string;
  avatar: string;
  gender: string;
  phone: string;
  city: string;
  country: string;
  age: string;
  interests: string[];
  languages: string[];
  tags: string[];
  earningsTotal: number;
  earningsPending: number;
  verified: boolean;
  verificationStatus: string;
  hasVoiceSample: boolean;
}

interface SessionHistory {
  id: string;
  otherUserId: string;
  otherUserName: string;
  otherUserAvatar?: string;
  callType: "voice" | "video";
  duration: number; // seconds
  durationFormatted: string;
  cost: number;
  state: string;
  role: "caller" | "callee";
  time: string;
  startTime: string;
}

const createCompanionProfileForm = (
  profile?: Partial<UserProfile>,
  session?: {
    id?: string;
    name?: string | null;
    email?: string | null;
  },
): CompanionProfile => ({
  name: profile?.name ?? session?.name ?? "",
  email: profile?.email ?? session?.email ?? "",
  bio: profile?.bio ?? "",
  avatar: profile?.avatar ?? "",
  gender: profile?.gender ?? "",
  phone: profile?.phone ?? "",
  city: profile?.city ?? "",
  country: profile?.country ?? "",
  age: profile?.dob
    ? String(
        Math.max(
          18,
          new Date().getFullYear() - new Date(profile.dob).getFullYear(),
        ),
      )
    : "",
  interests: profile?.interests ?? [],
  languages: profile?.languages ?? [],
  tags: profile?.tags ?? [],
  earningsTotal: profile?.earningsTotal ?? 0,
  earningsPending: profile?.earningsPending ?? 0,
  verified: profile?.verified ?? profile?.verificationStatus === "approved",
  verificationStatus:
    profile?.verified || profile?.verificationStatus === "approved"
      ? "approved"
      : profile?.verificationStatus ?? "pending",
  hasVoiceSample: profile?.hasVoiceSample ?? false,
});

// ─── Main Component ─────────────────────────────────────────────

export default function CompanionDashboard() {
  useSeo({
    title: "Companion Dashboard — TalkBuddys",
    description:
      "Go online, take voice and video calls, manage your companion profile and track your TalkBuddys earnings.",
    path: "/companion",
    robots: NOINDEX_ROBOTS,
  });

  const [activeTab, setActiveTab] = useState<"dashboard" | "profile">(
    "dashboard",
  );
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isDarkMode, setIsDarkMode] = useState(false);
  const isMobile = useIsMobile();

  // Auth
  const { data: session, isPending: isSessionLoading } = useSession();

  // Online status
  const [isOnline, setIsOnline] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  // Profile
  const [profile, setProfile] = useState<CompanionProfile>(
    createCompanionProfileForm(),
  );
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [hasLoadedProfile, setHasLoadedProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Call state
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCallInfo | null>(null);

  // Stats
  const [totalCalls, setTotalCalls] = useState(0);
  const [sessionHistory, setSessionHistory] = useState<SessionHistory[]>([]);

  // Agora
  const agora = useAgora();

  // Agora Signaling for real-time communication
  const appId = import.meta.env.VITE_AGORA_APP_ID || "";

  const signaling = useAgoraSignaling({
    appId,
    userId: session?.user?.id || "",
    sessionToken: session?.session?.token,
    displayName: session?.user?.name || session?.user?.email || "Companion",
    avatar: profile.avatar || undefined,
    onCallInvitation: (invitation: CallInvitation) => {
      setIncomingCall({
        sessionId: invitation.channelName,
        callerId: invitation.callerId,
        callerName: invitation.callerName,
        callerAvatar: invitation.callerAvatar,
        callType: invitation.callType,
      });
    },
    onCallCanceled: async (sessionId: string) => {
      setIncomingCall((current) =>
        current?.sessionId === sessionId ? null : current,
      );

      if (activeCall && activeCall.sessionId === sessionId) {
        await agora.leaveChannel();
        setActiveCall(null);
        toast({
          title: "Call Ended",
          description: "The other user ended the call.",
        });
      }
    },
    onBillingEnd: async (sessionId: string) => {
      // Backend ended the call due to insufficient balance
      setActiveCall((current) => {
        if (!current || current.sessionId !== sessionId) return current;
        return null;
      });

      await agora.leaveChannel();

      toast({
        title: "Call Ended",
        description: "The user's balance has been exhausted.",
        variant: "destructive",
      });
    },
    onCallTypeChanged: async ({
      sessionId,
      callType,
    }) => {
      if (!activeCall || activeCall.sessionId !== sessionId) return;
      setActiveCall((current) =>
        current && current.sessionId === sessionId
          ? { ...current, callType }
          : current,
      );
      if (callType === "video") {
        await agora.startVideo();
      } else {
        await agora.stopVideo();
      }
    },
  });

  // ─── Agora RTC network-drop grace timer (10s) ────────────────
  const NETWORK_DROP_GRACE_MS = 10_000;
  useEffect(() => {
    if (agora.connectionState === "CONNECTED") return;

    if (agora.connectionState === "RECONNECTING" || agora.connectionState === "DISCONNECTED") {
      const timer = setTimeout(() => {
        if (!activeCall) return;
        api.sessions.end(activeCall.sessionId).catch(() => {});
        if (activeCall.remoteUserId) {
          signaling.sendCallEnded(activeCall.remoteUserId, activeCall.sessionId).catch(() => {});
        }
        agora.leaveChannel();
        setActiveCall(null);
        toast({
          title: "Call Ended",
          description: "Network connection lost. The call has been ended.",
          variant: "destructive",
        });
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

    setProfile((current) =>
      current.email || current.name
        ? current
        : createCompanionProfileForm(undefined, {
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

  // ─── Calls Helper ───────────────────────────────────────────
  const formatDuration = (seconds?: number) => {
    if (!seconds) return "0m";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  // ─── Fetch Data ─────────────────────────────────────────────
  useEffect(() => {
    const fetchData = async () => {
      if (!session?.user) {
        setIsProfileLoading(false);
        return;
      }

      setIsProfileLoading(true);
      try {
        // Fetch profile
        const profileRes = await api.user.getProfile();
        if (profileRes) {
          setProfile(
            createCompanionProfileForm(profileRes, {
              id: session.user.id,
              name: session.user.name,
              email: session.user.email,
            }),
          );
          setIsOnline(profileRes.isOnline || false);
        }

        // Fetch real session history from API
        try {
          const historyRes = await api.sessions.getHistory(20, 0);
          if (historyRes && historyRes.sessions) {
            const history: SessionHistory[] = historyRes.sessions.map(
              (s: any) => ({
                id: s.id,
                otherUserId: s.role === "caller" ? s.calleeId : s.callerId,
                otherUserName: s.otherUserName,
                otherUserAvatar: s.otherUserAvatar,
                callType: s.callType,
                duration: s.duration,
                durationFormatted: formatDuration(s.duration),
                cost: s.cost,
                state: s.state,
                role: s.role,
                time: new Date(s.startTime).toLocaleString(),
                startTime: s.startTime,
              }),
            );
            setSessionHistory(history);
            setTotalCalls(historyRes.total);
          }
        } catch (historyError) {
          // Error fetching history
        }
      } catch {
        toast({
          title: "Couldn't load your dashboard",
          description:
            "There was a problem fetching your profile. Please try again.",
          variant: "destructive",
        });
      } finally {
        setIsProfileLoading(false);
        setHasLoadedProfile(true);
      }
    };

    fetchData();
  }, [session]);

  const handleSaveProfile = useCallback(async () => {
    if (!session?.user) return;

    if (!profile.name.trim()) {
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
        name: profile.name,
        avatar: profile.avatar,
        bio: profile.bio,
        gender: profile.gender,
        phone: profile.phone,
        city: profile.city,
        country: profile.country,
        interests: profile.interests,
        languages: profile.languages,
        tags: profile.tags,
        dob: profile.age
          ? new Date(
              new Date().getFullYear() - Number(profile.age),
              0,
              1,
            ).toISOString()
          : undefined,
      });

      if (response) {
        setProfile(
          createCompanionProfileForm(response, {
            id: session.user.id,
            name: profile.name,
            email: session.user.email,
          }),
        );
      }

      toast({
        title: "Profile saved",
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
  }, [profile, session?.user, toast]);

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

  // ─── Toggle online status ─────────────────────────────────
  const toggleOnlineStatus = useCallback(async () => {
    if (isTogglingStatus) return;
    setIsTogglingStatus(true);

    try {
      const newStatus = !isOnline;
      await api.user.updateStatus(newStatus);

      // Update presence via Agora Signaling
      if (newStatus) {
        await signaling.setUserOnline();
      } else {
        await signaling.setUserOffline();
      }

      setIsOnline(newStatus);
      toast({
        title: newStatus ? "You're Online!" : "You're Offline",
        description: newStatus
          ? "You are now visible to users and can receive calls."
          : "You are now offline. Users cannot call you.",
      });
    } catch (err) {
      // Error toggling status
      toast({
        title: "Error",
        description: "Failed to update your status. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsTogglingStatus(false);
    }
  }, [isOnline, isTogglingStatus, toast, signaling]);

  // Synchronize manual online toggle with Agora RTM
  useEffect(() => {
    if (signaling.isConnected && isOnline) {
      signaling.setUserOnline();
    } else if (signaling.isConnected && !isOnline) {
      signaling.setUserOffline();
    }
  }, [signaling.isConnected, isOnline]);

  // ─── Call handlers ──────────────────────────────────────────

  const handleAcceptCall = useCallback(async () => {
    if (!incomingCall) return;
    try {
      const result = await api.sessions.accept(incomingCall.sessionId);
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
        ratePerMinute: 0,
      });

      setIncomingCall(null);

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

  const handleDeclineCall = useCallback(async () => {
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
        // Notify the other party via RTM so their call UI closes instantly
        if (activeCall.remoteUserId) {
          await signaling.sendCallEnded(activeCall.remoteUserId, activeCall.sessionId);
        }
      } catch {
        // ignore
      }
    }
    await agora.leaveChannel();
    setActiveCall(null);
  }, [activeCall, agora, signaling]);

  // ─── Loading state ──────────────────────────────────────────

  if (isSessionLoading || (session?.user && !hasLoadedProfile)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session?.user) return null;

  return (
    <>
      {/* Active Call Interface */}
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
        ratePerMinute={0}
        walletBalance={0}
        isCaller={false}
        onToggleAudio={agora.toggleAudio}
        onToggleVideo={agora.toggleVideo}
        onSwitchCamera={agora.switchCamera}
        onEndCall={handleEndCall}
      />

      {/* Incoming Call Modal */}
      <IncomingCallModal
        isOpen={!!incomingCall}
        callerName={incomingCall?.callerName || ""}
        callerAvatar={incomingCall?.callerAvatar}
        callType={incomingCall?.callType || "voice"}
        onAccept={handleAcceptCall}
        onDecline={handleDeclineCall}
      />

      {/* Main Layout */}
      <div className="min-h-screen bg-background">
        {/* Top Navigation */}
        <nav className="sticky top-0 z-40 bg-background/80 backdrop-blur-xl border-b border-border/50">
          <div className="max-w-5xl mx-auto px-4 md:px-8 h-14 md:h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-lg font-bold font-display tracking-tight text-foreground">
                TalkBuddys
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                Companion
              </span>
            </div>

            <div className="flex items-center gap-1 md:gap-2">
              {/* Tab Switcher */}
              <div className="hidden md:flex bg-muted p-0.5 rounded-lg">
                <button
                  onClick={() => setActiveTab("dashboard")}
                  className={cn(
                    "px-4 py-1.5 rounded-md text-sm font-medium transition-all",
                    activeTab === "dashboard"
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Dashboard
                </button>
                <button
                  onClick={() => setActiveTab("profile")}
                  className={cn(
                    "px-4 py-1.5 rounded-md text-sm font-medium transition-all",
                    activeTab === "profile"
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Profile
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={toggleDarkMode}
                  className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                >
                  {isDarkMode ? (
                    <Sun className="w-4 h-4" />
                  ) : (
                    <Moon className="w-4 h-4" />
                  )}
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
        </div>
      </nav>

        {/* Content */}
        <div className={cn("max-w-5xl mx-auto px-4 md:px-8 py-6 md:py-10", isMobile && "pb-24")}>
          {!profile.verified && profile.verificationStatus === "pending" ? (
            <PendingVerificationCard
              hasVoiceSample={profile.hasVoiceSample}
              onRefresh={async () => {
                try {
                  const profileRes = await api.user.getProfile();
                  if (profileRes) {
                    setProfile(
                      createCompanionProfileForm(profileRes, {
                        id: session.user.id,
                        name: session.user.name,
                        email: session.user.email,
                      }),
                    );
                    if (
                      profileRes.verified ||
                      profileRes.verificationStatus !== "pending"
                    ) {
                      toast({
                        title: "You're approved!",
                        description:
                          "Your account is verified. Welcome to your dashboard.",
                      });
                    }
                  }
                } catch {
                  // ignore
                }
              }}
            />
          ) : (
            <>
              {activeTab === "dashboard" && (
                <DashboardTab
                  isOnline={isOnline}
                  onToggleStatus={toggleOnlineStatus}
                  isTogglingStatus={isTogglingStatus}
                  userName={profile.name || session.user.name || "Companion"}
                  totalCalls={totalCalls}
                  sessionHistory={sessionHistory}
                  earningsTotal={profile.earningsTotal}
                  earningsPending={profile.earningsPending}
                  onWithdrawSuccess={(amount) => {
                    setProfile(prev => ({
                      ...prev,
                      earningsPending: Math.max(0, prev.earningsPending - amount)
                    }));
                  }}
                />
              )}
              {activeTab === "profile" && (
                <SimpleProfileEditor
                  title="Companion profile"
                  description="Keep your profile clean and clear for users."
                  form={profile as SimpleProfileForm}
                  onChange={(nextForm) =>
                    setProfile((current) => ({
                      ...current,
                      ...nextForm,
                    }))
                  }
                  onSave={handleSaveProfile}
                  isSaving={isSavingProfile}
                  saveLabel="Save profile"
                  showAge={true}
                  showLanguages={true}
                  showTags={true}
                  showInterests={true}
                />
              )}
            </>
          )}
        </div>

        {/* Mobile Bottom Navigation */}
        {isMobile && (
          <nav className="fixed bottom-0 left-0 right-0 z-40 bg-background/90 backdrop-blur-xl border-t border-border/50">
            <div className="flex items-center justify-around h-14 max-w-md mx-auto">
              {([
                { key: "dashboard" as const, icon: Headphones, label: "Dashboard" },
                { key: "profile" as const, icon: User, label: "Profile" },
              ]).map(({ key, icon: Icon, label }) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-0.5 w-20 h-full transition-all",
                    activeTab === key
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className={cn("w-5 h-5", activeTab === key && "scale-110")} />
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

// ─── Dashboard Tab ──────────────────────────────────────────────

function DashboardTab({
  isOnline,
  onToggleStatus,
  isTogglingStatus,
  userName,
  totalCalls,
  sessionHistory,
  earningsTotal,
  earningsPending,
  onWithdrawSuccess,
}: {
  isOnline: boolean;
  onToggleStatus: () => void;
  isTogglingStatus: boolean;
  userName: string;
  totalCalls: number;
  sessionHistory: SessionHistory[];
  earningsTotal: number;
  earningsPending: number;
  onWithdrawSuccess: (amount: number) => void;
}) {
  const [withdrawals, setWithdrawals] = useState<PayoutRecord[]>([]);
  const [showCallHistory, setShowCallHistory] = useState(false);
  const [showWithdrawHistory, setShowWithdrawHistory] = useState(false);
  const [isLoadingWithdrawals, setIsLoadingWithdrawals] = useState(false);

  useEffect(() => {
    const fetchWithdrawals = async () => {
      setIsLoadingWithdrawals(true);
      try {
        const result = await api.withdrawals.getHistory({ limit: 20 });
        setWithdrawals(result.withdrawals);
      } catch {
        // ignore
      } finally {
        setIsLoadingWithdrawals(false);
      }
    };
    fetchWithdrawals();
  }, []);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header & Status */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            Hello, {userName.split(" ")[0]}
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Manage your availability and view your activity.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className={cn(
            "text-xs font-medium",
            isOnline ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
          )}>
            {isOnline ? "Online" : "Offline"}
          </span>
          <button
            onClick={onToggleStatus}
            disabled={isTogglingStatus}
            className={cn(
              "relative inline-flex h-7 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
              isOnline ? "bg-emerald-500" : "bg-muted-foreground/20",
            )}
          >
            <span
              className={cn(
                "pointer-events-none block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform",
                isOnline ? "translate-x-5" : "translate-x-0.5",
              )}
            />
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-card border border-border/50 rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <Phone className="w-4 h-4 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Total Calls</p>
              <p className="text-xl font-bold text-foreground">{totalCalls}</p>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border/50 rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
              <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">Pending Earnings</p>
              <p className="text-xl font-bold text-foreground">{earningsPending} <span className="text-sm font-normal text-muted-foreground">coins</span></p>
            </div>
          </div>
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/30">
            <p className="text-xs text-muted-foreground">Total earned: <span className="font-semibold text-foreground">{earningsTotal}</span></p>
            <WithdrawDialog earningsPending={earningsPending} onSuccess={onWithdrawSuccess} />
          </div>
        </div>

        <div className="bg-card border border-border/50 rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Avg Duration</p>
              <p className="text-xl font-bold text-foreground">
                {sessionHistory.length > 0
                  ? Math.round(
                      sessionHistory.reduce(
                        (sum, s) => sum + (s.duration || 0),
                        0,
                      ) /
                        sessionHistory.length /
                        60,
                    )
                  : 0}
                <span className="text-sm font-normal text-muted-foreground ml-1">min</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Call History */}
      <div className="bg-card border border-border/50 rounded-xl shadow-sm">
        <button
          onClick={() => setShowCallHistory(!showCallHistory)}
          className="flex items-center justify-between w-full px-5 py-4"
        >
          <h3 className="text-sm font-semibold text-foreground">Recent Calls</h3>
          <ChevronDown
            className={cn(
              "w-4 h-4 text-muted-foreground transition-transform duration-300",
              showCallHistory && "rotate-180",
            )}
          />
        </button>

        <div
          className={cn(
            "grid transition-all duration-300 ease-in-out",
            showCallHistory ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div className="overflow-hidden">
            <div className={cn("border-t border-border/50", sessionHistory.length > 0 && "divide-y divide-border/30")}>
              {sessionHistory.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="bg-muted p-3 rounded-full mb-3">
                    <Phone className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <h4 className="font-semibold text-foreground text-sm">No calls yet</h4>
                  <p className="text-muted-foreground text-xs mt-1 max-w-xs">
                    Once you go online, incoming calls will appear here.
                  </p>
                </div>
              ) : (
                sessionHistory.map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center justify-between px-5 py-3.5 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {session.otherUserAvatar ? (
                        <img
                          src={session.otherUserAvatar}
                          alt={session.otherUserName}
                          className="w-8 h-8 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0",
                          session.callType === "video"
                            ? "bg-primary"
                            : "bg-blue-500",
                        )}>
                          {session.otherUserName.charAt(0).toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-sm text-foreground truncate">
                            {session.otherUserName}
                          </span>
                          {session.role === "callee" ? (
                            <ArrowDownLeft className="w-3 h-3 text-emerald-500 shrink-0" />
                          ) : (
                            <ArrowUpRight className="w-3 h-3 text-blue-500 shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                          <span>{session.time}</span>
                          <span>·</span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {session.durationFormatted}
                          </span>
                          <span>·</span>
                          <span className={cn(
                            "capitalize",
                            session.callType === "video" ? "text-primary" : "text-blue-500"
                          )}>
                            {session.callType}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-3">
                      {session.state === "ended" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" />
                          Completed
                        </span>
                      )}
                      {session.state === "declined" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                          <PhoneOff className="w-3 h-3" />
                          Declined
                        </span>
                      )}
                      {session.state === "timeout" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                          <TimerOff className="w-3 h-3" />
                          Timeout
                        </span>
                      )}
                      <ReportUserDialog
                        sessionId={session.id}
                        userName={session.otherUserName}
                        reportedUserId={session.otherUserId}
                      />
                    </div>
                  </div>
                ))
              )}

              {totalCalls > 5 && (
                <div className="px-5 py-3 border-t border-border/30 text-center">
                  <button className="text-xs font-medium text-primary hover:underline">
                    View all history
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Withdrawal History */}
      <div className="bg-card border border-border/50 rounded-xl shadow-sm">
        <button
          onClick={() => setShowWithdrawHistory(!showWithdrawHistory)}
          className="flex items-center justify-between w-full px-5 py-4"
        >
          <h3 className="text-sm font-semibold text-foreground">Withdrawal History</h3>
          <ChevronDown
            className={cn(
              "w-4 h-4 text-muted-foreground transition-transform duration-300",
              showWithdrawHistory && "rotate-180",
            )}
          />
        </button>

        <div
          className={cn(
            "grid transition-all duration-300 ease-in-out",
            showWithdrawHistory ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div className="overflow-hidden">
            <div className="border-t border-border/50">
              {isLoadingWithdrawals ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : withdrawals.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="bg-muted p-3 rounded-full mb-3">
                    <Banknote className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <h4 className="font-semibold text-foreground text-sm">No withdrawals yet</h4>
                  <p className="text-muted-foreground text-xs mt-1">
                    Your payout requests will appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/30">
                  {withdrawals.map((w) => (
                    <div key={w.id} className="flex items-center justify-between px-5 py-3.5 hover:bg-muted/50 transition-colors">
                      <div>
                        <p className="font-semibold text-sm text-foreground">{w.amount} coins</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {new Date(w.createdAt).toLocaleDateString()} · {w.paymentMethod || "N/A"}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className={cn(
                          "inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium",
                          w.status === "processed"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                            : w.status === "rejected"
                              ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                              : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
                        )}>
                          {w.status === "processed" ? "Completed" : w.status}
                        </span>
                        {w.status === "processed" && w.referenceId && (
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">
                            UTR: {w.referenceId}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Report Dialog ──────────────────────────────────────────────

function ReportUserDialog({
  sessionId,
  userName,
  reportedUserId,
}: {
  sessionId: string;
  userName: string;
  reportedUserId: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();

  const handleReport = async () => {
    setSubmitting(true);
    try {
      await api.reports.create(reportedUserId, reason, description, sessionId);
      setOpen(false);
      setDescription("");
      setReason("");
      toast({
        title: "Report Submitted",
        description:
          "Thank you for keeping our community safe. We will review this.",
      });
    } catch (error: any) {
      toast({
        title: "Failed to Submit",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-8 w-8 p-0"
        >
          <Flag className="w-4 h-4" />
          <span className="sr-only">Report</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Report User</DialogTitle>
          <DialogDescription>
            Report {userName} for inappropriate behavior. All reports are
            confidential.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <Label>Reason</Label>
            <Select onValueChange={setReason} value={reason}>
              <SelectTrigger>
                <SelectValue placeholder="Select a reason" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="harassment">Harassment</SelectItem>
                <SelectItem value="inappropriate_content">
                  Inappropriate Content
                </SelectItem>
                <SelectItem value="spam">Spam or Scam</SelectItem>
                <SelectItem value="underage">Underage User</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              placeholder="Please provide more details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[100px]"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleReport}
            variant="destructive"
            disabled={!reason}
          >
            Submit Report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Withdraw Dialog ────────────────────────────────────────────

function WithdrawDialog({ onChange = () => {}, earningsPending = 0, onSuccess }: { onChange?: () => void, earningsPending: number, onSuccess: (amount: number) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");

  // Bank transfer fields
  const [accountHolderName, setAccountHolderName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");

  // UPI fields
  const [upiId, setUpiId] = useState("");

  const resetForm = () => {
    setAmount("");
    setAccountHolderName("");
    setBankName("");
    setAccountNumber("");
    setIfscCode("");
    setUpiId("");
  };

  const buildPaymentDetails = (): Record<string, string> => {
    if (paymentMethod === "upi") {
      return { upiId: upiId.trim() };
    }
    return {
      accountHolderName: accountHolderName.trim(),
      bankName: bankName.trim(),
      accountNumber: accountNumber.trim(),
      ifscCode: ifscCode.trim(),
    };
  };

  const validatePaymentDetails = (): string | null => {
    if (paymentMethod === "upi") {
      if (!upiId.trim()) return "Please enter your UPI ID";
      if (!upiId.includes("@")) return "Please enter a valid UPI ID (e.g. name@bank)";
      return null;
    }
    if (!accountHolderName.trim()) return "Please enter the account holder name";
    if (!bankName.trim()) return "Please enter the bank name";
    if (!accountNumber.trim()) return "Please enter the account number";
    if (accountNumber.trim().length < 9) return "Account number seems too short";
    if (!ifscCode.trim()) return "Please enter the IFSC code";
    if (ifscCode.trim().length < 11) return "IFSC code should be 11 characters";
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const withdrawAmount = Number(amount);
    if (!withdrawAmount || withdrawAmount <= 0) {
      toast({ title: "Error", description: "Please enter a valid amount.", variant: "destructive" });
      return;
    }

    if (withdrawAmount > earningsPending) {
      toast({ title: "Error", description: "You cannot withdraw more than your pending earnings.", variant: "destructive" });
      return;
    }

    const detailsError = validatePaymentDetails();
    if (detailsError) {
      toast({ title: "Error", description: detailsError, variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      const paymentDetails = buildPaymentDetails();
      await api.wallet.withdraw(withdrawAmount, paymentMethod, paymentDetails);
      toast({
        title: "Withdrawal Requested",
        description: `Your request to withdraw ${withdrawAmount} coins has been submitted.`,
      });
      onSuccess(withdrawAmount);
      setIsOpen(false);
      resetForm();
      onChange();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to submit withdrawal request.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) resetForm(); }}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white h-7 text-xs px-3" disabled={earningsPending <= 0}>
          Withdraw
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Withdraw Earnings</DialogTitle>
          <DialogDescription>
            Request a payout of your pending earnings. Minimum withdrawal is 100 coins.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="space-y-1">
            <Label className="text-xs">Available to Withdraw</Label>
            <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{earningsPending} coins</div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">Amount (Coins)</Label>
            <Input
              id="amount"
              type="number"
              placeholder="e.g. 500"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              min="100"
              max={earningsPending}
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="paymentMethod">Payment Method</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod} disabled={isSubmitting}>
              <SelectTrigger>
                <SelectValue placeholder="Select method" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                <SelectItem value="upi">UPI</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {paymentMethod === "bank_transfer" ? (
            <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/30">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Bank Account Details</p>
              <div className="space-y-2">
                <Label htmlFor="accHolderName">Account Holder Name</Label>
                <Input id="accHolderName" placeholder="e.g. John Doe" value={accountHolderName} onChange={(e) => setAccountHolderName(e.target.value)} disabled={isSubmitting} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="bankName">Bank Name</Label>
                <Input id="bankName" placeholder="e.g. State Bank of India" value={bankName} onChange={(e) => setBankName(e.target.value)} disabled={isSubmitting} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="accNumber">Account Number</Label>
                <Input id="accNumber" type="text" inputMode="numeric" placeholder="e.g. 12345678901" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))} disabled={isSubmitting} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ifsc">IFSC Code</Label>
                <Input id="ifsc" placeholder="e.g. SBIN0001234" value={ifscCode} onChange={(e) => setIfscCode(e.target.value.toUpperCase())} disabled={isSubmitting} maxLength={11} />
              </div>
            </div>
          ) : (
            <div className="space-y-2 p-3 rounded-lg border border-border/50 bg-muted/30">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">UPI Details</p>
              <Label htmlFor="upiId">UPI ID</Label>
              <Input id="upiId" placeholder="e.g. name@bank" value={upiId} onChange={(e) => setUpiId(e.target.value)} disabled={isSubmitting} />
              <p className="text-xs text-muted-foreground">Enter your UPI ID (e.g. username@bankname)</p>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-700 text-white border-0">
              {isSubmitting ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...</>
              ) : (
                "Request Payout"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Pending Verification Card ──────────────────────────────────

function PendingVerificationCard({
  hasVoiceSample,
  onRefresh,
}: {
  hasVoiceSample: boolean;
  onRefresh: () => Promise<void>;
}) {
  const [checking, setChecking] = useState(false);
  const [voiceSample, setVoiceSample] = useState<Blob | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();

  const handleCheck = async () => {
    setChecking(true);
    try {
      await onRefresh();
    } finally {
      setChecking(false);
    }
  };

  const handleUpload = async () => {
    if (!voiceSample) {
      toast({
        title: "Voice sample required",
        description:
          "Please record a short introduction before submitting for review.",
        variant: "destructive",
      });
      return;
    }
    setIsUploading(true);
    try {
      await api.companions.apply(voiceSample);
      toast({
        title: "Application submitted!",
        description:
          "Your voice introduction has been sent to our admin team. " +
          "You'll receive an email as soon as your profile is approved.",
      });
      setVoiceSample(null);
      await onRefresh();
    } catch (err: any) {
      toast({
        title: "Upload failed",
        description: err.message || "Please try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center py-10 md:py-14 text-center max-w-2xl mx-auto">
      <div className="relative mb-6">
        <div className="absolute inset-0 bg-amber-400/20 blur-2xl rounded-full" />
        <div className="relative w-20 h-20 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center">
          <Clock className="w-10 h-10 text-amber-600 dark:text-amber-500" />
        </div>
      </div>
      <h2 className="text-2xl md:text-3xl font-bold font-display mb-2">
        Introduce Yourself to Get Verified
      </h2>
      <p className="text-muted-foreground max-w-lg mb-8">
        Record a short 10–20 second voice intro telling us a bit about yourself,
        your personality, and what callers can expect when they connect with you.
        Our admin team will review it — once approved, your companion profile is
        fully live and you can start receiving calls.
      </p>

      <div className="w-full max-w-xl mb-8">
        <div className="border-2 border-border rounded-xl p-5 md:p-6 bg-background shadow-[6px_6px_0px_0px_hsl(var(--border))]">
          <div className="flex items-start gap-3 mb-4 text-left">
            <div className="w-9 h-9 shrink-0 bg-primary/10 rounded-lg flex items-center justify-center text-primary font-black">
              1
            </div>
            <div className="text-left">
              <div className="font-bold mb-0.5">Record your intro</div>
              <div className="text-sm text-muted-foreground">
                A warm, friendly sample — keep it natural and under 30 seconds.
              </div>
            </div>
          </div>
          <AudioRecorder onRecordingComplete={(blob) => setVoiceSample(blob)} />
          <Button
            onClick={handleUpload}
            disabled={isUploading || !voiceSample}
            className="w-full mt-5 h-12 text-base"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Uploading…
              </>
            ) : (
              "Submit for Admin Review"
            )}
          </Button>
        </div>
      </div>

      {hasVoiceSample && (
        <div className="w-full max-w-xl mb-6 p-4 rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-900/20 dark:border-emerald-800 text-left">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-sm text-emerald-800 dark:text-emerald-200">
              <div className="font-bold mb-0.5">Application received</div>
              <div>
                Your voice sample is now in our review queue. Reviews typically
                complete within 24–48 hours. Hit <b>Check Status</b> below to
                refresh. If you'd like to submit a better recording, record
                above and upload again.
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <Button
          variant="outline"
          onClick={handleCheck}
          disabled={checking}
          className="min-w-[180px]"
        >
          {checking ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Checking…
            </>
          ) : (
            "Check Status"
          )}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            signOut();
            window.location.href = "/login";
          }}
        >
          <LogOut className="w-4 h-4 mr-2" />
          Sign out
        </Button>
      </div>
    </div>
  );
}

// ─── Profile Tab ────────────────────────────────────────────────

