import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession, signOut } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Loader2,
  DollarSign,
  Clock,
  Users,
  LogOut,
  TrendingUp,
  Calendar,
  Video,
  Phone,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

// Mock Data for Companion Dashboard
const MOCK_EARNINGS = {
  today: 45,
  week: 320,
  month: 1250,
  balance: 145.5,
};

const MOCK_HISTORY = [
  {
    id: 1,
    user: "Alex",
    type: "voice",
    duration: "14m",
    earned: 14,
    time: "2 hours ago",
  },
  {
    id: 2,
    user: "Sarah",
    type: "video",
    duration: "32m",
    earned: 64,
    time: "5 hours ago",
  },
  {
    id: 3,
    user: "Mike",
    type: "voice",
    duration: "5m",
    earned: 5,
    time: "Yesterday",
  },
];

export default function CompanionDashboard() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<
    "overview" | "history" | "profile" | "payouts"
  >("overview");
  const { data: session, isPending: isSessionLoading } = useSession();
  const [isOnline, setIsOnline] = useState(false);
  const [realProfile, setRealProfile] = useState<any>(null);

  // Auth Guard & Fetch Profile
  useEffect(() => {
    if (!isSessionLoading) {
      if (!session?.user) {
        navigate({ to: "/login" });
        return;
      }

      if ((session.user as any).role !== "companion") {
        toast({
          title: "Access Denied",
          description: "Companion account required.",
          variant: "destructive",
        });
        navigate({ to: "/dashboard" });
        return;
      }

      // Fetch full profile including earnings
      fetch(
        `${import.meta.env.VITE_API_URL || "http://localhost:3001"}/api/users/me`,
        {
          credentials: "include",
        },
      )
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setRealProfile(data.data);
            setIsOnline(data.data.isOnline ?? false);
          }
        })
        .catch((err) => console.error("Failed to fetch profile", err));
    }
  }, [session, isSessionLoading, navigate, toast]);

  const handleLogout = async () => {
    await signOut();
    navigate({ to: "/" });
  };

  const toggleStatus = () => {
    setIsOnline(!isOnline);
    toast({
      title: !isOnline ? "You are Online" : "You are Offline",
      description: !isOnline
        ? "Users can now call you."
        : "You will not receive calls.",
      variant: !isOnline ? "default" : "destructive", // simple way to show difference
      className: !isOnline ? "bg-green-500 text-white border-none" : "",
    });
  };

  if (isSessionLoading || !session?.user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const user = session.user as any;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex font-sans text-zinc-900 dark:text-zinc-50 relative overflow-hidden">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-20 md:w-64 bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 z-50 flex flex-col items-center md:items-stretch py-6 px-0 md:px-4 transition-all">
        <div className="flex items-center gap-3 px-2 md:px-4 mb-10">
          <div className="w-10 h-10 bg-black text-white rounded-xl flex items-center justify-center font-black text-xl shadow-lg">
            C
          </div>
          <span className="text-xl font-bold tracking-tight hidden md:block">
            Studio
          </span>
        </div>

        <nav className="flex-1 space-y-2 w-full">
          <SidebarItem
            icon={TrendingUp}
            label="Overview"
            active={activeTab === "overview"}
            onClick={() => setActiveTab("overview")}
          />
          <SidebarItem
            icon={Clock}
            label="Call History"
            active={activeTab === "history"}
            onClick={() => setActiveTab("history")}
          />
          <SidebarItem
            icon={Users}
            label="Profile"
            active={activeTab === "profile"}
            onClick={() => setActiveTab("profile")}
          />
          <SidebarItem
            icon={DollarSign}
            label="Payouts"
            active={activeTab === "payouts"}
            onClick={() => setActiveTab("payouts")}
          />
        </nav>

        <div className="mt-auto px-2 md:px-4 space-y-4">
          <div className="hidden md:flex items-center gap-3 p-3 rounded-xl bg-zinc-100 dark:bg-zinc-800">
            <img
              src={user.image || "https://github.com/shadcn.png"}
              alt="Avatar"
              className="w-10 h-10 rounded-full object-cover bg-zinc-200"
            />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm truncate">{user.name}</p>
              <p className="text-xs text-zinc-500 truncate capitalize">
                {user.role}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 p-3 rounded-xl hover:bg-red-50 hover:text-red-600 transition-colors w-full"
          >
            <LogOut className="w-5 h-5 flex-shrink-0" />
            <span className="hidden md:block font-medium">Log Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 ml-20 md:ml-64 p-4 md:p-8 max-w-7xl mx-auto w-full">
        <header className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">
              Welcome back, {user.name}
            </h1>
            <p className="text-zinc-500">Here's what's happening today.</p>
          </div>
          <button
            onClick={toggleStatus}
            className={cn(
              "flex items-center gap-2 px-4 md:px-6 py-3 rounded-full font-bold transition-all shadow-lg active:scale-95",
              isOnline
                ? "bg-green-500 text-white hover:bg-green-600 shadow-green-200"
                : "bg-zinc-200 text-zinc-600 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-400",
            )}
          >
            <div
              className={cn(
                "w-3 h-3 rounded-full",
                isOnline ? "bg-white animate-pulse" : "bg-zinc-400",
              )}
            />
            {isOnline ? "You are Online" : "You are Offline"}
          </button>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === "overview" && <OverviewTab profile={realProfile} />}
            {activeTab === "history" && <HistoryTab />}
            {activeTab === "profile" && (
              <ProfileTab user={user} profile={realProfile} />
            )}
            {activeTab === "payouts" && <PayoutsTab />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

function SidebarItem({ icon: Icon, label, active, onClick }: any) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-3 md:px-4 py-3 rounded-xl w-full transition-all group",
        active
          ? "bg-black text-white shadow-lg shadow-zinc-200 dark:shadow-none"
          : "hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400",
      )}
    >
      <Icon
        className={cn(
          "w-5 h-5 flex-shrink-0 transition-colors",
          active
            ? "text-white"
            : "group-hover:text-black dark:group-hover:text-white",
        )}
      />
      <span
        className={cn("hidden md:block font-medium", active ? "font-bold" : "")}
      >
        {label}
      </span>
    </button>
  );
}

