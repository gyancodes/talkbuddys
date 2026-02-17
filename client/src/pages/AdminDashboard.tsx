import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession, signOut } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import {
  Loader2,
  Users,
  ShieldCheck,
  LogOut,
  LayoutDashboard,
  CheckCircle,
  XCircle,
  AlertCircle,
  DollarSign,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<
    "overview" | "verifications" | "users"
  >("overview");
  const { data: session, isPending: isSessionLoading } = useSession();

  // Auth Guard
  useEffect(() => {
    if (!isSessionLoading) {
      if (!session?.user) {
        navigate({ to: "/login" });
        return;
      }
      if ((session.user as any).role !== "admin") {
        toast({
          title: "Access Denied",
          description: "Admin privileges required.",
          variant: "destructive",
        });
        navigate({ to: "/dashboard" });
      }
    }
  }, [session, isSessionLoading, navigate, toast]);

  const handleLogout = async () => {
    await signOut();
    navigate({ to: "/" });
  };

  if (
    isSessionLoading ||
    !session?.user ||
    (session.user as any).role !== "admin"
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 flex font-sans text-zinc-900 dark:text-zinc-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 flex flex-col fixed h-full z-10">
        <div className="p-6 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 font-bold text-xl">
            <ShieldCheck className="w-6 h-6 text-red-600" />
            <span>Admin</span>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-2">
          <SidebarItem
            icon={LayoutDashboard}
            label="Overview"
            active={activeTab === "overview"}
            onClick={() => setActiveTab("overview")}
          />
          <SidebarItem
            icon={CheckCircle}
            label="Verifications"
            active={activeTab === "verifications"}
            onClick={() => setActiveTab("verifications")}
          />
          <SidebarItem
            icon={Users}
            label="Users"
            active={activeTab === "users"}
            onClick={() => setActiveTab("users")}
          />
        </nav>
        <div className="p-4 border-t border-zinc-200 dark:border-zinc-800">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 p-3 rounded-xl hover:bg-red-50 hover:text-red-600 transition-colors w-full"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">Log Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 flex-1 p-8">
        <h1 className="text-3xl font-bold mb-8 capitalize">{activeTab}</h1>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === "overview" && <OverviewTab />}
            {activeTab === "verifications" && <VerificationsTab />}
            {activeTab === "users" && <UsersTab />}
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
        "flex items-center gap-3 px-4 py-3 rounded-xl w-full transition-all text-left",
        active
          ? "bg-zinc-900 text-white dark:bg-white dark:text-black"
          : "hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400",
      )}
    >
      <Icon className="w-5 h-5" />
      <span className="font-medium">{label}</span>
    </button>
  );
}

function OverviewTab() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Users</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">1,234</div>
          <p className="text-xs text-muted-foreground">
            +20.1% from last month
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Pending Verifications
          </CardTitle>
          <AlertCircle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">12</div>
          <p className="text-xs text-muted-foreground">Requires attention</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">$45,231.89</div>
          <p className="text-xs text-muted-foreground">+15% from last month</p>
        </CardContent>
      </Card>
    </div>
  );
}

function VerificationsTab() {
  const [verifications, setVerifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchVerifications = async () => {
    try {
      setLoading(true);
      const data = await api.admin.getVerifications();
      setVerifications(data);
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: "Failed to fetch verifications",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVerifications();
  }, []);

  const handleVerify = async (
    userId: string,
    status: "approved" | "rejected",
  ) => {
    try {
      await api.admin.verifyUser(userId, status);
      toast({ title: "Success", description: `User ${status}.` });
      fetchVerifications(); // Refresh list
    } catch (error) {
      toast({
        title: "Error",
        description: "Action failed",
        variant: "destructive",
      });
    }
  };

  if (loading) return <Loader2 className="animate-spin" />;

  return (
    <div className="space-y-4">
      {verifications.length === 0 ? (
        <div className="text-center py-10 text-zinc-500">
          No pending verifications.
        </div>
      ) : (
        verifications.map((v) => (
          <Card key={v.userId} className="overflow-hidden">
            <div className="flex md:flex-row flex-col p-6 gap-6">
              <div className="flex-shrink-0">
                <img
                  src={v.image || "https://github.com/shadcn.png"}
                  alt={v.name}
                  className="w-24 h-24 rounded-xl object-cover"
                />
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-xl font-bold">{v.name}</h3>
                    <p className="text-zinc-500">{v.email}</p>
                  </div>
                  <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-bold">
                    Pending
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm mt-4">
                  <div>
                    <span className="font-semibold text-zinc-500">DOB:</span>{" "}
                    {new Date(v.dob).toLocaleDateString()}
                  </div>
                  <div>
                    <span className="font-semibold text-zinc-500">
                      Address:
                    </span>{" "}
                    {v.address}
                  </div>
                  {/* Add link to documents if implemented */}
                </div>
              </div>
              <div className="flex flex-col justify-center gap-3 min-w-[140px]">
                <Button
                  onClick={() => handleVerify(v.userId, "approved")}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="w-4 h-4 mr-2" /> Approve
                </Button>
                <Button
                  onClick={() => handleVerify(v.userId, "rejected")}
                  variant="destructive"
                >
                  <XCircle className="w-4 h-4 mr-2" /> Reject
                </Button>
              </div>
            </div>
          </Card>
        ))
      )}
    </div>
  );
}

function UsersTab() {
  return (
    <div className="text-zinc-500 italic">User management coming soon...</div>
  );
}
