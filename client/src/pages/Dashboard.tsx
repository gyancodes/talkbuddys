import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Search,
  Wallet,
  User,
  LogOut,
  Plus,
  Bell,
  Moon,
  Sun,
  Loader2,
  Filter,
  X,
  ShieldCheck,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useSession, signOut } from "@/lib/auth";
import { api } from "@/lib/api";
import type { WalletSummary } from "@/lib/api";
import { wsClient } from "@/lib/socket";
import { useAgora } from "@/hooks/useAgora";
import {
  CompanionCard,
  IncomingCallModal,
  ActiveCallInterface,
  CallingModal,
} from "@/components/call";
import type { Companion } from "@/components/call";
import { TransactionHistory } from "@/components/TransactionHistory";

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

type SortOption = "price_low" | "price_high" | "rating" | "recent";

// ─── Loading Spinner ────────────────────────────────────────────

const LoadingSpinner = () => (
  <div className="flex justify-center items-center h-40">
    <Loader2 className="w-8 h-8 animate-spin text-primary" />
  </div>
);

// ─── Main Dashboard ─────────────────────────────────────────────

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<"browse" | "profile" | "wallet">("browse");
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Auth
  const { data: session, isPending: isSessionLoading } = useSession();

  // Wallet
  const [walletSummary, setWalletSummary] = useState<WalletSummary | null>(null);

  // Companions
  const [companions, setCompanions] = useState<Companion[]>([]);
  const [isLoadingCompanions, setIsLoadingCompanions] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortOption>("rating");
  const [showFilters, setShowFilters] = useState(false);

  // Call state
  const [isCalling, setIsCalling] = useState(false);
  const [callingCompanion, setCallingCompanion] = useState<Companion | null>(null);
  const [callingType, setCallingType] = useState<"video" | "voice">("video");
  const [callingSessionId, setCallingSessionId] = useState<string | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCallInfo | null>(null);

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

  // ─── Fetch wallet ───────────────────────────────────────────
  useEffect(() => {
    if (session?.user) {
      api.wallet.getSummary().then(setWalletSummary).catch(console.error);
    }
  }, [session]);

  // ─── Fetch companions ───────────────────────────────────────
  const fetchCompanions = useCallback(async () => {
    try {
      setIsLoadingCompanions(true);
      // Fetch all companions (both online and offline) so offline ones show grayed out
      const data = await api.companions.search({});
      const rawList = data.companions || data || [];
      const companionList: Companion[] = rawList
        .map((c: Record<string, unknown>) => ({
          id: c.id as string,
          name: c.name as string,
          avatar: (c.avatar || c.image) as string | undefined,
          bio: c.bio as string | undefined,
          tags: c.tags as string[] | undefined,
          languages: c.languages as string[] | undefined,
          priceVoice: c.priceVoice as number | undefined,
          priceVideo: c.priceVideo as number | undefined,
          priceChat: (c.priceChat as number) || 0,
          rating: c.rating as number | undefined,
          reviewCount: c.reviewCount as number | undefined,
          isOnline: c.isOnline as boolean | undefined,
          verified: c.verified as boolean | undefined,
        }))
        // Exclude the current user from the companion list
        .filter((c: Companion) => c.id !== session?.user?.id);
      setCompanions(companionList);
    } catch (err) {
      console.error("Failed to fetch companions:", err);
    } finally {
      setIsLoadingCompanions(false);
    }
  }, [session]);

  useEffect(() => {
    if (session?.user) {
      fetchCompanions();
    }
  }, [session, fetchCompanions]);

  // ─── WebSocket listeners ────────────────────────────────────
  useEffect(() => {
    if (!session?.user) return;

    wsClient.connect();

    // Presence updates — update companion online status
    const handlePresence = (payload: { userId: string; state: string }) => {
      setCompanions((prev) =>
        prev.map((c) =>
          c.id === payload.userId
            ? { ...c, isOnline: payload.state !== "offline" }
            : c,
        ),
      );
      if (payload.state === "online") {
        fetchCompanions();
      }
    };

    // Incoming call
    const handleIncomingCall = (payload: {
      sessionId: string;
      callerId: string;
      callerName?: string;
      callerAvatar?: string;
      callType?: string;
    }) => {
      setIncomingCall({
        sessionId: payload.sessionId,
        callerId: payload.callerId,
        callerName: payload.callerName || "Unknown",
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
      setIsCalling(false);

      const callType = (payload.callType as "video" | "voice") || callingType;
      const rate =
        callType === "video"
          ? callingCompanion?.priceVideo || 0
          : callingCompanion?.priceVoice || 0;

      setActiveCall({
        sessionId: payload.sessionId,
        channelName: payload.channelName,
        token: payload.token,
        uid: payload.uid,
        appId: payload.appId,
        callType,
        remoteName: callingCompanion?.name || "Companion",
        remoteAvatar: callingCompanion?.avatar,
        ratePerMinute: rate,
      });

      // Join Agora channel
      await agora.joinChannel(
        payload.appId,
        payload.channelName,
        payload.token,
        payload.uid,
        callType,
      );
    };

    // Call declined
    const handleCallDeclined = () => {
      setIsCalling(false);
      setCallingCompanion(null);
      setCallingSessionId(null);
      toast({
        title: "Call Declined",
        description: "The companion declined your call.",
        variant: "destructive",
      });
    };

    // Call ended
    const handleCallEnded = async () => {
      await agora.leaveChannel();
      setActiveCall(null);
      setCallingCompanion(null);
      setCallingSessionId(null);
      api.wallet.getSummary().then(setWalletSummary).catch(console.error);
      toast({ title: "Call Ended", description: "The call has ended." });
    };

    // Call timeout
    const handleCallTimeout = () => {
      setIsCalling(false);
      setCallingCompanion(null);
      setCallingSessionId(null);
      toast({
        title: "No Answer",
        description: "The companion did not answer. Please try again later.",
        variant: "destructive",
      });
    };

    // Billing warning
    const handleBillingWarning = (payload: {
      remainingBalance: number;
      estimatedMinutesLeft: number;
    }) => {
      toast({
        title: "⚠️ Low Balance",
        description: `Your balance is running low. ~${payload.estimatedMinutesLeft} minute(s) remaining.`,
        variant: "destructive",
      });
    };

    // Billing end
    const handleBillingEnd = async () => {
      await agora.leaveChannel();
      setActiveCall(null);
      toast({
        title: "Call Ended",
        description: "Your balance has been exhausted. The call has ended.",
        variant: "destructive",
      });
      api.wallet.getSummary().then(setWalletSummary).catch(console.error);
    };

    wsClient.on("presence", handlePresence);
    wsClient.on("call", handleIncomingCall);
    wsClient.on("callAccepted", handleCallAccepted);
    wsClient.on("callDeclined", handleCallDeclined);
    wsClient.on("callEnded", handleCallEnded);
    wsClient.on("callTimeout", handleCallTimeout);
    wsClient.on("callBillingWarning", handleBillingWarning);
    wsClient.on("callBillingEnd", handleBillingEnd);

    return () => {
      wsClient.off("presence", handlePresence);
      wsClient.off("call", handleIncomingCall);
      wsClient.off("callAccepted", handleCallAccepted);
      wsClient.off("callDeclined", handleCallDeclined);
      wsClient.off("callEnded", handleCallEnded);
      wsClient.off("callTimeout", handleCallTimeout);
      wsClient.off("callBillingWarning", handleBillingWarning);
      wsClient.off("callBillingEnd", handleBillingEnd);
    };
  }, [session, callingCompanion, callingType, agora, toast, fetchCompanions]);

  // ─── Call actions ───────────────────────────────────────────

  const initiateCall = useCallback(
    async (companion: Companion, callType: "video" | "voice") => {
      if (!session?.user) return;

      const rate = callType === "video" ? companion.priceVideo || 0 : companion.priceVoice || 0;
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

        const result = await api.sessions.create(companion.id, callType);
        setCallingSessionId(result.data.sessionId);
      } catch (err: unknown) {
        setIsCalling(false);
        setCallingCompanion(null);
        const message = err instanceof Error ? err.message : "Failed to initiate call";
        toast({ title: "Call Failed", description: message, variant: "destructive" });
      }
    },
    [session, walletSummary, toast],
  );

  const cancelCall = useCallback(async () => {
    if (callingSessionId) {
      try {
        await api.sessions.end(callingSessionId);
      } catch {
        // ignore
      }
    }
    setIsCalling(false);
    setCallingCompanion(null);
    setCallingSessionId(null);
  }, [callingSessionId]);

  const handleAcceptIncoming = useCallback(async () => {
    if (!incomingCall) return;
    try {
      const result = await api.sessions.accept(incomingCall.sessionId);
      setIncomingCall(null);

      // Join Agora channel with the returned data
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
        ratePerMinute: 0, // Companion doesn't pay
      });

      await agora.joinChannel(appId, channelName, token, uid, callType || incomingCall.callType);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to accept call";
      toast({ title: "Error", description: message, variant: "destructive" });
      setIncomingCall(null);
    }
  }, [incomingCall, agora, toast]);

  const handleDeclineIncoming = useCallback(async () => {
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
    setCallingCompanion(null);
    setCallingSessionId(null);
    api.wallet.getSummary().then(setWalletSummary).catch(console.error);
  }, [activeCall, agora]);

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
    api.wallet.getSummary().then(setWalletSummary).catch(console.error);
  }, [activeCall, agora, toast]);

  // ─── Filtering & Sorting ────────────────────────────────────

  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    companions.forEach((c) => c.tags?.forEach((t) => cats.add(t)));
    return Array.from(cats).sort();
  }, [companions]);

  const allLanguages = useMemo(() => {
    const langs = new Set<string>();
    companions.forEach((c) => c.languages?.forEach((l) => langs.add(l)));
    return Array.from(langs).sort();
  }, [companions]);

  const filteredCompanions = useMemo(() => {
    let result = [...companions];

    // Search
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.bio?.toLowerCase().includes(q) ||
          c.tags?.some((t) => t.toLowerCase().includes(q)),
      );
    }

    // Category filter
    if (selectedCategory) {
      result = result.filter((c) => c.tags?.includes(selectedCategory));
    }

    // Language filter
    if (selectedLanguage) {
      result = result.filter((c) => c.languages?.includes(selectedLanguage));
    }

    // Sort
    switch (sortBy) {
      case "price_low":
        result.sort((a, b) => (a.priceVoice || 0) - (b.priceVoice || 0));
        break;
      case "price_high":
        result.sort((a, b) => (b.priceVoice || 0) - (a.priceVoice || 0));
        break;
      case "rating":
        result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;
      case "recent":
        // Online first, then by name
        result.sort((a, b) => {
          if (a.isOnline && !b.isOnline) return -1;
          if (!a.isOnline && b.isOnline) return 1;
          return 0;
        });
        break;
    }

    return result;
  }, [companions, searchQuery, selectedCategory, selectedLanguage, sortBy]);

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
    name: session.user.name || "User",
    email: session.user.email || "",
    balance: walletSummary?.balance || 0,
    totalCredited: walletSummary?.totalCredited || 0,
    totalDebited: walletSummary?.totalDebited || 0,
    lastTransactionAt: walletSummary?.lastTransactionAt || null,
    bio: "",
    avatar: session.user.image || `https://i.pravatar.cc/150?u=${session.user.id}`,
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
        onToggleAudio={agora.toggleAudio}
        onToggleVideo={agora.toggleVideo}
        onSwitchCamera={agora.switchCamera}
        onEndCall={handleEndCall}
        onLowBalance={handleLowBalance}
        onBalanceExhausted={handleBalanceExhausted}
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

      {/* Main Dashboard Layout */}
      <div className="min-h-screen bg-gray-50 dark:bg-[#0a0a0a]">
        {/* Top Navigation */}
        <nav className="sticky top-0 z-40 bg-white/80 dark:bg-[#0a0a0a]/80 backdrop-blur-xl border-b border-gray-100 dark:border-white/5">
          <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                TalkBuddys
              </h1>
            </div>

            <div className="flex items-center gap-2">
              {/* Wallet balance badge */}
              <button
                onClick={() => setActiveTab("wallet")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 text-sm font-semibold border border-green-200 dark:border-green-800"
              >
                <Wallet className="w-4 h-4" />
                ₹{walletSummary?.balance || 0}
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
            {(["browse", "profile", "wallet"] as const).map((tab) => (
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
                {tab === "browse" && <Search className="w-4 h-4 inline mr-1.5" />}
                {tab === "profile" && <User className="w-4 h-4 inline mr-1.5" />}
                {tab === "wallet" && <Wallet className="w-4 h-4 inline mr-1.5" />}
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-6">
          {activeTab === "browse" && (
            <BrowseTab
              companions={filteredCompanions}
              isLoading={isLoadingCompanions}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              selectedLanguage={selectedLanguage}
              onLanguageChange={setSelectedLanguage}
              sortBy={sortBy}
              onSortChange={setSortBy}
              showFilters={showFilters}
              onToggleFilters={() => setShowFilters(!showFilters)}
              allCategories={allCategories}
              allLanguages={allLanguages}
              onVideoCall={(c) => initiateCall(c, "video")}
              onVoiceCall={(c) => initiateCall(c, "voice")}
            />
          )}
          {activeTab === "wallet" && <WalletTab user={userData} />}
          {activeTab === "profile" && <ProfileTab user={userData} />}
        </div>
      </div>
    </>
  );
}

// ─── Browse Tab ─────────────────────────────────────────────────

interface BrowseTabProps {
  companions: Companion[];
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onCategoryChange: (c: string) => void;
  selectedLanguage: string;
  onLanguageChange: (l: string) => void;
  sortBy: SortOption;
  onSortChange: (s: SortOption) => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  allCategories: string[];
  allLanguages: string[];
  onVideoCall: (c: Companion) => void;
  onVoiceCall: (c: Companion) => void;
}

function BrowseTab({
  companions,
  isLoading,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  selectedLanguage,
  onLanguageChange,
  sortBy,
  onSortChange,
  showFilters,
  onToggleFilters,
  allCategories,
  allLanguages,
  onVideoCall,
  onVoiceCall,
}: BrowseTabProps) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
          Browse Companions
        </h2>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          {companions.length} companion{companions.length !== 1 ? "s" : ""} available
        </p>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by name, bio, or tags..."
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4 text-gray-400" />
            </button>
          )}
        </div>

        <button
          onClick={onToggleFilters}
          className={cn(
            "flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-semibold transition-all",
            showFilters
              ? "bg-purple-50 border-purple-200 text-purple-700 dark:bg-purple-900/20 dark:border-purple-800 dark:text-purple-400"
              : "border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5",
          )}
        >
          <Filter className="w-4 h-4" />
          Filters
        </button>

        {/* Sort dropdown */}
        <select
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as SortOption)}
          className="px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
        >
          <option value="rating">Highest Rated</option>
          <option value="price_low">Price: Low to High</option>
          <option value="price_high">Price: High to Low</option>
          <option value="recent">Recently Online</option>
        </select>
      </div>

      {/* Filter Panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap gap-3 p-4 bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10">
              {/* Category filter */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">Category</label>
                <select
                  value={selectedCategory}
                  onChange={(e) => onCategoryChange(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm"
                >
                  <option value="">All Categories</option>
                  {allCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {/* Language filter */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">Language</label>
                <select
                  value={selectedLanguage}
                  onChange={(e) => onLanguageChange(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-sm"
                >
                  <option value="">All Languages</option>
                  {allLanguages.map((lang) => (
                    <option key={lang} value={lang}>{lang}</option>
                  ))}
                </select>
              </div>

              {/* Clear filters */}
              {(selectedCategory || selectedLanguage) && (
                <button
                  onClick={() => {
                    onCategoryChange("");
                    onLanguageChange("");
                  }}
                  className="self-end px-3 py-2 text-sm text-red-500 hover:text-red-600 font-semibold"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Companion Grid */}
      {isLoading ? (
        <LoadingSpinner />
      ) : companions.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center">
            <Search className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300">
            No companions found
          </h3>
          <p className="text-gray-500 mt-1">
            Try adjusting your filters or check back later.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
          {companions.map((companion, i) => (
            <motion.div
              key={companion.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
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

function WalletTab({ user }: { user: UserData }) {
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
      await new Promise((resolve) => setTimeout(resolve, 800));

      const mockPaymentId = `pay_mock_${Date.now()}`;
      const result = await api.wallet.verifyPayment(
        order.orderId,
        mockPaymentId,
        "mock_signature",
      );

      toast({
        title: "Credits Added!",
        description: `+${result.credits} credits added. New balance: ${result.newBalance}`,
      });
      window.location.reload();
    } catch {
      toast({
        title: "Error",
        description: "Payment failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
    setAmount("");
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
          Wallet
        </h2>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          Manage your credits and view transaction history.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        {/* Balance Card */}
        <div className="relative bg-gradient-to-br from-slate-900 to-slate-800 text-white p-8 rounded-3xl shadow-2xl overflow-hidden">
          <div className="absolute -top-24 -right-24 w-64 h-64 bg-purple-500 rounded-full blur-[80px] opacity-40" />
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-8">
              <Wallet className="w-6 h-6" />
              <span className="text-sm font-semibold text-gray-300">Available Balance</span>
            </div>
            <div className="text-5xl font-bold mb-2">
              {user.balance.toLocaleString("en-IN")}
            </div>
            <div className="text-sm text-gray-400">credits</div>

            <div className="mt-8 grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-gray-400">Total Added</div>
                <div className="text-green-400 font-bold text-lg">
                  +{user.totalCredited.toLocaleString("en-IN")}
                </div>
              </div>
              <div>
                <div className="text-gray-400">Total Spent</div>
                <div className="text-red-400 font-bold text-lg">
                  -{user.totalDebited.toLocaleString("en-IN")}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Add Credits */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-gray-100 dark:border-slate-800">
          <h3 className="text-xl font-bold mb-6">Add Credits</h3>

          <div className="grid grid-cols-3 gap-3 mb-6">
            {[100, 500, 1000].map((val) => (
              <button
                key={val}
                onClick={() => setAmount(val.toString())}
                disabled={loading}
                className="py-3 rounded-xl border border-gray-200 dark:border-slate-700 font-bold hover:border-purple-500 hover:text-purple-600 transition-all"
              >
                ₹{val}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="custom-amount" className="font-semibold">Custom Amount</Label>
              <div className="relative mt-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-gray-400">₹</span>
                <Input
                  id="custom-amount"
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={loading}
                  className="pl-8 h-12 rounded-xl"
                  placeholder="0"
                />
              </div>
              <p className="text-xs text-gray-400 mt-1">1 INR = 1 Credit · Min ₹50 · Max ₹50,000</p>
            </div>

            <button
              onClick={handleAddMoney}
              disabled={loading || !amount || Number(amount) <= 0}
              className="w-full h-12 rounded-xl bg-purple-600 text-white font-bold hover:bg-purple-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
              {loading ? "Processing..." : "Add Credits"}
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-gray-400">
              <ShieldCheck className="w-3 h-3" />
              Secure payment processing
            </div>
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-gray-100 dark:border-slate-800">
        <TransactionHistory pageSize={10} showFilters={true} />
      </div>
    </div>
  );
}

// ─── Profile Tab ────────────────────────────────────────────────

function ProfileTab({ user }: { user: UserData }) {
  const [bio, setBio] = useState(user.bio);
  const { toast } = useToast();

  const handleSave = () => {
    toast({ title: "Profile Updated", description: "Your changes have been saved." });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
          Profile
        </h2>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          Manage your personal information.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-gray-100 dark:border-slate-800">
        <div className="flex flex-col md:flex-row gap-8">
          <div className="flex-shrink-0">
            <div className="w-32 h-32 rounded-2xl overflow-hidden border-4 border-gray-100 dark:border-slate-800">
              <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
            </div>
          </div>

          <div className="flex-1 space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name" className="font-semibold">Full Name</Label>
              <Input id="name" value={user.name} readOnly className="h-12 rounded-xl bg-gray-50 dark:bg-slate-800" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="font-semibold">Email</Label>
              <Input id="email" type="email" value={user.email} readOnly className="h-12 rounded-xl bg-gray-50 dark:bg-slate-800" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bio" className="font-semibold">Bio</Label>
              <Textarea
                id="bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell us about yourself..."
                className="min-h-[120px] rounded-xl bg-gray-50 dark:bg-slate-800"
              />
            </div>

            <button
              onClick={handleSave}
              className="h-12 px-8 rounded-xl bg-purple-600 text-white font-bold hover:bg-purple-700 transition-all"
            >
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
