import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import {
  Search,
  Star,
  Download,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  MoreHorizontal,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { saveAs } from "file-saver";

export default function CompanionManagement() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [companions, setCompanions] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [verificationFilter, setVerificationFilter] = useState("all");
  const [page, setPage] = useState(0);
  const limit = 15;

  const fetchCompanions = useCallback(async () => {
    try {
      setLoading(true);
      const filters: Record<string, any> = { limit, offset: page * limit };
      if (search) filters.search = search;
      if (verificationFilter !== "all") filters.verificationStatus = verificationFilter;
      const result = await api.admin.companions.list(filters);
      setCompanions(result.companions);
      setTotal(result.total);
    } catch {
      toast({ title: "Error", description: "Failed to fetch companions", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [search, verificationFilter, page, toast]);

  useEffect(() => {
    fetchCompanions();
  }, [fetchCompanions]);

  const handleExport = async () => {
    try {
      const blob = await api.admin.export.companions();
      saveAs(blob, "companions.csv");
    } catch {
      toast({ title: "Error", description: "Failed to export", variant: "destructive" });
    }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Companion Management</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Manage companions, verification, and performance. {total} total companions.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExport}>
          <Download className="w-4 h-4 mr-2" /> Export CSV
        </Button>
      </div>

      {/* Filters */}
      <Card className="border-zinc-200 dark:border-zinc-800">
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <Input
                placeholder="Search companions..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                className="pl-9"
              />
            </div>
            <Select value={verificationFilter} onValueChange={(v) => { setVerificationFilter(v); setPage(0); }}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Verification" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Companions Table */}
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
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Rating</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Verification</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Earnings</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Rates</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Status</th>
                    <th className="text-right px-4 py-3 font-medium text-zinc-500">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {companions.map((c) => (
                    <tr key={c.id} className="border-b border-zinc-100 dark:border-zinc-800/50 hover:bg-zinc-50 dark:hover:bg-zinc-900/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={c.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(c.name)}&background=random`}
                            alt={c.name}
                            className="w-8 h-8 rounded-full object-cover"
                          />
                          <div>
                            <p className="font-medium">{c.name}</p>
                            <p className="text-xs text-zinc-400">{c.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          <span>{c.rating?.toFixed(1) || "—"}</span>
                          <span className="text-zinc-400 text-xs">({c.reviewCount || 0})</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <VerificationBadge status={c.verificationStatus} />
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium">₹{(c.earningsTotal || 0).toLocaleString()}</span>
                        {c.earningsPending > 0 && (
                          <span className="text-xs text-amber-600 ml-1">(₹{c.earningsPending} pending)</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-500">
                        Voice: ₹{c.priceVoice}/min<br />
                        Video: ₹{c.priceVideo}/min
                      </td>
                      <td className="px-4 py-3">
                        {c.isOnline ? (
                          <span className="inline-flex items-center gap-1 text-xs text-green-600">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500" /> Online
                          </span>
                        ) : (
                          <span className="text-xs text-zinc-400">Offline</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => navigate({ to: `/admin/companions/${c.id}` as any })}>
                              <Eye className="w-4 h-4 mr-2" /> View Details
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                  {companions.length === 0 && (
                    <tr><td colSpan={7} className="text-center py-10 text-zinc-400">No companions found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-200 dark:border-zinc-800">
              <p className="text-xs text-zinc-500">
                Showing {page * limit + 1}–{Math.min((page + 1) * limit, total)} of {total}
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
    </div>
  );
}

function VerificationBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    pending: "bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
    approved: "bg-green-100 text-green-700 dark:bg-green-950/30 dark:text-green-400",
    rejected: "bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || styles.pending}`}>
      {status}
    </span>
  );
}
