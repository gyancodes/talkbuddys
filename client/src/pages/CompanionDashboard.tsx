import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession, signOut } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { wsClient } from "@/lib/socket";
import { useAgora } from "@/hooks/useAgora";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  IncomingCallModal,
  ActiveCallInterface,
} from "@/components/call";
import {
  Loader2,
  Clock,
  LogOut,
  Video,
  Phone,
  Sun,
  Moon,
  User,
  Star,
  Headphones,
  Bell,
  Wallet,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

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
  ratePerMinute: number;
}

interface CompanionProfile {
  bio: string;
  avatar: string;
  languages: string[];
  tags: string[];
  priceVoice: number;
  priceVideo: number;
}

interface SessionHistory {
  id: string;
  callerName: string;
  type: "voice" | "video";
  duration: string;
  time: string;
  earnings: number;
}

// ─── Main Component ─────────────────────────────────────────────

export default function CompanionDashboard() {
  const [activeTab, setActiveTab] = useState<"dashboard" | "profile" | "earnings">("dashboard");
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Auth
  const { data: session, isPending: isSessionLoading } = useSession();

  // Online status
  const [isOnline, setIsOnline] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  // Profile
  const [profile, setProfile] = useState<CompanionProfile>({
    bio: "",
    avatar: "",
    languages: [],
    tags: [],
    priceVoice: 0,
    priceVideo: 0,
  });

  // Call state
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCallInfo | null>(null);

  // Stats
  const [todayEarnings, setTodayEarnings] = useState(0);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [totalCalls, setTotalCalls] = useState(0);
  const [sessionHistory, setSessionHistory] = useState<SessionHistory[]>([]);

  // Agora
  const agora = useAgora();

  // ─── Auth redirect ──────────────────────────────────────────
  useEffect(() => {
    if (!isSessionLoading && !session?.user) {
      navigate({ to: "/login" });
    }
  }, [session, isSessionLoading, navigate]);

  // ─── Dark mode ──────────────────────────────────────────────
  useEffect(() => {
    if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      setIsDarkMode(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
    document.documentElement.classList.toggle("dark");
  };

  // ─── Toggle online status ─────────────────────────────────
  const toggleOnlineStatus = useCallback(async () => {
    if (isTogglingStatus) return;
    setIsTogglingStatus(true);

    try {
      const newStatus = !isOnline;
      await api.user.updateStatus(newStatus);

      // Also send via WebSocket for real-time broadcast
      wsClient.send("status_update", { isOnline: newStatus });

      setIsOnline(newStatus);
      toast({
        title: newStatus ? "You're Online!" : "You're Offline",
        description: newStatus
          ? "You are now visible to users and can receive calls."
          : "You are now offline. Users cannot call you.",
      });
    } catch (err) {
      console.error("Failed to toggle status:", err);
      toast({
        title: "Error",
        description: "Failed to update your status. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsTogglingStatus(false);
    }
  }, [isOnline, isTogglingStatus, toast]);

  // ─── WebSocket listeners ────────────────────────────────────
  useEffect(() => {
    if (!session?.user) return;

    wsClient.connect();

    // Incoming call
    const handleIncomingCall = (payload: {
      sessionId: string;
      callerId: string;
      callerName?: string;
      callerAvatar?: string;
      callType?: string;
    }) => {
      // Only accept calls if online
      if (!isOnline) return;

      setIncomingCall({
        sessionId: payload.sessionId,
        callerId: payload.callerId,
        callerName: payload.callerName || "Unknown User",
        callerAvatar: payload.callerAvatar,
        callType: (payload.callType as "video" | "voice") || "voice",
      });
    };

    // Call accepted — join Agora channel
    const handleCallAccepted = async (payload: {
      sessionId: string;
      channelName: string;
      token: string;
      uid: number;
      appId: string;
      callType?: string;
    }) => {
      const callType = (payload.callType as "video" | "voice") || "voice";

      setActiveCall({
        sessionId: payload.sessionId,
        channelName: payload.channelName,
        token: payload.token,
        uid: payload.uid,
        appId: payload.appId,
        callType,
        remoteName: incomingCall?.callerName || "User",
        remoteAvatar: incomingCall?.callerAvatar,
        ratePerMinute: 0, // Companion earns, doesn't pay
      });

      setIncomingCall(null);

      // Join Agora channel
      await agora.joinChannel(
        payload.appId,
        payload.channelName,
        payload.token,
        payload.uid,
        callType,
      );
    };

    // Call ended
    const handleCallEnded = async () => {
      await agora.leaveChannel();
      setActiveCall(null);
      setIncomingCall(null);
      toast({ title: "Call Ended", description: "The call has ended." });
    };

    // Call timeout
    const handleCallTimeout = () => {
      setIncomingCall(null);
    };

    // Status confirmed
    const handleStatusUpdated = (payload: { isOnline: boolean }) => {
      setIsOnline(payload.isOnline);
    };

    wsClient.on("call", handleIncomingCall);
    wsClient.on("callAccepted", handleCallAccepted);
    wsClient.on("callEnded", handleCallEnded);
    wsClient.on("callTimeout", handleCallTimeout);
    wsClient.on("status_updated", handleStatusUpdated);

    return () => {
      wsClient.off("call", handleIncomingCall);
      wsClient.off("callAccepted", handleCallAccepted);
      wsClient.off("callEnded", handleCallEnded);
      wsClient.off("callTimeout", handleCallTimeout);
      wsClient.off("status_updated", handleStatusUpdated);
    };
  }, [session, isOnline, incomingCall, agora, toast]);

  // ─── Call handlers ──────────────────────────────────────────

  const handleAcceptCall = useCallback(async () => {
    if (!incomingCall) return;
    try {
      const result = await api.sessions.accept(incomingCall.sessionId);
      const { channelName, token, uid, appId, callType } = result.data;

      setActiveCall({
        sessionId: incomingCall.sessionId,
        channelName,
        token,
        uid,
        appId,
        callType: callType || incomingCall.callType,
        remoteName: incomingCall.callerName,
        remoteAvatar: incomingCall.callerAvatar,
        ratePerMinute: 0,
      });

      setIncomingCall(null);

      await agora.joinChannel(appId, channelName, token, uid, callType || incomingCall.callType);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to accept call";
      toast({ title: "Error", description: message, variant: "destructive" });
      setIncomingCall(null);
    }
  }, [incomingCall, agora, toast]);

  const handleDeclineCall = useCallback(async () => {
    if (!incomingCall) return;
    try {
      await api.sessions.decline(incomingCall.sessionId);
    } catch {
      // ignore
    }
    setIncomingCall(null);
  }, [incomingCall]);

  const handleEndCall = useCallback(async () => {
    if (activeCall) {
      try {
        await api.sessions.end(activeCall.sessionId);
      } catch {
        // ignore
      }
    }
    await agora.leaveChannel();
    setActiveCall(null);
  }, [activeCall, agora]);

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
        walletBalance={999999}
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
      <div className="min-h-screen bg-gray-50 dark:bg-[#0a0a0a]">
        {/* Top Navigation */}
        <nav className="sticky top-0 z-40 bg-white/80 dark:bg-[#0a0a0a]/80 backdrop-blur-xl border-b border-gray-100 dark:border-white/5">
          <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                TalkBuddys
              </h1>
              <span className="text-xs font-semibold px-2 py-1 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
                Companion
              </span>
            </div>

            <div className="flex items-center gap-3">
              {/* Online/Offline Toggle */}
              <button
                onClick={toggleOnlineStatus}
                disabled={isTogglingStatus}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-full font-semibold text-sm transition-all border-2",
                  isOnline
                    ? "bg-green-50 border-green-300 text-green-700 dark:bg-green-900/20 dark:border-green-700 dark:text-green-400"
                    : "bg-gray-100 border-gray-300 text-gray-500 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-400",
                  isTogglingStatus && "opacity-50 cursor-wait",
                )}
              >
                {isTogglingStatus ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isOnline ? (
                  <ToggleRight className="w-5 h-5" />
                ) : (
                  <ToggleLeft className="w-5 h-5" />
                )}
                {isOnline ? "Online" : "Offline"}
              </button>

              <button
                onClick={toggleDarkMode}
                className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/5"
              >
                {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>

              <button className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 relative">
                <Bell className="w-5 h-5" />
              </button>

              <button
                onClick={() => {
                  signOut();
                  navigate({ to: "/login" });
                }}
                className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 text-red-500"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </nav>

        {/* Tab Navigation */}
        <div className="max-w-7xl mx-auto px-4 md:px-8 pt-4">
          <div className="flex gap-1 bg-gray-100 dark:bg-white/5 p-1 rounded-2xl w-fit">
            {(["dashboard", "profile", "earnings"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "px-5 py-2.5 rounded-xl text-sm font-semibold transition-all capitalize",
                  activeTab === tab
                    ? "bg-white dark:bg-white/10 shadow-sm text-slate-900 dark:text-white"
                    : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300",
                )}
              >
                {tab === "dashboard" && <Headphones className="w-4 h-4 inline mr-1.5" />}
                {tab === "profile" && <User className="w-4 h-4 inline mr-1.5" />}
                {tab === "earnings" && <Wallet className="w-4 h-4 inline mr-1.5" />}
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-6">
          {activeTab === "dashboard" && (
            <DashboardTab
              isOnline={isOnline}
              userName={session.user.name || "Companion"}
              todayEarnings={todayEarnings}
              totalEarnings={totalEarnings}
              totalCalls={totalCalls}
              sessionHistory={sessionHistory}
            />
          )}
          {activeTab === "profile" && (
            <ProfileTab
              profile={profile}
              onProfileChange={setProfile}
              userName={session.user.name || ""}
              userEmail={session.user.email || ""}
              userAvatar={session.user.image || ""}
            />
          )}
          {activeTab === "earnings" && (
            <EarningsTab
              totalEarnings={totalEarnings}
              todayEarnings={todayEarnings}
              totalCalls={totalCalls}
            />
          )}
        </div>
      </div>
    </>
  );
}

// ─── Dashboard Tab ──────────────────────────────────────────────

function DashboardTab({
  isOnline,
  userName,
  todayEarnings,
  totalEarnings,
  totalCalls,
  sessionHistory,
}: {
  isOnline: boolean;
  userName: string;
  todayEarnings: number;
  totalEarnings: number;
  totalCalls: number;
  sessionHistory: SessionHistory[];
}) {
  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div>
        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
          Welcome back, {userName}!
        </h2>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          {isOnline
            ? "You're online and ready to receive calls."
            : "You're currently offline. Go online to start receiving calls."}
        </p>
      </div>

      {/* Status Banner */}
      <div
        className={cn(
          "p-4 rounded-2xl border-2 flex items-center gap-3",
          isOnline
            ? "bg-green-50 border-green-200 dark:bg-green-900/10 dark:border-green-800"
            : "bg-gray-50 border-gray-200 dark:bg-gray-800/50 dark:border-gray-700",
        )}
      >
        <div
          className={cn(
            "w-3 h-3 rounded-full",
            isOnline ? "bg-green-500 animate-pulse" : "bg-gray-400",
          )}
        />
        <span className={cn("font-semibold", isOnline ? "text-green-700 dark:text-green-400" : "text-gray-500")}>
          {isOnline ? "Online — Waiting for calls" : "Offline — Toggle online to receive calls"}
        </span>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-white/5 p-6 rounded-2xl border border-gray-100 dark:border-white/10">
          <div className="flex items-center gap-2 text-gray-500 text-sm font-semibold mb-2">
            <Wallet className="w-4 h-4" />
            Today's Earnings
          </div>
          <div className="text-3xl font-bold text-green-600">₹{todayEarnings}</div>
        </div>

        <div className="bg-white dark:bg-white/5 p-6 rounded-2xl border border-gray-100 dark:border-white/10">
          <div className="flex items-center gap-2 text-gray-500 text-sm font-semibold mb-2">
            <Star className="w-4 h-4" />
            Total Earnings
          </div>
          <div className="text-3xl font-bold text-purple-600">₹{totalEarnings}</div>
        </div>

        <div className="bg-white dark:bg-white/5 p-6 rounded-2xl border border-gray-100 dark:border-white/10">
          <div className="flex items-center gap-2 text-gray-500 text-sm font-semibold mb-2">
            <Phone className="w-4 h-4" />
            Total Calls
          </div>
          <div className="text-3xl font-bold text-blue-600">{totalCalls}</div>
        </div>
      </div>

      {/* Recent Sessions */}
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-gray-100 dark:border-white/10 overflow-hidden">
        <div className="p-6 border-b border-gray-100 dark:border-white/10">
          <h3 className="text-lg font-bold">Recent Sessions</h3>
        </div>
        {sessionHistory.length === 0 ? (
          <div className="p-8 text-center text-gray-400">
            <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No sessions yet. Go online to start receiving calls!</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-white/5">
            {sessionHistory.map((s) => (
              <div key={s.id} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center",
                      s.type === "video" ? "bg-purple-100 text-purple-600" : "bg-blue-100 text-blue-600",
                    )}
                  >
                    {s.type === "video" ? <Video className="w-5 h-5" /> : <Phone className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="font-semibold">{s.callerName}</div>
                    <div className="text-sm text-gray-400">
                      {s.duration} · {s.time}
                    </div>
                  </div>
                </div>
                <div className="text-green-600 font-bold">+₹{s.earnings}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Profile Tab ────────────────────────────────────────────────

function ProfileTab({
  profile,
  onProfileChange,
  userName,
  userEmail,
  userAvatar,
}: {
  profile: CompanionProfile;
  onProfileChange: (p: CompanionProfile) => void;
  userName: string;
  userEmail: string;
  userAvatar: string;
}) {
  const { toast } = useToast();
  const [tagInput, setTagInput] = useState("");
  const [langInput, setLangInput] = useState("");

  const handleSave = async () => {
    try {
      await api.user.updateProfile({
        bio: profile.bio,
        languages: profile.languages,
        tags: profile.tags,
        priceVoice: profile.priceVoice,
        priceVideo: profile.priceVideo,
      });
      toast({ title: "Profile Saved", description: "Your profile has been updated." });
    } catch {
      toast({ title: "Error", description: "Failed to save profile.", variant: "destructive" });
    }
  };

  const addTag = () => {
    if (tagInput.trim() && !profile.tags.includes(tagInput.trim())) {
      onProfileChange({ ...profile, tags: [...profile.tags, tagInput.trim()] });
      setTagInput("");
    }
  };

  const removeTag = (tag: string) => {
    onProfileChange({ ...profile, tags: profile.tags.filter((t) => t !== tag) });
  };

  const addLanguage = () => {
    if (langInput.trim() && !profile.languages.includes(langInput.trim())) {
      onProfileChange({ ...profile, languages: [...profile.languages, langInput.trim()] });
      setLangInput("");
    }
  };

  const removeLanguage = (lang: string) => {
    onProfileChange({ ...profile, languages: profile.languages.filter((l) => l !== lang) });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          Profile Settings
        </h2>
        <p className="text-gray-500 mt-1">
          Set up your companion profile to attract users.
        </p>
      </div>

      <div className="bg-white dark:bg-white/5 rounded-2xl border border-gray-100 dark:border-white/10 p-6 space-y-6">
        {/* Avatar & Name */}
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-gray-200 dark:border-white/10 bg-gradient-to-br from-purple-200 to-pink-200">
            {userAvatar ? (
              <img src={userAvatar} alt={userName} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-purple-600">
                {userName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div>
            <div className="font-bold text-lg">{userName}</div>
            <div className="text-sm text-gray-400">{userEmail}</div>
          </div>
        </div>

        {/* Bio */}
        <div className="space-y-2">
          <Label className="font-semibold">Bio</Label>
          <Textarea
            value={profile.bio}
            onChange={(e) => onProfileChange({ ...profile, bio: e.target.value })}
            placeholder="Tell users about yourself, your expertise, and what you can help with..."
            className="min-h-[100px] rounded-xl"
          />
        </div>

        {/* Tags */}
        <div className="space-y-2">
          <Label className="font-semibold">Expertise / Category Tags</Label>
          <div className="flex gap-2">
            <Input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTag())}
              placeholder="e.g. Relationship, Career, Wellness"
              className="rounded-xl"
            />
            <button
              onClick={addTag}
              className="px-4 py-2 rounded-xl bg-purple-600 text-white font-semibold hover:bg-purple-700 transition-all whitespace-nowrap"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {profile.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full bg-purple-100 text-purple-700 text-sm font-medium flex items-center gap-1"
              >
                {tag}
                <button onClick={() => removeTag(tag)} className="ml-1 text-purple-400 hover:text-purple-600">
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Languages */}
        <div className="space-y-2">
          <Label className="font-semibold">Spoken Languages</Label>
          <div className="flex gap-2">
            <Input
              value={langInput}
              onChange={(e) => setLangInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addLanguage())}
              placeholder="e.g. English, Hindi, Spanish"
              className="rounded-xl"
            />
            <button
              onClick={addLanguage}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-all whitespace-nowrap"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {profile.languages.map((lang) => (
              <span
                key={lang}
                className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-sm font-medium flex items-center gap-1"
              >
                {lang}
                <button onClick={() => removeLanguage(lang)} className="ml-1 text-blue-400 hover:text-blue-600">
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Pricing */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="font-semibold flex items-center gap-1.5">
              <Phone className="w-4 h-4" /> Voice Call Rate (₹/min)
            </Label>
            <Input
              type="number"
              value={profile.priceVoice}
              onChange={(e) => onProfileChange({ ...profile, priceVoice: Number(e.target.value) })}
              className="rounded-xl"
              min={0}
            />
          </div>
          <div className="space-y-2">
            <Label className="font-semibold flex items-center gap-1.5">
              <Video className="w-4 h-4" /> Video Call Rate (₹/min)
            </Label>
            <Input
              type="number"
              value={profile.priceVideo}
              onChange={(e) => onProfileChange({ ...profile, priceVideo: Number(e.target.value) })}
              className="rounded-xl"
              min={0}
            />
          </div>
        </div>

        {/* Save */}
        <button
          onClick={handleSave}
          className="w-full h-12 rounded-xl bg-purple-600 text-white font-bold hover:bg-purple-700 transition-all"
        >
          Save Profile
        </button>
      </div>
    </div>
  );
}

// ─── Earnings Tab ───────────────────────────────────────────────

function EarningsTab({
  totalEarnings,
  todayEarnings,
  totalCalls,
}: {
  totalEarnings: number;
  todayEarnings: number;
  totalCalls: number;
}) {
  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          Earnings
        </h2>
        <p className="text-gray-500 mt-1">Track your earnings and payouts.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-green-500 to-emerald-600 text-white p-6 rounded-2xl">
          <div className="text-sm font-semibold opacity-80 mb-1">Total Earnings</div>
          <div className="text-4xl font-bold">₹{totalEarnings}</div>
        </div>
        <div className="bg-gradient-to-br from-purple-500 to-pink-600 text-white p-6 rounded-2xl">
          <div className="text-sm font-semibold opacity-80 mb-1">Today</div>
          <div className="text-4xl font-bold">₹{todayEarnings}</div>
        </div>
        <div className="bg-gradient-to-br from-blue-500 to-cyan-600 text-white p-6 rounded-2xl">
          <div className="text-sm font-semibold opacity-80 mb-1">Total Calls</div>
          <div className="text-4xl font-bold">{totalCalls}</div>
        </div>
      </div>

      <div className="bg-white dark:bg-white/5 rounded-2xl border border-gray-100 dark:border-white/10 p-6">
        <h3 className="text-lg font-bold mb-4">Payout Information</h3>
        <p className="text-gray-500">
          Earnings are accumulated from completed calls. Payouts are processed weekly.
          Contact support for payout-related queries.
        </p>
      </div>
    </div>
  );
}
