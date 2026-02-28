import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import {
  Users,
  Phone,
  DollarSign,
  Globe,
  Trophy,
  TrendingUp,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

export default function AnalyticsDashboard() {
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);
  const [userGrowth, setUserGrowth] = useState<any[]>([]);
  const [sessionData, setSessionData] = useState<any>(null);
  const [revenueData, setRevenueData] = useState<any>(null);
  const [geoData, setGeoData] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [retention, setRetention] = useState<any>(null);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        setLoading(true);
        const [growth, sessions, revenue, geo, leaders, ret] = await Promise.all([
          api.admin.analytics.getUserGrowth("day", days),
          api.admin.analytics.getSessions(days),
          api.admin.analytics.getRevenue(days),
          api.admin.analytics.getGeographic(),
          api.admin.analytics.getLeaderboard("rating", 10),
          api.admin.analytics.getRetention(days),
        ]);
        setUserGrowth(growth);
        setSessionData(sessions);
        setRevenueData(revenue);
        setGeoData(geo.slice(0, 10));
        setLeaderboard(leaders);
        setRetention(ret);
      } catch (error) {
        console.error("Failed to fetch analytics:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [days]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Analytics Dashboard</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Comprehensive platform analytics and insights.
          </p>
        </div>
        <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
          <SelectTrigger className="w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="14">Last 14 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Retention Cards */}
      {retention && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-zinc-200 dark:border-zinc-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-zinc-500">New Users</span>
                <Users className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-2xl font-bold">{retention.newUsers}</div>
              <p className="text-xs text-zinc-400 mt-1">In selected period</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200 dark:border-zinc-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-zinc-500">Active Users</span>
                <Phone className="w-4 h-4 text-green-600" />
              </div>
              <div className="text-2xl font-bold">{retention.activeSessionUsers}</div>
              <p className="text-xs text-zinc-400 mt-1">Had sessions</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200 dark:border-zinc-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-zinc-500">Paying Users</span>
                <DollarSign className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-bold">{retention.transactingUsers}</div>
              <p className="text-xs text-zinc-400 mt-1">Made transactions</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200 dark:border-zinc-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-zinc-500">Retention Rate</span>
                <TrendingUp className="w-4 h-4 text-purple-600" />
              </div>
              <div className="text-2xl font-bold">{retention.retentionRate?.toFixed(1)}%</div>
              <p className="text-xs text-zinc-400 mt-1">Active / Total</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Growth */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" /> User Growth
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={userGrowth}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-800" />
                  <XAxis dataKey="period" tick={{ fontSize: 10 }} tickFormatter={(v) => v?.slice(-5) || v} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#18181b", border: "1px solid #3f3f46", borderRadius: "8px", color: "#fff", fontSize: "12px" }} />
                  <Area type="monotone" dataKey="count" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.1} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Sessions Over Time */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Phone className="w-4 h-4 text-green-600" /> Sessions Over Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sessionData?.sessionsOverTime || []}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-800" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => v?.slice(-5) || v} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#18181b", border: "1px solid #3f3f46", borderRadius: "8px", color: "#fff", fontSize: "12px" }} />
                  <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Duration Distribution */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Session Duration Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sessionData?.durationDistribution || []}
                    dataKey="count"
                    nameKey="bucket"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, percent }) => `${name} ${(((percent ?? 0) * 100).toFixed(0))}%`}
                  >
                    {(sessionData?.durationDistribution || []).map((_: any, i: number) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Call Type Distribution */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Call Type Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sessionData?.callTypeDistribution || []}
                    dataKey="count"
                    nameKey="callType"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, percent }) => `${name} ${(((percent ?? 0) * 100).toFixed(0))}%`}
                  >
                    {(sessionData?.callTypeDistribution || []).map((_: any, i: number) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Geographic Distribution */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-600" /> Top Locations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {geoData.length === 0 ? (
                <p className="text-sm text-zinc-400 text-center py-8">No geographic data available.</p>
              ) : (
                geoData.map((g, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="text-zinc-600 dark:text-zinc-300">
                      {g.city ? `${g.city}, ` : ""}{g.country || "Unknown"}
                    </span>
                    <span className="font-medium">{g.count}</span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Leaderboard */}
      <Card className="border-zinc-200 dark:border-zinc-800">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-600" /> Companion Leaderboard (Top 10 by Rating)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
                <th className="text-left px-4 py-3 font-medium text-zinc-500">#</th>
                <th className="text-left px-4 py-3 font-medium text-zinc-500">Companion</th>
                <th className="text-left px-4 py-3 font-medium text-zinc-500">Rating</th>
                <th className="text-left px-4 py-3 font-medium text-zinc-500">Reviews</th>
                <th className="text-left px-4 py-3 font-medium text-zinc-500">Earnings</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((c, i) => (
                <tr key={c.id} className="border-b border-zinc-100 dark:border-zinc-800/50">
                  <td className="px-4 py-3 font-bold text-zinc-400">{i + 1}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <img
                        src={c.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(c.name)}&background=random`}
                        alt={c.name}
                        className="w-7 h-7 rounded-full"
                      />
                      <span className="font-medium">{c.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">⭐ {c.rating?.toFixed(1) || "—"}</td>
                  <td className="px-4 py-3">{c.reviewCount || c.sessionCount || 0}</td>
                  <td className="px-4 py-3">₹{(c.earningsTotal || 0).toLocaleString()}</td>
                </tr>
              ))}
              {leaderboard.length === 0 && (
                <tr><td colSpan={5} className="text-center py-8 text-zinc-400">No data available.</td></tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
