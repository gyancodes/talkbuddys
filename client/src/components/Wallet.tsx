import { useState, useEffect, useCallback } from "react";
import { api, type WalletSummary } from "../lib/api";
import {
  Loader2,
  CreditCard,
  CheckCircle2,
  XCircle,
  IndianRupee,
  Coins,
  TrendingUp,
  TrendingDown,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/auth";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { analytics } from "@/lib/analytics";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TransactionHistory } from "./TransactionHistory";

type PaymentStep = "select" | "processing" | "success" | "error";

function formatRelativeDate(dateStr: string | null): string {
  if (!dateStr) return "Never";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

const RECHARGE_OPTIONS = [
  { amount: 100, label: "100" },
  { amount: 500, label: "500" },
  { amount: 1000, label: "1,000" },
  { amount: 5000, label: "5,000" },
];

export function Wallet() {
  const { data: session } = useSession();
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [paymentStep, setPaymentStep] = useState<PaymentStep>("select");
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [paymentResult, setPaymentResult] = useState<{
    credits?: number;
    newBalance?: number;
    error?: string;
  } | null>(null);

  const fetchSummary = useCallback(async () => {
    try {
      const data = await api.wallet.getSummary();
      setSummary(data);
    } catch (error) {
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleRecharge = async (amount: number) => {
    setSelectedAmount(amount);
    setPaymentStep("processing");
    setLoading(true);
    setPaymentResult(null);

    analytics.wallet.paymentInitiated(amount, { userId: session?.user?.id });

    try {
      const order = await api.wallet.createOrder(amount);
      const payment = await openRazorpayCheckout(order, {
        name: session?.user?.name || undefined,
        email: session?.user?.email || undefined,
      });

      const result = await api.wallet.verifyPayment(
        payment.razorpay_order_id,
        payment.razorpay_payment_id,
        payment.razorpay_signature,
      );

      analytics.wallet.paymentSuccess(payment.razorpay_payment_id, amount, {
        credits: result.credits,
        newBalance: result.newBalance,
        orderId: payment.razorpay_order_id,
      });

      setPaymentResult({
        credits: result.credits,
        newBalance: result.newBalance,
      });
      setPaymentStep("success");
      await fetchSummary();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Payment failed";
      analytics.wallet.paymentFailed(message, { amount });
      setPaymentResult({ error: message });
      setPaymentStep("error");
    } finally {
      setLoading(false);
    }
  };

  const resetPaymentFlow = () => {
    setPaymentStep("select");
    setSelectedAmount(null);
    setPaymentResult(null);
  };

  const handleDialogChange = (val: boolean) => {
    setOpen(val);
    if (val) resetPaymentFlow();
  };

  return (
    <div className="flex flex-col gap-6 w-full max-w-2xl">
      {/* Wallet Summary Card */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Coins className="h-5 w-5" />
            Wallet
          </CardTitle>
          <CardDescription>Your credit balance and activity</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-4xl font-bold flex items-center gap-2 mb-4">
            {summary !== null ? (
              summary.balance.toLocaleString("en-IN")
            ) : (
              <Loader2 className="animate-spin" />
            )}
            <span className="text-sm font-normal text-muted-foreground">
              Credits
            </span>
          </div>

          {summary && (
            <div className="grid grid-cols-3 gap-4">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <TrendingUp className="h-3 w-3 text-green-500" />
                  Total Added
                </div>
                <span className="text-sm font-semibold text-green-600">
                  {summary.totalCredited.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <TrendingDown className="h-3 w-3 text-red-500" />
                  Total Spent
                </div>
                <span className="text-sm font-semibold text-red-500">
                  {summary.totalDebited.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  Last Activity
                </div>
                <span className="text-sm font-semibold">
                  {formatRelativeDate(summary.lastTransactionAt)}
                </span>
              </div>
            </div>
          )}
        </CardContent>
        <CardFooter>
          <Dialog open={open} onOpenChange={handleDialogChange}>
            <DialogTrigger asChild>
              <Button className="w-full">
                <CreditCard className="mr-2 h-4 w-4" /> Add Credits
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>
                  {paymentStep === "select" && "Add Credits"}
                  {paymentStep === "processing" && "Processing Payment..."}
                  {paymentStep === "success" && "Payment Successful!"}
                  {paymentStep === "error" && "Payment Failed"}
                </DialogTitle>
              </DialogHeader>

              {paymentStep === "select" && (
                <div className="grid gap-4 py-4">
                  <p className="text-sm text-muted-foreground">
                    1 INR = 1 Credit. Select an amount to add:
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {RECHARGE_OPTIONS.map((opt) => (
                      <Button
                        key={opt.amount}
                        variant="outline"
                        onClick={() => handleRecharge(opt.amount)}
                        disabled={loading}
                        className="h-auto py-3 flex flex-col items-center gap-1"
                      >
                        <span className="flex items-center gap-1 font-semibold">
                          <Coins className="h-4 w-4" />
                          {opt.label}
                        </span>
                        <span className="text-xs text-muted-foreground flex items-center">
                          <IndianRupee className="h-3 w-3" />
                          {opt.label}
                        </span>
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {paymentStep === "processing" && (
                <div className="flex flex-col items-center gap-4 py-8">
                  <Loader2 className="h-12 w-12 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">
                    Processing payment of ₹{selectedAmount}...
                  </p>
                </div>
              )}

              {paymentStep === "success" && paymentResult && (
                <div className="flex flex-col items-center gap-4 py-6">
                  <CheckCircle2 className="h-16 w-16 text-green-500" />
                  <div className="text-center">
                    <p className="text-lg font-semibold">
                      +{paymentResult.credits} Credits Added!
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      New balance:{" "}
                      {paymentResult.newBalance?.toLocaleString("en-IN")}{" "}
                      credits
                    </p>
                  </div>
                  <Button onClick={resetPaymentFlow} className="mt-2">
                    Add More Credits
                  </Button>
                </div>
              )}

              {paymentStep === "error" && paymentResult && (
                <div className="flex flex-col items-center gap-4 py-6">
                  <XCircle className="h-16 w-16 text-red-500" />
                  <div className="text-center">
                    <p className="text-lg font-semibold">Payment Failed</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {paymentResult.error}
                    </p>
                  </div>
                  <Button
                    onClick={resetPaymentFlow}
                    variant="outline"
                    className="mt-2"
                  >
                    Try Again
                  </Button>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </CardFooter>
      </Card>

      {/* Transaction History */}
      <Card className="w-full">
        <CardContent className="pt-6">
          <TransactionHistory pageSize={10} showFilters={true} />
        </CardContent>
      </Card>
    </div>
  );
}
