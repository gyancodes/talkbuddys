import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import {
  Users,
  UserCheck,
  Phone,
  DollarSign,
  Clock,
  TrendingUp,
  Activity,
  Loader2,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface KeyMetrics {
  totalUsers: number;
  activeUsers: number;
  totalCompanions: number;
  onlineCompanions: number;
  totalSessions: number;
  activeSessions: number;
  avgSessionDuration: number;
  totalRevenue: number;
}

export default function AdminOverview() {
  const [metrics, setMetrics] = useState<KeyMetrics | null>(null);
  const [registrations, setRegistrations] = useState(0);
  const [revenueTotal, setRevenueTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [metricsData, growthData, revData] = await Promise.all([
          api.admin.analytics.getMetrics(),
          api.admin.analytics.getUserGrowth("day", 14),
          api.admin.analytics.getRevenue(14),
        ]);
        setMetrics(metricsData);
        setRegistrations(
          growthData.reduce((sum: number, d: any) => sum + (d.count || 0), 0),
        );
        setRevenueTotal(
          (revData.revenueOverTime || []).reduce(
            (sum: number, d: any) => sum + (d.revenue || 0),
            0,
          ),
        );
      } catch (error) {
        console.error("Failed to fetch admin overview data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  const metricCards = [
    {
      title: "Total Users",
      value: metrics?.totalUsers?.toLocaleString() || "0",
      subtitle: `${metrics?.activeUsers || 0} active`,
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-50 dark:bg-blue-950/30",
    },
    {
      title: "Companions",
      value: metrics?.totalCompanions?.toLocaleString() || "0",
      subtitle: `${metrics?.onlineCompanions || 0} online`,
      icon: UserCheck,
      color: "text-green-600",
      bg: "bg-green-50 dark:bg-green-950/30",
    },
    {
      title: "Total Sessions",
      value: metrics?.totalSessions?.toLocaleString() || "0",
      subtitle: `${metrics?.activeSessions || 0} active now`,
      icon: Phone,
      color: "text-purple-600",
      bg: "bg-purple-50 dark:bg-purple-950/30",
    },
    {
      title: "Total Revenue",
      value: `₹${(metrics?.totalRevenue || 0).toLocaleString()}`,
      subtitle: "All time",
      icon: DollarSign,
      color: "text-amber-600",
      bg: "bg-amber-50 dark:bg-amber-950/30",
    },
    {
      title: "Avg Session",
      value: formatDuration(metrics?.avgSessionDuration || 0),
      subtitle: "Duration",
      icon: Clock,
      color: "text-cyan-600",
      bg: "bg-cyan-50 dark:bg-cyan-950/30",
    },
    {
      title: "Active Sessions",
      value: metrics?.activeSessions?.toString() || "0",
      subtitle: "Right now",
      icon: Activity,
      color: "text-red-600",
      bg: "bg-red-50 dark:bg-red-950/30",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard Overview</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Welcome to the admin panel. Here's a summary of your platform.
        </p>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {metricCards.map((card) => (
          <Card key={card.title} className="border-zinc-200 dark:border-zinc-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {card.title}
                </span>
                <div className={`p-1.5 rounded-lg ${card.bg}`}>
                  <card.icon className={`w-3.5 h-3.5 ${card.color}`} />
                </div>
              </div>
              <div className="text-xl font-bold">{card.value}</div>
              <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
                {card.subtitle}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                Registrations (14 days)
              </span>
              <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/30">
                <TrendingUp className="w-4 h-4 text-blue-600" />
              </div>
            </div>
            <div className="text-3xl font-bold">
              {registrations.toLocaleString()}
            </div>
          </CardContent>
        </Card>
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                Revenue (14 days)
              </span>
              <div className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/30">
                <DollarSign className="w-4 h-4 text-amber-600" />
              </div>
            </div>
            <div className="text-3xl font-bold">
              ₹{revenueTotal.toLocaleString()}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins < 60) return `${mins}m ${secs}s`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m`;
}
