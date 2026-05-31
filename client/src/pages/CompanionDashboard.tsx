import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession, signOut } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { UserProfile, PayoutRecord, ReportRecord } from "@/lib/api";
import { useAgora } from "@/hooks/useAgora";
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
  ChevronUp,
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
  avatar:
    profile?.avatar ??
    (session?.id ? `https://i.pravatar.cc/150?u=${session.id}` : ""),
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
});

// ─── Main Component ─────────────────────────────────────────────

export default function CompanionDashboard() {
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
      if (!session?.user) return;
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
      } catch (error) {
        // Error fetching dashboard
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

  if (isSessionLoading) {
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
      <div className="min-h-screen bg-gray-50/50 dark:bg-[#0a0a0a]">
        {/* Top Navigation */}
        <nav className="sticky top-0 z-40 bg-white/80 dark:bg-[#0a0a0a]/80 backdrop-blur-xl border-b border-gray-100 dark:border-white/5">
          <div className="max-w-7xl mx-auto px-4 md:px-8 h-12 md:h-20 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
                TalkBuddys
              </span>
              <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                Studio
              </span>
            </div>

            <div className="flex items-center gap-2 md:gap-4">
              {/* Tab Switcher — hidden on mobile (bottom nav used instead) */}
              <div className="hidden md:flex bg-gray-100 dark:bg-white/5 p-1 rounded-full">
                <button
                  onClick={() => setActiveTab("dashboard")}
                  className={cn(
                    "px-3 md:px-4 py-1.5 rounded-full text-sm font-medium transition-all",
                    activeTab === "dashboard"
                      ? "bg-white dark:bg-white/10 shadow-sm text-black dark:text-white"
                      : "text-gray-500 hover:text-black dark:hover:text-white",
                  )}
                >
                  Dashboard
                </button>
                <button
                  onClick={() => setActiveTab("profile")}
                  className={cn(
                    "px-3 md:px-4 py-1.5 rounded-full text-sm font-medium transition-all",
                    activeTab === "profile"
                      ? "bg-white dark:bg-white/10 shadow-sm text-black dark:text-white"
                      : "text-gray-500 hover:text-black dark:hover:text-white",
                  )}
                >
                  Profile
                </button>
              </div>

              <div className="h-6 w-px bg-gray-200 dark:bg-white/10 hidden md:block"></div>

              <div className="flex items-center gap-2">
                <button
                  onClick={toggleDarkMode}
                  className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500"
                >
                  {isDarkMode ? (
                    <Sun className="w-5 h-5" />
                  ) : (
                    <Moon className="w-5 h-5" />
                  )}
                </button>
                <button
                  onClick={() => {
                    signOut();
                    navigate({ to: "/login" });
                  }}
                  className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 hover:text-red-500"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </nav>

        {/* Content */}
        <div className={cn("max-w-5xl mx-auto px-4 md:px-8 py-8 md:py-12", isMobile && "pb-24")}>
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
              accent="indigo"
              showAge={true}
              showLanguages={true}
              showTags={true}
              showInterests={true}
            />
          )}
        </div>

        {/* Mobile Bottom Navigation */}
        {isMobile && (
          <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-[#0a0a0a]/90 backdrop-blur-xl border-t border-gray-200 dark:border-white/10">
            <div className="flex items-center justify-around h-16 max-w-md mx-auto">
              {([
                { key: "dashboard" as const, icon: Headphones, label: "Dashboard" },
                { key: "profile" as const, icon: User, label: "Profile" },
              ]).map(({ key, icon: Icon, label }) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-1 w-20 h-full transition-all",
                    activeTab === key
                      ? "text-purple-600 dark:text-purple-400"
                      : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300",
                  )}
                >
                  <Icon className={cn("w-5 h-5 transition-transform", activeTab === key && "scale-110")} />
                  <span className="text-[10px] font-semibold uppercase tracking-wider">{label}</span>
                  {activeTab === key && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-purple-600 dark:bg-purple-400" />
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
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header & Status */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Hello, {userName.split(" ")[0]}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Manage your availability and view your recent interactions.
          </p>
        </div>

        <div className="flex items-center gap-4">
          {/* Status Card */}
          <div
            className={cn(
              "flex items-center gap-4 p-1.5 pl-4 pr-2 rounded-full border shadow-sm transition-all",
              isOnline
                ? "bg-emerald-50/50 border-emerald-100 dark:bg-emerald-900/10 dark:border-emerald-800"
                : "bg-white border-slate-200 dark:bg-white/5 dark:border-white/10",
            )}
          >
            <div className="flex flex-col">
              <span
                className={cn(
                  "text-xs font-bold uppercase tracking-wider",
                  isOnline
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-500",
                )}
              >
                {isOnline ? "Online" : "Offline"}
              </span>
            </div>

            <button
              onClick={onToggleStatus}
              disabled={isTogglingStatus}
              className={cn(
                "relative inline-flex h-9 min-w-16 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
                isOnline ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-700",
              )}
            >
              <span
                className={cn(
                  "pointer-events-none block h-7 w-7 rounded-full bg-white shadow-lg ring-0 transition-transform",
                  isOnline ? "translate-x-8" : "translate-x-1",
                )}
              />
            </button>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Stats Cards */}
        <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/5 p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Phone className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Total Calls
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">
                {totalCalls}
              </p>
            </div>
          </div>
        </div>

        {/* Earnings Card */}
        <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/5 p-6 md:col-span-2 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
              <Sun className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Pending Earnings
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {earningsPending} <span className="text-sm font-normal text-slate-500">coins</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">Total Earned</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{earningsTotal} coins</p>
            </div>
            <div className="w-px h-8 bg-slate-200 dark:bg-white/10 hidden md:block"></div>
            <WithdrawDialog earningsPending={earningsPending} onSuccess={onWithdrawSuccess} />
          </div>
        </div>

        <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/5 p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
              <Clock className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Avg Duration
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">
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
                <span className="text-sm font-normal text-slate-400 ml-1">
                  min
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Call History */}
      <div className="bg-white dark:bg-white/5 rounded-3xl border border-slate-100 dark:border-white/5 p-6 md:p-8">
        <button
          onClick={() => setShowCallHistory(!showCallHistory)}
          className="flex items-center justify-between w-full text-left mb-6"
        >
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Recent Calls
          </h3>
          {showCallHistory ? (
            <ChevronUp className="w-5 h-5 text-slate-400" />
          ) : (
            <ChevronDown className="w-5 h-5 text-slate-400" />
          )}
        </button>

        {showCallHistory && (
          <>
            {sessionHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed border-slate-100 dark:border-white/5 rounded-2xl">
                <div className="bg-slate-50 dark:bg-white/5 p-4 rounded-full mb-4">
                  <Phone className="w-6 h-6 text-slate-400" />
                </div>
                <h4 className="font-semibold text-slate-900 dark:text-white">
                  No calls yet
                </h4>
                <p className="text-slate-500 dark:text-slate-400 text-sm max-w-xs mt-1">
                  Once you go online, incoming calls will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {sessionHistory.map((session) => (
                  <div
                    key={session.id}
                    className="group flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 transition-all border border-transparent hover:border-slate-200 dark:hover:border-white/10 hover:shadow-sm"
                  >
                    <div className="flex items-center gap-4">
                      {/* Avatar / Call type icon */}
                      {session.otherUserAvatar ? (
                        <img
                          src={session.otherUserAvatar}
                          alt={session.otherUserName}
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-white dark:ring-slate-800"
                        />
                      ) : (
                        <div
                          className={cn(
                            "w-10 h-10 rounded-full flex items-center justify-center text-white shadow-sm font-bold text-sm",
                            session.callType === "video"
                              ? "bg-gradient-to-br from-purple-500 to-indigo-600"
                              : "bg-gradient-to-br from-blue-500 to-cyan-600",
                          )}
                        >
                          {session.otherUserName.charAt(0).toUpperCase()}
                        </div>
                      )}

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {session.otherUserName}
                          </span>
                          {/* Direction indicator */}
                          {session.role === "callee" ? (
                            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5 text-blue-500" />
                          )}
                          {/* Call type badge */}
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
                              session.callType === "video"
                                ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
                                : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
                            )}
                          >
                            {session.callType === "video" ? (
                              <Video className="w-3 h-3" />
                            ) : (
                              <Phone className="w-3 h-3" />
                            )}
                            {session.callType}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                          <span>{session.time}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {session.durationFormatted}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* State badge */}
                      {session.state === "ended" && (
                        <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" />
                          Completed
                        </span>
                      )}
                      {session.state === "declined" && (
                        <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                          <PhoneOff className="w-3 h-3" />
                          Declined
                        </span>
                      )}
                      {session.state === "timeout" && (
                        <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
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
                ))}
              </div>
            )}

            {totalCalls > 5 && (
              <div className="mt-6 text-center">
                <button className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                  View all history
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Withdrawal History */}
      <div className="bg-white dark:bg-white/5 rounded-3xl border border-slate-100 dark:border-white/5 p-6 md:p-8">
        <button
          onClick={() => setShowWithdrawHistory(!showWithdrawHistory)}
          className="flex items-center justify-between w-full text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
              <Banknote className="w-5 h-5 text-white" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Withdrawal History
            </h3>
          </div>
          {showWithdrawHistory ? (
            <ChevronUp className="w-5 h-5 text-slate-400" />
          ) : (
            <ChevronDown className="w-5 h-5 text-slate-400" />
          )}
        </button>

        {showWithdrawHistory && (
          <div className="mt-6">
            {isLoadingWithdrawals ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
              </div>
            ) : withdrawals.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center border-2 border-dashed border-slate-100 dark:border-white/5 rounded-2xl">
                <Banknote className="w-6 h-6 text-slate-400 mb-2" />
                <h4 className="font-semibold text-slate-900 dark:text-white">No withdrawals yet</h4>
                <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                  Your payout requests will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {withdrawals.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-white/5"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {w.amount} coins
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {new Date(w.createdAt).toLocaleDateString()} · {w.paymentMethod || "N/A"}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={cn(
                          "inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                          w.status === "processed"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                            : w.status === "rejected"
                              ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                              : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
                        )}
                      >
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
        )}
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
          className="text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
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
            className="bg-red-600 hover:bg-red-700 text-white border-transparent"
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
        <Button variant="default" size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-full px-6" disabled={earningsPending <= 0}>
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
          <div className="space-y-2">
            <Label>Available to Withdraw</Label>
            <div className="text-2xl font-bold text-emerald-600">{earningsPending} coins</div>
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
            <div className="space-y-3 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
              <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Bank Account Details</p>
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
            <div className="space-y-2 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
              <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider">UPI Details</p>
              <Label htmlFor="upiId">UPI ID</Label>
              <Input id="upiId" placeholder="e.g. name@bank" value={upiId} onChange={(e) => setUpiId(e.target.value)} disabled={isSubmitting} />
              <p className="text-xs text-zinc-400">Enter your UPI ID (e.g. username@bankname)</p>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-700 text-white">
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

// ─── Profile Tab ────────────────────────────────────────────────

