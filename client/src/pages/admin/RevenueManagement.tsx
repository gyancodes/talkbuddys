import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import {
  DollarSign,
  TrendingUp,
  CreditCard,
  Download,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { saveAs } from "file-saver";

export default function RevenueManagement() {
  const { toast } = useToast();
  const [overview, setOverview] = useState<any>(null);
  const [revenueChart, setRevenueChart] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [txTotal, setTxTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("month");
  const [txType, setTxType] = useState("all");
  const [txStatus, setTxStatus] = useState("all");
  const [txPage, setTxPage] = useState(0);
  const txLimit = 15;

  useEffect(() => {
    const fetchOverview = async () => {
      try {
        const [overviewData, chartData] = await Promise.all([
          api.admin.revenue.getOverview(period),
          api.admin.analytics.getRevenue(period === "day" ? 1 : period === "week" ? 7 : period === "month" ? 30 : 365),
        ]);
        setOverview(overviewData);
        setRevenueChart(chartData.revenueOverTime || []);
      } catch {
        console.error("Failed to fetch revenue overview");
      }
    };
    fetchOverview();
  }, [period]);

  const fetchTransactions = useCallback(async () => {
    try {
      setLoading(true);
      const filters: Record<string, any> = { limit: txLimit, offset: txPage * txLimit };
      if (txType !== "all") filters.type = txType;
      if (txStatus !== "all") filters.status = txStatus;
      const result = await api.admin.revenue.getTransactions(filters);
      setTransactions(result.transactions);
      setTxTotal(result.total);
    } catch {
      toast({ title: "Error", description: "Failed to fetch transactions", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [txType, txStatus, txPage, toast]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleExport = async () => {
    try {
      const blob = await api.admin.export.transactions();
      saveAs(blob, "transactions.csv");
    } catch {
      toast({ title: "Error", description: "Failed to export", variant: "destructive" });
    }
  };

  const txTotalPages = Math.ceil(txTotal / txLimit);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Revenue Management</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Track revenue, transactions, and financial metrics.
          </p>
        </div>
        <div className="flex gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[120px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Today</SelectItem>
              <SelectItem value="week">This Week</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="year">This Year</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Revenue Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500">Total Revenue</span>
              <DollarSign className="w-4 h-4 text-green-600" />
            </div>
            <div className="text-2xl font-bold">₹{(overview?.totalRevenue || 0).toLocaleString()}</div>
            <p className="text-xs text-zinc-400 mt-1">
              {overview?.growthPercent > 0 ? "+" : ""}{overview?.growthPercent || 0}% vs previous period
            </p>
          </CardContent>
        </Card>
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500">Transactions</span>
              <CreditCard className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-bold">{(overview?.totalTransactions || 0).toLocaleString()}</div>
            <p className="text-xs text-zinc-400 mt-1">In selected period</p>
          </CardContent>
        </Card>
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500">Credits Sold</span>
              <TrendingUp className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-2xl font-bold">{(overview?.totalCredits || 0).toLocaleString()}</div>
            <p className="text-xs text-zinc-400 mt-1">Total credits purchased</p>
          </CardContent>
        </Card>
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-500">Growth</span>
              <TrendingUp className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-bold">{overview?.growthPercent || 0}%</div>
            <p className="text-xs text-zinc-400 mt-1">vs previous period</p>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Chart */}
      <Card className="border-zinc-200 dark:border-zinc-800">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Revenue Over Time</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueChart}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-800" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v?.slice(-5) || v} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#18181b",
                    border: "1px solid #3f3f46",
                    borderRadius: "8px",
                    color: "#fff",
                    fontSize: "12px",
                  }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#10b981" fill="#10b981" fillOpacity={0.1} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Transactions Table */}
      <Card className="border-zinc-200 dark:border-zinc-800">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium">Transaction History</CardTitle>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="w-4 h-4 mr-2" /> Export
            </Button>
          </div>
          <div className="flex gap-2 mt-2">
            <Select value={txType} onValueChange={(v) => { setTxType(v); setTxPage(0); }}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="credit_purchase">Purchase</SelectItem>
                <SelectItem value="debit_call">Call Debit</SelectItem>
                <SelectItem value="payout">Payout</SelectItem>
                <SelectItem value="refund">Refund</SelectItem>
              </SelectContent>
            </Select>
            <Select value={txStatus} onValueChange={(v) => { setTxStatus(v); setTxPage(0); }}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">User</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Type</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Amount</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Credits</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((t) => (
                    <tr key={t.id} className="border-b border-zinc-100 dark:border-zinc-800/50">
                      <td className="px-4 py-3">
                        <p className="font-medium">{t.userName}</p>
                        <p className="text-xs text-zinc-400">{t.userEmail}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary">{t.type.replace(/_/g, " ")}</Badge>
                      </td>
                      <td className="px-4 py-3 font-medium">₹{t.amountInr}</td>
                      <td className="px-4 py-3">{t.credits}</td>
                      <td className="px-4 py-3">
                        <TxStatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3 text-zinc-500 text-xs">{new Date(t.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                  {transactions.length === 0 && (
                    <tr><td colSpan={6} className="text-center py-10 text-zinc-400">No transactions found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {txTotalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-200 dark:border-zinc-800">
              <p className="text-xs text-zinc-500">
                Showing {txPage * txLimit + 1}–{Math.min((txPage + 1) * txLimit, txTotal)} of {txTotal}
              </p>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" disabled={txPage === 0} onClick={() => setTxPage(txPage - 1)}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button variant="outline" size="sm" disabled={txPage >= txTotalPages - 1} onClick={() => setTxPage(txPage + 1)}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TxStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    success: "bg-green-100 text-green-700 dark:bg-green-950/30 dark:text-green-400",
    pending: "bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
    failed: "bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || styles.pending}`}>
      {status}
    </span>
  );
}
