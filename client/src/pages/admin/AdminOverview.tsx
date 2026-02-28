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
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";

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
  const [userGrowth, setUserGrowth] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<any[]>([]);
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
        setUserGrowth(growthData);
        setRevenueData(revData.revenueOverTime || []);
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

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Growth Chart */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              User Registrations (14 days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={userGrowth}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-800" />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 11 }}
                    className="text-zinc-500"
                    tickFormatter={(v) => v?.slice(-5) || v}
                  />
                  <YAxis tick={{ fontSize: 11 }} className="text-zinc-500" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-zinc-900, #18181b)",
                      border: "1px solid var(--color-zinc-700, #3f3f46)",
                      borderRadius: "8px",
                      color: "#fff",
                      fontSize: "12px",
                    }}
                    formatter={(value: unknown) => [`₹${Number(value ?? 0).toLocaleString()}`, "Revenue"] as any}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#3b82f6"
                    fill="#3b82f6"
                    fillOpacity={0.1}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Revenue Chart */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-amber-600" />
              Revenue (14 days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-800" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11 }}
                    className="text-zinc-500"
                    tickFormatter={(v) => v?.slice(-5) || v}
                  />
                  <YAxis tick={{ fontSize: 11 }} className="text-zinc-500" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-zinc-900, #18181b)",
                      border: "1px solid var(--color-zinc-700, #3f3f46)",
                      borderRadius: "8px",
                      color: "#fff",
                      fontSize: "12px",
                    }}
                    formatter={(value: unknown) => [`₹${Number(value ?? 0).toLocaleString()}`, "Revenue"] as any}
                  />
                  <Bar dataKey="revenue" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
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
