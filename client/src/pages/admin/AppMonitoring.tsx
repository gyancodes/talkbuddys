import { useState, useEffect, useRef } from "react";
import { api } from "@/lib/api";
import {
  Activity,
  Database,
  Server,
  Wifi,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  Cpu,
  HardDrive,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function AppMonitoring() {
  const [realtime, setRealtime] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [dbStatus, setDbStatus] = useState<any>(null);
  const [redisStatus, setRedisStatus] = useState<any>(null);
  const [errors, setErrors] = useState<any[]>([]);
  const [uptime, setUptime] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const intervalRef = useRef<any>(null);

  const fetchAll = async () => {
    try {
      const [rt, h, db, redis, errs, up] = await Promise.all([
        api.admin.monitoring.getRealtime(),
        api.admin.monitoring.getHealth(),
        api.admin.monitoring.getDatabase(),
        api.admin.monitoring.getRedis(),
        api.admin.monitoring.getErrors(20),
        api.admin.monitoring.getUptime(),
      ]);
      setRealtime(rt);
      setHealth(h);
      setDbStatus(db);
      setRedisStatus(redis);
      setErrors(errs);
      setUptime(up);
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">App Monitoring</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Real-time system health and performance metrics.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={autoRefresh ? "default" : "outline"}
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${autoRefresh ? "animate-spin" : ""}`} />
            {autoRefresh ? "Auto-refresh ON" : "Auto-refresh OFF"}
          </Button>
          <Button variant="outline" size="sm" onClick={fetchAll}>
            Refresh Now
          </Button>
        </div>
      </div>

      {/* Real-time Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/30">
                <Activity className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{realtime?.onlineUsers || 0}</p>
                <p className="text-xs text-zinc-500">Online Users</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-50 dark:bg-green-950/30">
                <Activity className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{realtime?.onlineCompanions || 0}</p>
                <p className="text-xs text-zinc-500">Online Companions</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/30">
                <Wifi className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{realtime?.connectedClients || 0}</p>
                <p className="text-xs text-zinc-500">WebSocket Connections</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30">
                <Activity className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{realtime?.activeSessions || 0}</p>
                <p className="text-xs text-zinc-500">Active Sessions</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Health Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Server Health */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Server className="w-4 h-4" /> Server Health
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Avg Response Time</span>
              <span className="font-medium">{health?.avgResponseTime || 0}ms</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">P95 Response Time</span>
              <span className="font-medium">{health?.p95ResponseTime || 0}ms</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Error Rate</span>
              <span className={`font-medium ${(health?.errorRate || 0) > 5 ? "text-red-600" : "text-green-600"}`}>
                {(health?.errorRate || 0).toFixed(1)}%
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Total Requests (5m)</span>
              <span className="font-medium">{health?.totalRequests || 0}</span>
            </div>
          </CardContent>
        </Card>

        {/* Database Status */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Database className="w-4 h-4" /> Database
              <HealthDot status={dbStatus?.status} />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Status</span>
              <Badge variant={dbStatus?.status === "healthy" ? "default" : "destructive"}>
                {dbStatus?.status || "unknown"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Ping</span>
              <span className="font-medium">{dbStatus?.pingMs || "—"}ms</span>
            </div>
          </CardContent>
        </Card>

        {/* Redis Status */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <HardDrive className="w-4 h-4" /> Redis
              <HealthDot status={redisStatus?.status} />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Status</span>
              <Badge variant={redisStatus?.status === "healthy" ? "default" : "destructive"}>
                {redisStatus?.status || "unknown"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Ping</span>
              <span className="font-medium">{redisStatus?.pingMs || "—"}ms</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Memory</span>
              <span className="font-medium">{redisStatus?.usedMemory || "N/A"}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* System Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Uptime */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="w-4 h-4" /> System Uptime
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Uptime</span>
              <span className="font-medium">{formatUptime(uptime?.uptimeSeconds || 0)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Started At</span>
              <span className="text-sm">{uptime?.startedAt ? new Date(uptime.startedAt).toLocaleString() : "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Node Version</span>
              <span className="font-medium">{uptime?.nodeVersion || "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Memory (Heap)</span>
              <span className="font-medium">{uptime?.memoryUsage?.heapUsed || 0}MB / {uptime?.memoryUsage?.heapTotal || 0}MB</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">Memory (RSS)</span>
              <span className="font-medium">{uptime?.memoryUsage?.rss || 0}MB</span>
            </div>
          </CardContent>
        </Card>

        {/* Recent Errors */}
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" /> Recent Errors
            </CardTitle>
          </CardHeader>
          <CardContent>
            {errors.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
                <p className="text-sm text-zinc-500">No recent errors</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {errors.map((err) => (
                  <div key={err.id} className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800">
                    <div className="flex items-center gap-2 mb-1">
                      <SeverityBadge level={err.level} />
                      <span className="text-xs text-zinc-400">{new Date(err.timestamp).toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 font-mono truncate">{err.message}</p>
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

function HealthDot({ status }: { status?: string }) {
  const color = status === "healthy" ? "bg-green-500" : status === "unhealthy" ? "bg-red-500" : "bg-zinc-400";
  return <span className={`w-2 h-2 rounded-full ${color}`} />;
}

function SeverityBadge({ level }: { level: string }) {
  const styles: Record<string, string> = {
    error: "bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400",
    warn: "bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
    info: "bg-blue-100 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400",
  };
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${styles[level] || styles.info}`}>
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
