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
  ChevronDown,
  Filter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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

function formatDuration(durationSeconds?: number): string | null {
  if (!durationSeconds || durationSeconds <= 0) {
    return null;
  }

  const minutes = Math.floor(durationSeconds / 60);
  const seconds = durationSeconds % 60;

  if (minutes <= 0) {
    return `${seconds}s`;
  }

  if (seconds === 0) {
    return `${minutes}m`;
  }

  return `${minutes}m ${seconds}s`;
}

function getTransactionTitle(tx: WalletTransaction): string {
  if (tx.type === "debit_call") {
    const callType = (tx.metadata as { callType?: "video" | "voice" } | null)
      ?.callType;

    if (callType === "video") {
      return "Video call";
    }

    if (callType === "voice") {
      return "Voice call";
    }
  }

  switch (tx.type) {
    case "credit_purchase":
      return "Wallet top-up";
    case "debit_call":
      return "Call charge";
    case "payout":
      return "Payout";
    case "bonus":
      return "Bonus credits";
    case "refund":
      return "Refund";
    default:
      return TX_TYPE_LABELS[tx.type];
  }
}

function getTransactionMeta(tx: WalletTransaction): string {
  const parts: string[] = [];

  if (tx.type === "debit_call") {
    const duration = formatDuration(
      (tx.metadata as { durationSeconds?: number } | null)?.durationSeconds,
    );

    if (duration) {
      parts.push(duration);
    }
  }

  parts.push(formatDate(tx.createdAt));
  return parts.join(" • ");
}

function getStatusText(status: WalletTransaction["status"]): string | null {
  if (status === "success") {
    return null;
  }

  return status === "pending" ? "Pending" : "Failed";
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
  /** Enable smooth collapsible toggle */
  collapsible?: boolean;
  /** Default collapsed state (only when collapsible is true) */
  defaultCollapsed?: boolean;
}

export function TransactionHistory({
  pageSize = 10,
  showFilters = true,
  compact = false,
  maxHeight,
  collapsible = false,
  defaultCollapsed = false,
}: TransactionHistoryProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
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
        <button
          onClick={() => collapsible && setIsCollapsed(!isCollapsed)}
          className={cn(
            "font-semibold flex items-center gap-2",
            compact ? "text-base" : "text-lg",
            collapsible && "cursor-pointer hover:opacity-80 transition-opacity",
          )}
        >
          <History className="h-4 w-4" />
          Transaction History
          {collapsible && (
            <ChevronDown
              className={cn(
                "h-4 w-4 text-muted-foreground transition-transform duration-300",
                !isCollapsed && "rotate-180",
              )}
            />
          )}
        </button>
        <div className="flex items-center gap-1">
          {collapsible && !isCollapsed && (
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
          )}
          {!collapsible && (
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
          )}
        </div>
      </div>

      {/* Collapsible Content */}
      <div
        className={cn(
          "grid transition-all duration-300 ease-in-out",
          collapsible && isCollapsed ? "grid-rows-[0fr]" : "grid-rows-[1fr]",
        )}
      >
        <div className="overflow-hidden">
          <div className="space-y-4">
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
            className={`flex items-center justify-between gap-3 ${compact ? "py-2" : "p-3 bg-muted/50 rounded-xl border border-border/50"}`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div
                className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center ${
                  tx.credits > 0
                    ? "bg-emerald-100 dark:bg-emerald-900/30"
                    : "bg-red-100 dark:bg-red-900/30"
                }`}
              >
                {tx.credits > 0 ? (
                  <ArrowDownCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                ) : (
                  <ArrowUpCircle className="h-4 w-4 text-red-500 dark:text-red-400" />
                )}
              </div>
              <div className="min-w-0">
                <p
                  className={`truncate font-medium ${compact ? "text-sm" : "text-sm"} ${TX_TYPE_COLORS[tx.type]}`}
                >
                  {getTransactionTitle(tx)}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {getTransactionMeta(tx)}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div>
                <p
                  className={`font-semibold text-sm ${
                    tx.credits > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500 dark:text-red-400"
                  }`}
                >
                  {tx.credits > 0 ? "+" : ""}
                  {tx.credits} credits
                </p>
                <p className="text-xs text-muted-foreground">
                  {getStatusText(tx.status) || formatCurrency(tx.amountInr)}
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
        </div>
      </div>
    </div>
  );
}
