import { useState, useEffect, useCallback } from "react";
import {
  api,
  type WalletTransaction,
  type TransactionFilters,
  type PaginatedTransactions,
} from "../lib/api";
import {
  Loader2,
  History,
  ArrowUpCircle,
  ArrowDownCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Filter,
  Video,
  Phone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const TX_TYPE_LABELS: Record<WalletTransaction["type"], string> = {
  credit_purchase: "Credit Purchase",
  debit_call: "Call Charge",
  payout: "Payout",
  bonus: "Bonus",
  refund: "Refund",
};

const TX_TYPE_COLORS: Record<WalletTransaction["type"], string> = {
  credit_purchase: "text-green-600",
  debit_call: "text-red-500",
  payout: "text-orange-500",
  bonus: "text-blue-500",
  refund: "text-purple-500",
};

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusBadge(status: WalletTransaction["status"]) {
  switch (status) {
    case "success":
      return (
        <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-medium">
          Success
        </span>
      );
    case "pending":
      return (
        <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 font-medium">
          Pending
        </span>
      );
    case "failed":
      return (
        <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 font-medium">
          Failed
        </span>
      );
    default:
      return null;
  }
}

interface TransactionHistoryProps {
  /** Number of items per page */
  pageSize?: number;
  /** Show filter controls */
  showFilters?: boolean;
  /** Compact mode for embedding in cards */
  compact?: boolean;
  /** Max height for scrollable area */
  maxHeight?: string;
}

export function TransactionHistory({
  pageSize = 10,
  showFilters = true,
  compact = false,
  maxHeight,
}: TransactionHistoryProps) {
  const [data, setData] = useState<PaginatedTransactions | null>(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<TransactionFilters>({
    limit: pageSize,
    offset: 0,
    sort: "desc",
  });

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.wallet.getTransactions(filters);
      setData(result);
    } catch (error) {
      console.error("Failed to fetch transactions:", error);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const currentPage = Math.floor((filters.offset ?? 0) / pageSize) + 1;
  const totalPages = data ? Math.ceil(data.total / pageSize) : 0;

  const goToPage = (page: number) => {
    setFilters((prev) => ({
      ...prev,
      offset: (page - 1) * pageSize,
    }));
  };

  const handleFilterChange = (
    key: keyof TransactionFilters,
    value: string | undefined,
  ) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value === "all" ? undefined : value,
      offset: 0, // Reset to first page on filter change
    }));
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3
          className={`font-semibold flex items-center gap-2 ${compact ? "text-base" : "text-lg"}`}
        >
          <History className="h-4 w-4" />
          Transaction History
        </h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={fetchTransactions}
          disabled={loading}
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
          />
        </Button>
      </div>

      {/* Filters */}
      {showFilters && !compact && (
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Filter:</span>
          </div>
          <Select
            value={filters.type ?? "all"}
            onValueChange={(val) => handleFilterChange("type", val)}
          >
            <SelectTrigger className="w-[160px] h-8 text-sm">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="credit_purchase">Credit Purchase</SelectItem>
              <SelectItem value="debit_call">Call Charge</SelectItem>
              <SelectItem value="payout">Payout</SelectItem>
              <SelectItem value="bonus">Bonus</SelectItem>
              <SelectItem value="refund">Refund</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={filters.status ?? "all"}
            onValueChange={(val) => handleFilterChange("status", val)}
          >
            <SelectTrigger className="w-[130px] h-8 text-sm">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="success">Success</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={filters.sort ?? "desc"}
            onValueChange={(val) => handleFilterChange("sort", val)}
          >
            <SelectTrigger className="w-[130px] h-8 text-sm">
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="desc">Newest First</SelectItem>
              <SelectItem value="asc">Oldest First</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Transaction List */}
      <div
        className={`space-y-2 ${maxHeight ? `max-h-[${maxHeight}] overflow-y-auto` : ""}`}
        style={maxHeight ? { maxHeight } : undefined}
      >
        {loading && !data && (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {!loading && data && data.transactions.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <History className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium">No transactions yet</p>
            <p className="text-xs mt-1">
              Your transaction history will appear here.
            </p>
          </div>
        )}

        {data?.transactions.map((tx) => (
          <div
            key={tx.id}
            className={`flex items-center justify-between ${compact ? "py-2" : "p-3 bg-white dark:bg-slate-900 rounded-xl border border-gray-100 dark:border-slate-800"}`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  tx.credits > 0
                    ? "bg-green-100 dark:bg-green-900/30"
                    : "bg-red-100 dark:bg-red-900/30"
                }`}
              >
                {tx.credits > 0 ? (
                  <ArrowDownCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                ) : (
                  <ArrowUpCircle className="h-4 w-4 text-red-500 dark:text-red-400" />
                )}
              </div>
              <div>
                <p
                  className={`font-medium flex items-center gap-2 ${compact ? "text-sm" : "text-sm"} ${TX_TYPE_COLORS[tx.type]}`}
                >
                  {tx.description || TX_TYPE_LABELS[tx.type]}
                  {tx.type === "debit_call" && (tx as any).metadata?.callType && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 w-fit ${(tx as any).metadata.callType === 'video' ? 'bg-blue-100 text-blue-600 border border-blue-200 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-400' : 'bg-purple-100 text-purple-600 border border-purple-200 dark:bg-purple-900/30 dark:border-purple-800 dark:text-purple-400'}`}>
                      {(tx as any).metadata.callType === 'video' ? <Video className="w-2.5 h-2.5" /> : <Phone className="w-2.5 h-2.5" />}
                      {(tx as any).metadata.callType === "video" ? "Video Call" : "Audio Call"}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(tx.createdAt)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {getStatusBadge(tx.status)}
              <div className="text-right">
                <p
                  className={`font-semibold text-sm ${
                    tx.credits > 0 ? "text-green-600" : "text-red-500"
                  }`}
                >
                  {tx.credits > 0 ? "+" : ""}
                  {tx.credits} credits
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatCurrency(tx.amountInr)}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {data && totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-muted-foreground">
            Showing {(filters.offset ?? 0) + 1}–
            {Math.min((filters.offset ?? 0) + pageSize, data.total)} of{" "}
            {data.total}
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm px-2">
              {currentPage} / {totalPages}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= totalPages}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
