import { useState, useEffect } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Heart,
  Search,
  Phone,
  Wallet,
  User,
  LogOut,
  Star,
  Plus,
  Settings,
  Bell,
  CreditCard,
  ShieldCheck,
  Moon,
  Sun,
  Clock,
  Video,
  Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useSession, signOut } from "@/lib/auth";

import { api, type WalletSummary } from "@/lib/api";
import { TransactionHistory } from "@/components/TransactionHistory";

const LoadingSpinner = () => (
  <div className="flex justify-center items-center h-40">
    <Loader2 className="w-8 h-8 animate-spin text-primary" />
  </div>
);

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<"browse" | "profile" | "wallet">(
    "browse",
  );
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Real session from better-auth
  const { data: session, isPending: isSessionLoading } = useSession();

  // Wallet summary from the new wallet system
  const [walletSummary, setWalletSummary] = useState<WalletSummary | null>(null);

  useEffect(() => {
    if (session?.user) {
      api.wallet
        .getSummary()
        .then((data) => setWalletSummary(data))
        .catch(console.error);
    }
  }, [session]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isSessionLoading && !session?.user) {
      navigate({ to: "/login" });
    }
  }, [session, isSessionLoading, navigate]);

  useEffect(() => {
    if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      setIsDarkMode(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
    if (!isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const handleLogout = async () => {
    await signOut();
    toast({ title: "Logged out", description: "See you next time!" });
    navigate({ to: "/" });
  };

  // Show loading state while checking session
  if (isSessionLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-slate-950 dark:to-slate-900">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session?.user) {
    return null;
  }

  const currentUser = {
    name: session.user.name || "User",
    email: session.user.email || "",
    balance: walletSummary?.balance ?? 0,
    totalCredited: walletSummary?.totalCredited ?? 0,
    totalDebited: walletSummary?.totalDebited ?? 0,
    lastTransactionAt: walletSummary?.lastTransactionAt ?? null,
    bio: "Bio here", // TODO: fetch profile
    avatar: session.user.image || "https://github.com/shadcn.png",
    totalCalls: 0,
    totalHours: 0,
    memberSince: "Jan 2024",
    id: session.user.id,
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-slate-950 dark:to-slate-900 flex flex-col font-sans text-slate-900 dark:text-slate-50 transition-colors duration-300 overflow-x-hidden">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl border-b border-gray-200 dark:border-slate-800 px-4 md:px-8 py-4 flex items-center justify-between shadow-sm">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="w-12 h-12 bg-gradient-to-br from-primary to-purple-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-primary/30 transition-transform group-hover:scale-105 active:scale-95">
            <Heart className="w-6 h-6 fill-current" />
          </div>
          <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white hidden md:block">
            RealTalk
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center p-2 bg-gray-100/80 dark:bg-slate-800/50 rounded-2xl border border-gray-200/50 dark:border-slate-700/50 shadow-inner">
          <NavButton
            active={activeTab === "browse"}
            onClick={() => setActiveTab("browse")}
            icon={Search}
            label="Browse"
          />
          <NavButton
            active={activeTab === "wallet"}
            onClick={() => setActiveTab("wallet")}
            icon={Wallet}
            label="Wallet"
          />
          <NavButton
            active={activeTab === "profile"}
            onClick={() => setActiveTab("profile")}
            icon={User}
            label="Profile"
          />
        </nav>

        <div className="flex items-center gap-3 md:gap-5">
          <button
            onClick={toggleDarkMode}
            className="w-11 h-11 rounded-xl bg-transparent flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 transition-all"
          >
            {isDarkMode ? (
              <Sun className="w-6 h-6" />
            ) : (
              <Moon className="w-6 h-6" />
            )}
          </button>

          <div className="hidden md:flex flex-col items-end mr-2">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              Credits
            </span>
            <span className="font-bold text-lg text-slate-900 dark:text-white">
              {currentUser.balance.toLocaleString("en-IN")}
            </span>
          </div>

          <button className="relative w-11 h-11 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white active:scale-95 transition-all shadow-sm">
            <Bell className="w-5 h-5" />
            <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-primary rounded-full border-2 border-white dark:border-slate-800"></span>
          </button>
          <button
            onClick={handleLogout}
            className="hidden md:flex w-11 h-11 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 items-center justify-center text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-100 dark:hover:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-950/20 transition-all"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 container mx-auto px-4 md:px-8 py-8 md:py-12 max-w-6xl mb-24 md:mb-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            {activeTab === "browse" && <BrowseTab />}
            {activeTab === "wallet" && <WalletTab user={currentUser} />}
            {activeTab === "profile" && <ProfileTab user={currentUser} />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Navigation (Floating Dock) */}
      <div className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-auto">
        <nav className="bg-[#121212]/90 dark:bg-[#121212]/90 backdrop-blur-2xl border border-white/10 px-6 py-3 rounded-full shadow-2xl shadow-black/50 flex items-center gap-6 ring-1 ring-white/5">
          <MobileNavButton
            active={activeTab === "browse"}
            onClick={() => setActiveTab("browse")}
            icon={Search}
          />
          <MobileNavButton
            active={activeTab === "wallet"}
            onClick={() => setActiveTab("wallet")}
            icon={Wallet}
          />
          <MobileNavButton
            active={activeTab === "profile"}
            onClick={() => setActiveTab("profile")}
            icon={User}
          />
          <div className="w-px h-6 bg-white/10"></div>
          <button
            onClick={handleLogout}
            className="flex items-center justify-center w-10 h-10 text-gray-500 hover:text-white transition-colors rounded-full active:bg-white/10"
          >
            <LogOut className="w-5 h-5 strokeWidth={2}" />
          </button>
        </nav>
      </div>
    </div>
  );
}

// --- Sub Components ---

function NavButton({ active, onClick, icon: Icon, label }: any) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-300 relative",
        active
          ? "text-slate-900 dark:text-white"
          : "text-gray-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white",
      )}
    >
      {active && (
        <motion.div
          layoutId="desktop-nav"
          className="absolute inset-0 bg-white dark:bg-slate-700 rounded-xl shadow-sm"
          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
        />
      )}
      <span className="relative z-10 flex items-center gap-2">
        <Icon
          className={cn("w-4 h-4", active ? "text-primary" : "currentColor")}
        />
        {label}
      </span>
    </button>
  );
}