function OverviewTab({ profile }: any) {
  const earnings = profile?.earnings || MOCK_EARNINGS.today; // Use total earnings as today for MVP or 0
  const balance = profile?.earnings || MOCK_EARNINGS.balance; // Earnings vs Balance distinction?

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          title="Total Earnings"
          value={`$${earnings}`}
          icon={DollarSign}
          trend="+12%"
        />
        <StatCard title="Total Calls" value="8" icon={Phone} trend="+3" />
        <StatCard
          title="Online Hours"
          value="4.5h"
          icon={Clock}
          trend="Target: 6h"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <h3 className="font-bold text-lg mb-4">Recent Activity</h3>
          <div className="space-y-4">
            {MOCK_HISTORY.map((call) => (
              <div
                key={call.id}
                className="flex items-center justify-between p-3 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center bg-opacity-10",
                      call.type === "video"
                        ? "bg-purple-500 text-purple-600"
                        : "bg-blue-500 text-blue-600",
                    )}
                  >
                    {call.type === "video" ? (
                      <Video className="w-5 h-5" />
                    ) : (
                      <Phone className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <p className="font-bold">{call.user}</p>
                    <p className="text-xs text-zinc-500">{call.time}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-green-600">+${call.earned}</p>
                  <p className="text-xs text-zinc-500">{call.duration}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gradient-to-br from-indigo-600 to-purple-600 p-6 rounded-3xl shadow-xl text-white flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-lg opacity-80">Current Balance</h3>
            <p className="text-4xl font-black mt-2">
              ${Number(balance).toFixed(2)}
            </p>
          </div>
          <div>
            <p className="text-sm opacity-80 mb-4">
              Next payout scheduled for Friday
            </p>
            <button className="w-full py-3 bg-white/20 backdrop-blur-md rounded-xl font-bold hover:bg-white/30 transition-colors">
              Withdraw Funds
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, trend }: any) {
  return (
    <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all">
      <div className="flex justify-between items-start mb-4">
        <div className="p-3 bg-zinc-100 dark:bg-zinc-800 rounded-2xl">
          <Icon className="w-6 h-6 text-zinc-700 dark:text-zinc-300" />
        </div>
        {trend && (
          <span className="text-xs font-bold px-2 py-1 bg-green-100 text-green-700 rounded-full">
            {trend}
          </span>
        )}
      </div>
      <h3 className="text-zinc-500 font-medium text-sm">{title}</h3>
      <p className="text-3xl font-black mt-1">{value}</p>
    </div>
  );
}

function HistoryTab() {
  return (
    <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden">
      <table className="w-full text-left">
        <thead className="bg-zinc-50 dark:bg-zinc-800/50">
          <tr>
            <th className="p-4 md:p-6 font-bold text-sm text-zinc-500">User</th>
            <th className="p-4 md:p-6 font-bold text-sm text-zinc-500">Type</th>
            <th className="p-4 md:p-6 font-bold text-sm text-zinc-500">Date</th>
            <th className="p-4 md:p-6 font-bold text-sm text-zinc-500">
              Duration
            </th>
            <th className="p-4 md:p-6 font-bold text-sm text-zinc-500 text-right">
              Earned
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {MOCK_HISTORY.map((call) => (
            <tr
              key={call.id}
              className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
            >
              <td className="p-4 md:p-6 font-bold">{call.user}</td>
              <td className="p-4 md:p-6 capitalize flex items-center gap-2">
                {call.type === "video" ? (
                  <Video className="w-4 h-4 text-purple-500" />
                ) : (
                  <Phone className="w-4 h-4 text-blue-500" />
                )}
                {call.type}
              </td>
              <td className="p-4 md:p-6 text-zinc-500">{call.time}</td>
              <td className="p-4 md:p-6">{call.duration}</td>
              <td className="p-4 md:p-6 font-bold text-green-600 text-right">
                +${call.earned}
              </td>
            </tr>
          ))}
          {[1, 2, 3].map((i) => (
            <tr
              key={i + 10}
              className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
            >
              <td className="p-4 md:p-6 font-bold">Anonymous User</td>
              <td className="p-4 md:p-6 capitalize flex items-center gap-2">
                <Phone className="w-4 h-4 text-blue-500" /> Voice
              </td>
              <td className="p-4 md:p-6 text-zinc-500">3 days ago</td>
              <td className="p-4 md:p-6">21m</td>
              <td className="p-4 md:p-6 font-bold text-green-600 text-right">
                +$21
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProfileTab({ user, profile }: any) {
  const { toast } = useToast();
  // Default prices or fetch from user
  const [priceVoice, setPriceVoice] = useState(profile?.priceVoice || 1);
  const [priceVideo, setPriceVideo] = useState(profile?.priceVideo || 2);
  const [bio, setBio] = useState(profile?.bio || "I'm a great listener!");

  const handleSave = async () => {
    try {
      await api.user.updateProfile({
        priceVoice,
        priceVideo,
        bio,
        // Add other fields like tags if implemented
      });
      toast({
        title: "Profile Updated",
        description: "Your rates and bio have been updated.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update profile.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="max-w-2xl bg-white dark:bg-zinc-900 rounded-3xl p-8 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-8">
      <div>
        <h3 className="text-xl font-bold mb-6">Edit Profile & Rates</h3>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="space-y-2">
            <Label className="font-bold">Voice Rate ($/min)</Label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-zinc-400">
                $
              </span>
              <Input
                type="number"
                value={priceVoice}
                onChange={(e) => setPriceVoice(Number(e.target.value))}
                className="pl-8 h-12 text-lg rounded-xl"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label className="font-bold">Video Rate ($/min)</Label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-zinc-400">
                $
              </span>
              <Input
                type="number"
                value={priceVideo}
                onChange={(e) => setPriceVideo(Number(e.target.value))}
                className="pl-8 h-12 text-lg rounded-xl"
              />
            </div>
          </div>
        </div>

        <div className="space-y-2 mb-8">
          <Label className="font-bold">About Me</Label>
          <Textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="min-h-[150px] rounded-xl text-base p-4"
          />
          <p className="text-xs text-zinc-400 text-right">0/500 characters</p>
        </div>

        <div className="space-y-2 mb-8">
          <Label className="font-bold">Tags / Interests</Label>
          <div className="flex flex-wrap gap-2">
            {["Gaming", "Therapy", "Music", "Tech", "Advice"].map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 bg-zinc-100 dark:bg-zinc-800 rounded-full text-sm font-medium flex items-center gap-2 cursor-pointer hover:bg-zinc-200"
              >
                {tag} <XCircle className="w-3 h-3 opacity-50" />
              </span>
            ))}
            <button className="px-3 py-1 border border-dashed border-zinc-300 rounded-full text-sm text-zinc-500 hover:border-black hover:text-black transition-colors">
              + Add Tag
            </button>
          </div>
        </div>

        <button
          onClick={handleSave}
          className="w-full py-4 bg-black text-white rounded-xl font-bold hover:bg-zinc-800 transition-colors shadow-lg shadow-zinc-200 dark:shadow-none"
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}

function PayoutsTab() {
  return (
    <div className="space-y-6">
      <div className="bg-green-50 dark:bg-green-950/20 p-6 rounded-3xl border border-green-100 dark:border-green-900/30 flex items-start gap-4">
        <CheckCircle className="w-6 h-6 text-green-600 mt-1" />
        <div>
          <h3 className="font-bold text-green-800 dark:text-green-400">
            Account Verified
          </h3>
          <p className="text-sm text-green-600/80 mt-1">
            Your payout method (Stripe) is active and ready to receive funds.
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-3xl p-8 border border-zinc-200 dark:border-zinc-800 shadow-sm">
        <h3 className="font-bold text-xl mb-6">Payout History</h3>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex justify-between items-center py-4 border-b border-zinc-100 last:border-0"
            >
              <div>
                <p className="font-bold">Payout to Bank ****4242</p>
                <p className="text-xs text-zinc-500">Feb {10 + i}, 2024</p>
              </div>
              <span className="font-mono font-bold text-zinc-600">$450.00</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
