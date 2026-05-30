import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import {
  Search,
  Download,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  CheckCircle2,
  XCircle,
  Ban,
  RefreshCw,
  CreditCard,
  Building2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

type PayoutRecord = {
  id: string;
  companionId: string;
  amount: number;
  status: "pending" | "processing" | "completed" | "failed";
  paymentMethod: string | null;
  paymentDetails: Record<string, unknown> | null;
  processedAt: string | null;
  referenceId: string | null;
  rejectionReason: string | null;
  createdAt: string;
  companionName: string;
  companionEmail: string;
};

const statusStyles: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
  processing: "bg-blue-100 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400",
  completed: "bg-green-100 text-green-700 dark:bg-green-950/30 dark:text-green-400",
  failed: "bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400",
};

function PayoutStatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusStyles[status] || statusStyles.pending}`}>
      {status}
    </span>
  );
}

function PaymentDetailsDialog({ payout, open, onOpenChange }: { payout: PayoutRecord | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  if (!payout) return null;
  const details = payout.paymentDetails as Record<string, string> | null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Payment Details</DialogTitle>
          <DialogDescription>
            {payout.companionName} &mdash; ₹{payout.amount} via {payout.paymentMethod === "upi" ? "UPI" : "Bank Transfer"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          {payout.paymentMethod === "upi" ? (
            <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              <Label className="text-xs text-zinc-500">UPI ID</Label>
              <p className="font-mono text-sm mt-1">{details?.upiId || "—"}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {[
                { label: "Account Holder", key: "accountHolderName" },
                { label: "Bank Name", key: "bankName" },
                { label: "Account Number", key: "accountNumber" },
                { label: "IFSC Code", key: "ifscCode" },
              ].map((field) => (
                <div key={field.key} className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <Label className="text-xs text-zinc-500">{field.label}</Label>
                  <p className="font-mono text-sm mt-1">{details?.[field.key] || "—"}</p>
                </div>
              ))}
            </div>
          )}
          {payout.rejectionReason && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
              <Label className="text-xs text-red-500">Rejection Reason</Label>
              <p className="text-sm mt-1 text-red-700 dark:text-red-400">{payout.rejectionReason}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ProcessDialog({
  payout,
  open,
  onOpenChange,
  onConfirm,
}: {
  payout: PayoutRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (referenceId?: string) => Promise<void>;
}) {
  const [referenceId, setReferenceId] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  if (!payout) return null;

  const handleConfirm = async () => {
    setIsProcessing(true);
    try {
      await onConfirm(referenceId.trim() || undefined);
      onOpenChange(false);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Complete Payout</DialogTitle>
          <DialogDescription>
            Confirm transfer of ₹{payout.amount} to {payout.companionName}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Label htmlFor="refId">Reference / Transaction ID (optional)</Label>
          <Input
            id="refId"
            placeholder="e.g. UTR123456789"
            value={referenceId}
            onChange={(e) => setReferenceId(e.target.value)}
            disabled={isProcessing}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>Cancel</Button>
          <Button onClick={handleConfirm} disabled={isProcessing} className="bg-emerald-600 hover:bg-emerald-700">
            {isProcessing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
            Confirm Transfer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RejectDialog({
  payout,
  open,
  onOpenChange,
  onConfirm,
}: {
  payout: PayoutRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (reason?: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  if (!payout) return null;

  const handleConfirm = async () => {
    setIsProcessing(true);
    try {
      await onConfirm(reason.trim() || undefined);
      onOpenChange(false);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Reject Payout</DialogTitle>
          <DialogDescription>
            Reject ₹{payout.amount} withdrawal for {payout.companionName}. Funds will be returned to their pending balance.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Label htmlFor="rejectReason">Reason (optional)</Label>
          <Textarea
            id="rejectReason"
            placeholder="e.g. Invalid bank details"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isProcessing}
            rows={3}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>Cancel</Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={isProcessing}>
            {isProcessing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <XCircle className="w-4 h-4 mr-2" />}
            Reject Payout
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function PayoutManagement() {
  const { toast } = useToast();
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [viewPayout, setViewPayout] = useState<PayoutRecord | null>(null);
  const [completePayout, setCompletePayout] = useState<PayoutRecord | null>(null);
  const [rejectPayout, setRejectPayout] = useState<PayoutRecord | null>(null);
  const limit = 15;

  const fetchPayouts = useCallback(async () => {
    try {
      setLoading(true);
      const filters: Record<string, any> = { limit, offset: page * limit };
      if (statusFilter !== "all") filters.status = statusFilter;
      const result = await api.admin.payouts.list(filters.status, limit, page * limit);
      setPayouts(result.payouts || []);
      setTotal(result.total || 0);
    } catch {
      toast({ title: "Error", description: "Failed to fetch payouts", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, limit, toast]);

  const handleProcessAction = async (payoutId: string) => {
    try {
      await api.admin.payouts.process(payoutId);
      toast({ title: "Payout marked as processing" });
      fetchPayouts();
    } catch {
      toast({ title: "Error", description: "Failed to process payout", variant: "destructive" });
    }
  };

  const handleCompleteAction = async (payoutId: string, referenceId?: string) => {
    try {
      await api.admin.payouts.complete(payoutId, referenceId);
      toast({ title: "Payout completed", description: referenceId ? `Reference: ${referenceId}` : undefined });
      setCompletePayout(null);
      fetchPayouts();
    } catch {
      toast({ title: "Error", description: "Failed to complete payout", variant: "destructive" });
    }
  };

  const handleRejectAction = async (payoutId: string, reason?: string) => {
    try {
      await api.admin.payouts.reject(payoutId, reason);
      toast({ title: "Payout rejected", description: reason || "Funds returned to companion" });
      setRejectPayout(null);
      fetchPayouts();
    } catch {
      toast({ title: "Error", description: "Failed to reject payout", variant: "destructive" });
    }
  };

  useEffect(() => {
    fetchPayouts();
  }, [fetchPayouts]);

  const totalPages = Math.ceil(total / limit);
  const filteredBySearch = payouts.filter(
    (p) =>
      !search ||
      p.companionName?.toLowerCase().includes(search.toLowerCase()) ||
      p.companionEmail?.toLowerCase().includes(search.toLowerCase()) ||
      p.id?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Payout Management</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Review and process companion withdrawal requests. {total} total requests.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchPayouts}>
          <RefreshCw className="w-4 h-4 mr-2" /> Refresh
        </Button>
      </div>

      {/* Filters */}
      <Card className="border-zinc-200 dark:border-zinc-800">
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <Input
                placeholder="Search by companion or payout ID..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="failed">Failed / Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Payouts Table */}
      <Card className="border-zinc-200 dark:border-zinc-800">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Companion</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Amount</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Method</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Date</th>
                    <th className="text-right px-4 py-3 font-medium text-zinc-500">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBySearch.map((p) => (
                    <tr key={p.id} className="border-b border-zinc-100 dark:border-zinc-800/50 hover:bg-zinc-50 dark:hover:bg-zinc-900/30 transition-colors">
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-medium">{p.companionName}</p>
                          <p className="text-xs text-zinc-400">{p.companionEmail}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium">₹{p.amount.toLocaleString()}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 text-xs">
                          {p.paymentMethod === "upi" ? (
                            <><CreditCard className="w-3 h-3" /> UPI</>
                          ) : (
                            <><Building2 className="w-3 h-3" /> Bank Transfer</>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <PayoutStatusBadge status={p.status} />
                      </td>
                      <td className="px-4 py-3 text-zinc-500 text-xs">
                        {new Date(p.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={() => setViewPayout(p)}
                            title="View Payment Details"
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          {p.status === "pending" && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-blue-600"
                                onClick={() => handleProcessAction(p.id)}
                                title="Mark as Processing"
                              >
                                <RefreshCw className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-emerald-600"
                                onClick={() => setCompletePayout(p)}
                                title="Complete Transfer"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-red-600"
                                onClick={() => setRejectPayout(p)}
                                title="Reject"
                              >
                                <Ban className="w-4 h-4" />
                              </Button>
                            </>
                          )}
                          {p.status === "processing" && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-emerald-600"
                                onClick={() => setCompletePayout(p)}
                                title="Complete Transfer"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-red-600"
                                onClick={() => setRejectPayout(p)}
                                title="Reject"
                              >
                                <Ban className="w-4 h-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredBySearch.length === 0 && (
                    <tr><td colSpan={6} className="text-center py-10 text-zinc-400">No payout requests found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-200 dark:border-zinc-800">
              <p className="text-xs text-zinc-500">
                Showing {page * limit + 1}&ndash;{Math.min((page + 1) * limit, total)} of {total}
              </p>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <PaymentDetailsDialog payout={viewPayout} open={!!viewPayout} onOpenChange={(o) => !o && setViewPayout(null)} />
      <ProcessDialog payout={completePayout} open={!!completePayout} onOpenChange={(o) => !o && setCompletePayout(null)} onConfirm={(refId) => handleCompleteAction(completePayout!.id, refId)} />
      <RejectDialog payout={rejectPayout} open={!!rejectPayout} onOpenChange={(o) => !o && setRejectPayout(null)} onConfirm={(reason) => handleRejectAction(rejectPayout!.id, reason)} />
    </div>
  );
}