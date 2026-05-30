import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import type { ReportRecord } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import {
  Flag,
  Loader2,
  CheckCircle2,
  XCircle,
  User,
  ShieldAlert,
  Clock,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const REASON_LABELS: Record<string, string> = {
  harassment: "Harassment",
  inappropriate_content: "Inappropriate Content",
  spam: "Spam or Scam",
  underage: "Underage User",
  other: "Other",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  resolved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  dismissed: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
};

export default function ReportManagement() {
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(0);
  const [selectedReport, setSelectedReport] = useState<ReportRecord | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const limit = 20;
  const { toast } = useToast();

  const fetchReports = async () => {
    setLoading(true);
    try {
      const result = await api.admin.reports.list({
        status: statusFilter || undefined,
        limit,
        offset: page * limit,
      });
      setReports(result.reports);
      setTotal(result.total);
    } catch (error) {
      toast({ title: "Error", description: "Failed to load reports", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [statusFilter, page]);

  const handleResolve = async (id: string) => {
    setActionLoading(id);
    try {
      await api.admin.reports.resolve(id);
      toast({ title: "Report Resolved", description: "The report has been marked as resolved." });
      fetchReports();
      setSelectedReport(null);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to resolve report", variant: "destructive" });
    } finally {
      setActionLoading(null);
    }
  };

  const handleDismiss = async (id: string) => {
    setActionLoading(id);
    try {
      await api.admin.reports.dismiss(id);
      toast({ title: "Report Dismissed", description: "The report has been dismissed." });
      fetchReports();
      setSelectedReport(null);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to dismiss report", variant: "destructive" });
    } finally {
      setActionLoading(null);
    }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Reports</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Manage user reports from companions
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => { setStatusFilter(""); setPage(0); }}
          className={cn(
            "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
            !statusFilter
              ? "bg-zinc-900 text-white dark:bg-white dark:text-black"
              : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700",
          )}
        >
          All
        </button>
        {["pending", "resolved", "dismissed"].map((s) => (
          <button
            key={s}
            onClick={() => { setStatusFilter(s); setPage(0); }}
            className={cn(
              "px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors",
              statusFilter === s
                ? "bg-zinc-900 text-white dark:bg-white dark:text-black"
                : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700",
            )}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Reports List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
        </div>
      ) : reports.length === 0 ? (
        <div className="text-center py-12 text-zinc-500">
          <Flag className="w-12 h-12 mx-auto mb-3 opacity-40" />
          <p className="font-medium">No reports found</p>
          <p className="text-sm">No {statusFilter || ""} reports to display.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <div
              key={report.id}
              className="bg-white dark:bg-white/5 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
              onClick={() => setSelectedReport(report)}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider", STATUS_COLORS[report.status])}>
                      {report.status}
                    </span>
                    <span className="text-xs text-zinc-400">
                      {new Date(report.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="font-medium text-sm">
                    {REASON_LABELS[report.reason] || report.reason}
                  </p>
                  <div className="flex items-center gap-4 mt-1 text-xs text-zinc-500">
                    <span className="flex items-center gap-1">
                      <Flag className="w-3 h-3" />
                      Reported by: {report.reporterName || "Unknown"}
                    </span>
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      Against: {report.reportedUserName || "Unknown"}
                    </span>
                  </div>
                  {report.description && (
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2 line-clamp-2">
                      {report.description}
                    </p>
                  )}
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-400 flex-shrink-0 mt-1" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(Math.max(0, page - 1))}
            disabled={page === 0}
          >
            Previous
          </Button>
          <span className="text-sm text-zinc-500">
            Page {page + 1} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
            disabled={page >= totalPages - 1}
          >
            Next
          </Button>
        </div>
      )}

      {/* Report Detail Dialog */}
      <Dialog open={!!selectedReport} onOpenChange={(open) => !open && setSelectedReport(null)}>
        <DialogContent className="sm:max-w-[550px]">
          {selectedReport && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Flag className="w-4 h-4 text-red-500" />
                  Report Details
                </DialogTitle>
                <DialogDescription>
                  Submitted on {new Date(selectedReport.createdAt).toLocaleString()}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className={cn("inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider", STATUS_COLORS[selectedReport.status])}>
                    {selectedReport.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-zinc-500 mb-0.5">Reason</p>
                    <p className="font-medium">{REASON_LABELS[selectedReport.reason] || selectedReport.reason}</p>
                  </div>
                  <div>
                    <p className="text-zinc-500 mb-0.5">Report ID</p>
                    <p className="font-medium font-mono text-xs">{selectedReport.id.slice(0, 8)}...</p>
                  </div>
                </div>

                {selectedReport.description && (
                  <div>
                    <p className="text-sm text-zinc-500 mb-1">Description</p>
                    <p className="text-sm bg-zinc-50 dark:bg-zinc-900 rounded-lg p-3">{selectedReport.description}</p>
                  </div>
                )}

                <div className="border-t border-zinc-200 dark:border-zinc-800 pt-4">
                  <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-red-500" />
                    Reporter (Companion)
                  </h4>
                  <div className="text-sm space-y-0.5 text-zinc-600 dark:text-zinc-400">
                    <p>Name: {selectedReport.reporterName || "N/A"}</p>
                    <p>Email: {selectedReport.reporterEmail || "N/A"}</p>
                  </div>
                </div>

                <div className="border-t border-zinc-200 dark:border-zinc-800 pt-4">
                  <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                    <User className="w-4 h-4 text-amber-500" />
                    Reported User
                  </h4>
                  <div className="text-sm space-y-0.5 text-zinc-600 dark:text-zinc-400">
                    <p>Name: {selectedReport.reportedUserName || "N/A"}</p>
                    <p>Email: {selectedReport.reportedUserEmail || "N/A"}</p>
                  </div>
                </div>

                {selectedReport.resolvedAt && (
                  <div className="border-t border-zinc-200 dark:border-zinc-800 pt-4">
                    <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      Resolution
                    </h4>
                    <div className="text-sm space-y-0.5 text-zinc-600 dark:text-zinc-400">
                      <p>Resolved by: {selectedReport.resolvedByName || "N/A"}</p>
                      <p>Date: {new Date(selectedReport.resolvedAt).toLocaleString()}</p>
                    </div>
                  </div>
                )}

                {selectedReport.status === "pending" && (
                  <div className="flex gap-2 justify-end border-t border-zinc-200 dark:border-zinc-800 pt-4">
                    <Button
                      variant="outline"
                      onClick={() => handleDismiss(selectedReport.id)}
                      disabled={actionLoading === selectedReport.id}
                      className="text-zinc-600"
                    >
                      {actionLoading === selectedReport.id ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-1" />
                      ) : (
                        <XCircle className="w-4 h-4 mr-1" />
                      )}
                      Dismiss
                    </Button>
                    <Button
                      onClick={() => handleResolve(selectedReport.id)}
                      disabled={actionLoading === selectedReport.id}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      {actionLoading === selectedReport.id ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-1" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                      )}
                      Resolve
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
