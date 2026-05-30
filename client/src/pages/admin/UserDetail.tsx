import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  Ban,
  ShieldOff,
  UserCog,
  Loader2,
  Mail,
  MapPin,
  Calendar,
  Phone,
  Star,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const payoutStatusStyles: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
  processing: "bg-blue-100 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400",
  completed: "bg-green-100 text-green-700 dark:bg-green-950/30 dark:text-green-400",
  failed: "bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400",
};

function PayoutStatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${payoutStatusStyles[status] || payoutStatusStyles.pending}`}>
      {status}
    </span>
  );
}

export default function UserDetail({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [payoutsLoading, setPayoutsLoading] = useState(false);
  const isCompanion = user?.role === "companion";

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const data = await api.admin.users.getById(userId);
        setUser(data);
      } catch {
        toast({ title: "Error", description: "Failed to fetch user", variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
  }, [userId, toast]);

  useEffect(() => {
    if (isCompanion) {
      const fetchPayouts = async () => {
        setPayoutsLoading(true);
        try {
          const result = await api.admin.companions.getPayouts(userId);
          setPayouts(result.payouts || []);
        } catch {
          // payouts are optional
        } finally {
          setPayoutsLoading(false);
        }
      };
      fetchPayouts();
    }
  }, [isCompanion, userId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (!user) {
    return <div className="text-center py-20 text-zinc-400">User not found.</div>;
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/admin/users" })}>
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to Users
      </Button>

      {/* User Header */}
      <Card className="border-zinc-200 dark:border-zinc-800">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-6">
            <img
              src={user.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=random&size=128`}
              alt={user.name}
              className="w-24 h-24 rounded-xl object-cover"
            />
            <div className="flex-1 space-y-2">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold">{user.name}</h1>
                <Badge variant={user.role === "admin" ? "destructive" : user.role === "companion" ? "default" : "secondary"}>
                  {user.role}
                </Badge>
                <StatusBadge status={user.status} />
              </div>
              <div className="flex flex-wrap gap-4 text-sm text-zinc-500">
                <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {user.email}</span>
                {user.phone && <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {user.phone}</span>}
                {user.country && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {user.city ? `${user.city}, ` : ""}{user.country}</span>}
                <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Joined {new Date(user.createdAt).toLocaleDateString()}</span>
                {user.rating > 0 && <span className="flex items-center gap-1"><Star className="w-3.5 h-3.5 text-amber-500" /> {user.rating?.toFixed(1)} ({user.reviewCount} reviews)</span>}
                {isCompanion && user.earningsTotal > 0 && (
                  <span className="flex items-center gap-1"><Wallet className="w-3.5 h-3.5" /> Earned: ₹{user.earningsTotal?.toLocaleString()} (₹{user.earningsPending || 0} pending)</span>
                )}
              </div>
              {user.bio && <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-2">{user.bio}</p>}
            </div>
            <div className="flex flex-col gap-2 min-w-[140px]">
              {user.status !== "banned" ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={async () => {
                    await api.admin.users.ban(userId, "Banned by admin");
                    toast({ title: "User banned" });
                    setUser({ ...user, status: "banned" });
                  }}
                >
                  <Ban className="w-4 h-4 mr-2" /> Ban
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await api.admin.users.unban(userId);
                    toast({ title: "User unbanned" });
                    setUser({ ...user, status: "active" });
                  }}
                >
                  <ShieldOff className="w-4 h-4 mr-2" /> Unban
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="sessions">
        <TabsList>
          <TabsTrigger value="sessions">Sessions ({user.sessions?.length || 0})</TabsTrigger>
          <TabsTrigger value="transactions">Transactions ({user.transactions?.length || 0})</TabsTrigger>
          {isCompanion && (
            <TabsTrigger value="payouts">Payouts ({payouts.length || 0})</TabsTrigger>
          )}
          <TabsTrigger value="activity">Activity Log ({user.activity?.length || 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="sessions" className="mt-4">
          <Card className="border-zinc-200 dark:border-zinc-800">
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Type</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">State</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Duration</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Cost</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {(user.sessions || []).map((s: any) => (
                    <tr key={s.id} className="border-b border-zinc-100 dark:border-zinc-800/50">
                      <td className="px-4 py-3">{s.callType}</td>
                      <td className="px-4 py-3"><Badge variant="secondary">{s.state}</Badge></td>
                      <td className="px-4 py-3">{s.duration ? `${Math.round(s.duration / 60)}m` : "—"}</td>
                      <td className="px-4 py-3">{s.cost ? `₹${s.cost}` : "—"}</td>
                      <td className="px-4 py-3 text-zinc-500">{new Date(s.startTime).toLocaleString()}</td>
                    </tr>
                  ))}
                  {(!user.sessions || user.sessions.length === 0) && (
                    <tr><td colSpan={5} className="text-center py-8 text-zinc-400">No sessions found.</td></tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions" className="mt-4">
          <Card className="border-zinc-200 dark:border-zinc-800">
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Type</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Amount</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Credits</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {(user.transactions || []).map((t: any) => (
                    <tr key={t.id} className="border-b border-zinc-100 dark:border-zinc-800/50">
                      <td className="px-4 py-3">{t.type}</td>
                      <td className="px-4 py-3">₹{t.amountInr}</td>
                      <td className="px-4 py-3">{t.credits}</td>
                      <td className="px-4 py-3"><Badge variant="secondary">{t.status}</Badge></td>
                      <td className="px-4 py-3 text-zinc-500">{new Date(t.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                  {(!user.transactions || user.transactions.length === 0) && (
                    <tr><td colSpan={5} className="text-center py-8 text-zinc-400">No transactions found.</td></tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {isCompanion && (
          <TabsContent value="payouts" className="mt-4">
            <Card className="border-zinc-200 dark:border-zinc-800">
              <CardContent className="p-0">
                {payoutsLoading ? (
                  <div className="flex items-center justify-center py-10">
                    <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
                        <th className="text-left px-4 py-3 font-medium text-zinc-500">Amount</th>
                        <th className="text-left px-4 py-3 font-medium text-zinc-500">Method</th>
                        <th className="text-left px-4 py-3 font-medium text-zinc-500">Status</th>
                        <th className="text-left px-4 py-3 font-medium text-zinc-500">Date</th>
                        <th className="text-left px-4 py-3 font-medium text-zinc-500">Reference</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payouts.map((p: any) => (
                        <tr key={p.id} className="border-b border-zinc-100 dark:border-zinc-800/50">
                          <td className="px-4 py-3 font-medium">₹{p.amount?.toLocaleString()}</td>
                          <td className="px-4 py-3 text-xs">{p.paymentMethod === "upi" ? "UPI" : "Bank Transfer"}</td>
                          <td className="px-4 py-3"><PayoutStatusBadge status={p.status} /></td>
                          <td className="px-4 py-3 text-zinc-500 text-xs">{new Date(p.createdAt).toLocaleString()}</td>
                          <td className="px-4 py-3 text-xs text-zinc-400">{p.referenceId || "—"}</td>
                        </tr>
                      ))}
                      {payouts.length === 0 && (
                        <tr><td colSpan={5} className="text-center py-8 text-zinc-400">No payout requests found.</td></tr>
                      )}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="activity" className="mt-4">
          <Card className="border-zinc-200 dark:border-zinc-800">
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Action</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Admin</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {(user.activity || []).map((a: any) => (
                    <tr key={a.id} className="border-b border-zinc-100 dark:border-zinc-800/50">
                      <td className="px-4 py-3 font-medium">{a.action}</td>
                      <td className="px-4 py-3 text-zinc-500">{a.adminName}</td>
                      <td className="px-4 py-3 text-zinc-500">{new Date(a.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                  {(!user.activity || user.activity.length === 0) && (
                    <tr><td colSpan={3} className="text-center py-8 text-zinc-400">No activity logs.</td></tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-green-100 text-green-700 dark:bg-green-950/30 dark:text-green-400",
    suspended: "bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
    banned: "bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || styles.active}`}>
      {status}
    </span>
  );
}
