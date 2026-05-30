import { useState, useEffect, useRef } from "react";
import { api } from "@/lib/api";
import {
  Activity,
  Database,
  Server,
  Wifi,
  AlertTriangle,
  CheckCircle,
  Clock,
  RefreshCw,
  Loader2,
  Cpu,
  HardDrive,
  Users,
  UserCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function AppMonitoring() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const intervalRef = useRef<any>(null);

  const fetchAll = async () => {
    try {
      const [rt, h, db, errs, up] = await Promise.all([
        api.admin.monitoring.getRealtime(),
        api.admin.monitoring.getHealth(),
        api.admin.monitoring.getDatabase(),
        api.admin.monitoring.getErrors(20),
        api.admin.monitoring.getUptime(),
      ]);
      setData({ realtime: rt, health: h, database: db, errors: errs, uptime: up });
      setLastUpdated(new Date());
    } catch (error) {
      console.error("Failed to fetch monitoring data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  useEffect(() => {
    if (autoRefresh) {
      intervalRef.current = setInterval(fetchAll, 15000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [autoRefresh]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  const rt = data?.realtime || {};
  const h = data?.health || {};
  const db = data?.database || {};
  const errs = data?.errors || [];
  const up = data?.uptime || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">App Monitoring</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Real-time system health, performance, and call metrics.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="text-xs text-zinc-400">
              Last updated: {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <Button
            variant={autoRefresh ? "default" : "outline"}
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            <RefreshCw
              className={`w-4 h-4 mr-2 ${autoRefresh ? "animate-spin" : ""}`}
            />
            {autoRefresh ? "Auto ON" : "Auto OFF"}
          </Button>
          <Button variant="outline" size="sm" onClick={fetchAll}>
            Refresh
          </Button>
        </div>
      </div>

      {/* Key Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        <MetricCard
          icon={<Users className="w-4 h-4 text-blue-600" />}
          bg="bg-blue-50 dark:bg-blue-950/30"
          value={rt.onlineUsers || 0}
          label="Online Users"
        />
        <MetricCard
          icon={<UserCheck className="w-4 h-4 text-green-600" />}
          bg="bg-green-50 dark:bg-green-950/30"
          value={rt.onlineCompanions || 0}
          label="Online Companions"
        />
        <MetricCard
          icon={<Wifi className="w-4 h-4 text-purple-600" />}
          bg="bg-purple-50 dark:bg-purple-950/30"
          value={rt.connectedClients || 0}
          label="WS Connections"
        />
        <MetricCard
          icon={<Activity className="w-4 h-4 text-amber-600" />}
          bg="bg-amber-50 dark:bg-amber-950/30"
          value={rt.activeSessions || 0}
          label="Active Calls"
        />
      </div>

      {/* CPU & Memory */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Cpu className="w-4 h-4" /> CPU
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-zinc-500">Usage</span>
                  <span className="font-medium">{up?.cpu?.percent || 0}%</span>
                </div>
                <div className="w-full bg-zinc-200 dark:bg-zinc-700 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      (up?.cpu?.percent || 0) > 80
                        ? "bg-red-500"
                        : (up?.cpu?.percent || 0) > 50
                          ? "bg-amber-500"
                          : "bg-green-500"
                    }`}
                    style={{ width: `${Math.min(up?.cpu?.percent || 0, 100)}%` }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Cores</span>
                  <span className="font-medium">{up?.cpu?.cores || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Load (1m)</span>
                  <span className="font-medium">
                    {up?.cpu?.loadAvg?.[0]?.toFixed(1) || "—"}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <HardDrive className="w-4 h-4" /> Memory
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-zinc-500">System Memory</span>
                  <span className="font-medium">
                    {up?.systemMemory?.usedPercent || 0}%
                  </span>
                </div>
                <div className="w-full bg-zinc-200 dark:bg-zinc-700 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      (up?.systemMemory?.usedPercent || 0) > 90
                        ? "bg-red-500"
                        : (up?.systemMemory?.usedPercent || 0) > 75
                          ? "bg-amber-500"
                          : "bg-green-500"
                    }`}
                    style={{ width: `${Math.min(up?.systemMemory?.usedPercent || 0, 100)}%` }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-500">RAM</span>
                  <span className="font-medium">
                    {up?.systemMemory?.free ?? "—"}GB / {up?.systemMemory?.total ?? "—"}GB
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Heap</span>
                  <span className="font-medium">
                    {up?.memoryUsage?.heapUsed || 0}MB / {up?.memoryUsage?.heapTotal || 0}MB
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Server Health & Database */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Server className="w-4 h-4" /> Server Health
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Avg Response Time</span>
              <span className="font-medium">{h.avgResponseTime || 0}ms</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">P95 Response Time</span>
              <span className="font-medium">{h.p95ResponseTime || 0}ms</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Error Rate</span>
              <span
                className={`font-medium ${(h.errorRate || 0) > 5 ? "text-red-600" : (h.errorRate || 0) > 2 ? "text-amber-600" : "text-green-600"}`}
              >
                {(h.errorRate || 0).toFixed(1)}%
                <span className="text-xs text-zinc-400 ml-1">
                  ({h.errorRequests || 0} errors)
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Total Requests (5m)</span>
              <span className="font-medium">{h.totalRequests || 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">RSS Memory</span>
              <span className="font-medium">
                {up?.memoryUsage?.rss || 0}MB
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Database className="w-4 h-4" /> Database
              <HealthDot status={db?.status} />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Status</span>
              <Badge
                variant={
                  db?.status === "healthy" ? "default" : "destructive"
                }
              >
                {db?.status || "unknown"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Ping</span>
              <span className="font-medium">
                {db?.pingMs != null ? `${db.pingMs}ms` : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Active Connections</span>
              <span className="font-medium">
                {db?.activeConnections ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-700">
              <span className="text-sm text-zinc-500">Hostname</span>
              <span className="font-medium text-sm">
                {up?.hostname || "—"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Platform</span>
              <span className="font-medium text-sm">
                {up?.platform || "—"}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>



      {/* Uptime & Errors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="w-4 h-4" /> System Uptime
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Uptime</span>
              <span className="font-medium">
                {formatUptime(up?.uptimeSeconds || 0)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Started At</span>
              <span className="text-sm">
                {up?.startedAt
                  ? new Date(up.startedAt).toLocaleString()
                  : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Node Version</span>
              <span className="font-medium">{up?.nodeVersion || "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Heap Usage</span>
              <span className="font-medium">
                {up?.memoryUsage?.heapUsedPercent || 0}%
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Memory (RSS)</span>
              <span className="font-medium">
                {up?.memoryUsage?.rss || 0}MB
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" /> Recent Errors
            </CardTitle>
          </CardHeader>
          <CardContent>
            {errs.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
                <p className="text-sm text-zinc-500">No recent errors</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {errs.map((err: any) => (
                  <div
                    key={err.id}
                    className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <SeverityBadge level={err.level} />
                      <span className="text-xs text-zinc-400">
                        {new Date(err.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 font-mono truncate">
                      {err.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function MetricCard({
  icon,
  bg,
  value,
  label,
}: {
  icon: React.ReactNode;
  bg: string;
  value: string | number;
  label: string;
}) {
  return (
    <Card className="border-zinc-200 dark:border-zinc-800">
      <CardContent className="p-3">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${bg}`}>{icon}</div>
          <div className="min-w-0">
            <p className="text-lg font-bold leading-tight truncate">
              {value}
            </p>
            <p className="text-[11px] text-zinc-500 truncate">{label}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function HealthDot({ status }: { status?: string }) {
  const color =
    status === "healthy"
      ? "bg-green-500"
      : status === "unhealthy"
        ? "bg-red-500"
        : "bg-zinc-400";
  return <span className={`w-2 h-2 rounded-full ${color}`} />;
}

function SeverityBadge({ level }: { level: string }) {
  const styles: Record<string, string> = {
    error: "bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400",
    warn: "bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
    info: "bg-blue-100 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400",
  };
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${styles[level] || styles.info}`}
    >
      {level}
    </span>
  );
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}
