import { useState, useEffect } from "react";
import { useNavigate, Outlet, useLocation } from "@tanstack/react-router";
import { useSession, signOut } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { getAdminBasePath, isAdminSubdomain } from "@/lib/subdomain";
import { NOINDEX_NOFOLLOW_ROBOTS, useSeo } from "@/lib/seo";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  DollarSign,
  ShieldCheck,
  Activity,
  Settings,
  LogOut,
  Wallet,
  Menu,
  X,
  ChevronRight,
  Flag,
  Send,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const base = getAdminBasePath();

const navItems = [
  {
    path: `${base}` || "/",
    label: "Overview",
    icon: LayoutDashboard,
    exact: true,
  },
  { path: `${base}/users`, label: "Users", icon: Users },
  { path: `${base}/companions`, label: "Companions", icon: UserCheck },
  { path: `${base}/revenue`, label: "Revenue", icon: DollarSign },
  { path: `${base}/verification`, label: "Verification", icon: ShieldCheck },
  { path: `${base}/reports`, label: "Reports", icon: Flag },
  { path: `${base}/monitoring`, label: "Monitoring", icon: Activity },
  { path: `${base}/push-notifications`, label: "Push", icon: Send },
  { path: `${base}/payouts`, label: "Payouts", icon: Wallet },
  { path: `${base}/settings`, label: "Settings", icon: Settings },
];

export default function AdminLayout({
  children,
}: {
  children?: React.ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { data: session, isPending: isSessionLoading } = useSession();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // The admin panel — on the main domain and on admin.talkbuddys.com — must
  // never appear in search results.
  useSeo({
    title: "TalkBuddys Admin",
    description: "Internal TalkBuddys administration panel.",
    path: "/admin",
    robots: NOINDEX_NOFOLLOW_ROBOTS,
  });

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
        if (isAdminSubdomain()) {
          window.location.href = "https://talkbuddys.com/dashboard";
        } else {
          navigate({ to: "/dashboard" });
        }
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
        <div className="w-8 h-8 border-4 border-zinc-300 border-t-zinc-900 rounded-full animate-spin" />
      </div>
    );
  }

  const isActive = (path: string, exact?: boolean) => {
    if (exact) return location.pathname === path;
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 flex font-sans text-zinc-900 dark:text-zinc-50">
      {/* Sidebar */}
      <aside
        className={cn(
          "bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 flex flex-col fixed h-full z-20 transition-all duration-300",
          sidebarOpen ? "w-64" : "w-16",
        )}
      >
        {/* Logo */}
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          {sidebarOpen && (
            <div className="flex items-center gap-2 font-bold text-lg">
              <ShieldCheck className="w-5 h-5 text-red-600" />
              <span>Admin Panel</span>
            </div>
          )}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            {sidebarOpen ? (
              <X className="w-4 h-4" />
            ) : (
              <Menu className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.path}
              onClick={() => navigate({ to: item.path })}
              className={cn(
                "flex items-center gap-3 w-full rounded-lg transition-all text-left",
                sidebarOpen ? "px-3 py-2.5" : "px-2 py-2.5 justify-center",
                isActive(item.path, item.exact)
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-black"
                  : "hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400",
              )}
              title={!sidebarOpen ? item.label : undefined}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {sidebarOpen && (
                <span className="text-sm font-medium">{item.label}</span>
              )}
            </button>
          ))}
        </nav>

        {/* User info + Logout */}
        <div className="p-2 border-t border-zinc-200 dark:border-zinc-800">
          {sidebarOpen && (
            <div className="px-3 py-2 mb-1">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
                {session.user.name}
              </p>
              <p className="text-xs text-zinc-400 dark:text-zinc-500 truncate">
                {session.user.email}
              </p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className={cn(
              "flex items-center gap-3 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 transition-colors w-full",
              sidebarOpen ? "px-3 py-2.5" : "px-2 py-2.5 justify-center",
            )}
            title={!sidebarOpen ? "Log Out" : undefined}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {sidebarOpen && (
              <span className="text-sm font-medium">Log Out</span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main
        className={cn(
          "flex-1 transition-all duration-300",
          sidebarOpen ? "ml-64" : "ml-16",
        )}
      >
        <div className="p-6 max-w-[1400px] mx-auto">{children}</div>
      </main>
    </div>
  );
}