function MobileNavButton({ active, onClick, icon: Icon }: any) {
  return (
    <button
      onClick={onClick}
      className="relative flex items-center justify-center w-12 h-12"
    >
      {active && (
        <motion.div
          layoutId="mobile-nav"
          className="absolute inset-0 bg-primary rounded-full shadow-[0_0_15px_rgba(255,0,128,0.5)] z-0"
          transition={{ type: "spring", bounce: 0.25, duration: 0.5 }}
        />
      )}
      <div className="relative z-10 flex items-center justify-center">
        <Icon
          className={cn(
            "w-6 h-6 transition-all duration-300",
            active ? "text-white scale-105" : "text-gray-400",
          )}
          strokeWidth={active ? 2.5 : 2}
        />
      </div>
    </button>
  );
}

function BrowseTab() {
  const [companions, setCompanions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const fetchCompanions = async () => {
      try {
        setLoading(true);
        // Pass search as filter if needed, backend currently doesn't search by name but supports gender/lang
        const data = await api.companions.search({});
        setCompanions(data);
      } catch (error) {
        console.error("Failed to fetch companions", error);
      } finally {
        setLoading(false);
      }
    };
    fetchCompanions();
  }, []);

  return (
    <div className="space-y-8 md:space-y-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-8">
        <div>
          <motion.h1
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-4xl md:text-6xl font-bold text-slate-900 dark:text-white tracking-tight mb-4"
          >
            Find your person
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="text-gray-500 dark:text-gray-400 text-lg md:text-xl max-w-2xl"
          >
            Connect with verified companions instantly. Find someone who shares
            your interests and start a meaningful conversation.
          </motion.p>
        </div>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="w-full md:w-auto relative"
        >
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full md:w-96 pl-12 h-16 rounded-2xl border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm focus-visible:ring-primary/30 focus-visible:border-primary transition-all text-base"
            placeholder="Search by interest, name, or tag..."
          />
        </motion.div>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-10 pb-4">
          {companions.map((companion, i) => (
            <motion.div
              key={companion.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="group"
            >
              <div className="bg-white dark:bg-[#111] rounded-3xl p-6 border border-gray-100 dark:border-white/5 shadow-sm hover:shadow-xl hover:border-gray-200 dark:hover:border-white/10 transition-all duration-300">
                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-gray-100 dark:bg-slate-800 mb-6">
                  <img
                    src={
                      companion.image ||
                      `https://i.pravatar.cc/300?u=${companion.id}`
                    }
                    alt={companion.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />

                  <div className="absolute top-4 right-4 flex gap-2">
                    <div className="bg-white/90 dark:bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 shadow-sm text-slate-900 dark:text-white border border-white/20">
                      <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />{" "}
                      {companion.rating || 5.0}
                    </div>
                  </div>

                  <div className="absolute bottom-4 left-4 right-4 flex justify-between items-end">
                    {companion.isOnline ? (
                      <span className="bg-green-500/90 backdrop-blur-md text-white px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-sm border border-white/10">
                        <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>{" "}
                        Online
                      </span>
                    ) : (
                      <span className="bg-black/60 backdrop-blur-md text-white px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-sm border border-white/10">
                        Offline
                      </span>
                    )}
                  </div>
                </div>

                <div className="px-2 pb-2">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                        {companion.name}
                        {/* Age not in updated schema explicitly but in DOB. keeping simple. */}
                      </h3>
                      <div className="flex flex-wrap gap-2 mt-3">
                        {companion.tags?.map((tag: string) => (
                          <span
                            key={tag}
                            className="text-xs font-semibold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-white/5 px-3 py-1.5 rounded-full"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-8 line-clamp-2">
                    {companion.bio}
                  </p>

                  <div className="grid grid-cols-2 gap-4">
                    <button className="flex flex-col items-center justify-center h-16 rounded-2xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold transition-all active:scale-[0.98]">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <Phone className="w-4 h-4" />
                        <span>Voice</span>
                      </div>
                      <span className="text-xs text-indigo-100 font-medium">
                        ₹{companion.priceVoice || 0}/min
                      </span>
                    </button>
                    <button className="flex flex-col items-center justify-center h-16 rounded-2xl bg-primary hover:bg-primary/90 text-white font-bold transition-all active:scale-[0.98]">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <Video className="w-4 h-4" />
                        <span>Video</span>
                      </div>
                      <span className="text-xs text-white/80 font-medium">
                        ₹{companion.priceVideo || 0}/min
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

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

      // Step 1: Create order
      const order = await api.wallet.createOrder(Number(amount));

      // Step 2: Simulate payment (mock gateway)
      await new Promise((resolve) => setTimeout(resolve, 800));

      // Step 3: Verify payment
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
    } catch (_error) {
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
    <div className="max-w-4xl mx-auto space-y-8 md:space-y-12">
      <div>
        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white tracking-tight mb-4"
        >
          Wallet
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-gray-500 dark:text-gray-400 text-lg md:text-xl"
        >
          Manage your credits and view transaction history.
        </motion.p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 md:gap-12">
        {/* Left Column: Balance Card & Stats */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-6"
        >
          {/* Balance Card */}
          <div className="relative group perspective-1000">
            <div className="relative bg-gradient-to-br from-slate-900 to-slate-800 dark:from-slate-800 dark:to-slate-900 text-white p-8 md:p-10 rounded-3xl shadow-2xl shadow-primary/20 overflow-hidden">
              <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary rounded-full blur-[80px] opacity-40 animate-pulse"></div>
              <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-purple-600 rounded-full blur-[80px] opacity-30 animate-pulse delay-1000"></div>

              <div className="relative z-10 flex flex-col h-full justify-between min-h-[240px]">
                <div className="flex justify-between items-start">
                  <div className="p-4 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10">
                    <Wallet className="w-7 h-7 text-white" />
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 text-primary-foreground">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></div>
                    Active
                  </div>
                </div>

                <div className="mt-10">
                  <span className="block text-sm font-medium text-gray-300 mb-2">
                    Available Balance
                  </span>
                  <span className="block text-6xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400">
                    {user.balance.toLocaleString("en-IN")}
                  </span>
                  <span className="text-sm text-gray-400 mt-1">credits</span>
                </div>

                <div className="mt-10 flex justify-between items-center text-sm text-gray-400">
                  <span>
                    Last activity:{" "}
                    {user.lastTransactionAt
                      ? new Date(user.lastTransactionAt).toLocaleDateString(
                          "en-IN",
                          { day: "numeric", month: "short" },
                        )
                      : "No activity yet"}
                  </span>
                  <CreditCard className="w-5 h-5 opacity-70" />
                </div>
              </div>
            </div>
          </div>

          {/* Wallet Stats Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm flex flex-col justify-center gap-2">
              <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-wider">
                <Plus className="w-4 h-4 text-green-500" /> Total Added
              </div>
              <span className="text-3xl font-bold text-green-600">
                {user.totalCredited.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm flex flex-col justify-center gap-2">
              <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-wider">
                <Phone className="w-4 h-4 text-red-500" /> Total Spent
              </div>
              <span className="text-3xl font-bold text-red-500">
                {user.totalDebited.toLocaleString("en-IN")}
              </span>
            </div>
          </div>
        </motion.div>

        {/* Right Column: Add Credits */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-white dark:bg-slate-900 p-8 md:p-10 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm h-fit"
        >
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-8 flex items-center gap-2">
            Add Credits
          </h3>

          <div className="grid grid-cols-3 gap-4 mb-8">
            {[100, 500, 1000].map((val) => (
              <button
                key={val}
                onClick={() => setAmount(val.toString())}
                disabled={loading}
                className="py-4 rounded-2xl border border-gray-200 dark:border-slate-700 font-bold text-gray-600 dark:text-gray-400 hover:border-primary hover:text-primary dark:hover:text-primary hover:bg-primary/5 transition-all focus:ring-2 focus:ring-primary focus:ring-offset-2 active:scale-95 disabled:opacity-50"
              >
                ₹{val}
              </button>
            ))}
          </div>

          <div className="space-y-6">
            <div className="space-y-3">
              <Label
                htmlFor="custom-amount"
                className="font-semibold text-gray-700 dark:text-gray-300 ml-1 text-lg"
              >
                Custom Amount
              </Label>
              <div className="relative group">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-xl text-gray-400 group-focus-within:text-primary transition-colors">
                  ₹
                </span>
                <Input
                  id="custom-amount"
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={loading}
                  className="pl-10 h-16 text-xl font-bold rounded-2xl border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 transition-all shadow-none"
                  placeholder="0"
                />
              </div>
              <p className="text-xs text-muted-foreground ml-1">
                1 INR = 1 Credit · Min ₹50 · Max ₹50,000
              </p>
            </div>

            <button
              onClick={handleAddMoney}
              disabled={loading || !amount || Number(amount) <= 0}
              className="w-full h-16 rounded-2xl bg-primary text-white font-bold text-xl hover:bg-primary/90 shadow-lg shadow-primary/25 transition-all hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Plus className="w-6 h-6" />
              )}
              {loading ? "Processing..." : "Add Credits"}
            </button>

            <div className="flex items-center justify-center gap-2 text-sm text-gray-400">
              <ShieldCheck className="w-4 h-4" />
              <span>Secure payment processing</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Transaction History */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm"
      >
        <TransactionHistory pageSize={10} showFilters={true} />
      </motion.div>
    </div>
  );
}

function ProfileTab({ user }: { user: UserData }) {
  const [bio, setBio] = useState(user.bio);
  const { toast } = useToast();

  const handleSave = () => {
    toast({
      title: "Profile Updated",
      description: "Your changes have been saved.",
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 md:space-y-12">
      <div>
        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white tracking-tight mb-4"
        >
          Profile
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-gray-500 dark:text-gray-400 text-lg md:text-xl"
        >
          Manage your personal information and preferences.
        </motion.p>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 md:p-10 border border-gray-100 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col md:flex-row gap-8">
          <div className="flex-shrink-0">
            <div className="relative">
              <div className="w-32 h-32 rounded-2xl overflow-hidden border-4 border-gray-100 dark:border-slate-800 shadow-sm">
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <button className="absolute bottom-2 right-2 w-10 h-10 bg-primary rounded-full flex items-center justify-center text-white shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all">
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-6">
            <div className="space-y-2">
              <Label
                htmlFor="name"
                className="font-semibold text-gray-700 dark:text-gray-300 text-lg"
              >
                Full Name
              </Label>
              <Input
                id="name"
                value={user.name}
                readOnly
                className="h-14 text-lg rounded-2xl border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800"
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="email"
                className="font-semibold text-gray-700 dark:text-gray-300 text-lg"
              >
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                value={user.email}
                readOnly
                className="h-14 text-lg rounded-2xl border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800"
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="bio"
                className="font-semibold text-gray-700 dark:text-gray-300 text-lg"
              >
                Bio
              </Label>
              <Textarea
                id="bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell us a little about yourself..."
                className="min-h-[120px] text-lg rounded-2xl border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800"
              />
            </div>

            <div className="pt-4">
              <button
                onClick={handleSave}
                className="w-full md:w-auto h-14 px-8 rounded-2xl bg-primary text-white font-bold text-lg hover:bg-primary/90 shadow-lg shadow-primary/25 transition-all hover:scale-[1.01] active:scale-[0.99]"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
