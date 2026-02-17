import { useState, useEffect } from "react";
import { api } from "../lib/api";
import { Loader2, CreditCard, History } from "lucide-react";
import { Button } from "@/components/ui/button";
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

export function Wallet() {
  const [balance, setBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [open, setOpen] = useState(false);

  const fetchBalance = async () => {
    try {
      const data = await api.wallet.getBalance();
      setBalance(data.balance);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchTransactions = async () => {
    try {
      const data = await api.wallet.getTransactions();
      setTransactions(data);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    fetchBalance();
  }, []);

  const handleRecharge = async (amount: number) => {
    setLoading(true);
    try {
      await api.wallet.recharge(amount);
      await fetchBalance();
      await fetchTransactions();
      setOpen(false);
    } catch (error) {
      console.error(error);
      alert("Recharge failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flax-col gap-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Wallet Balance</CardTitle>
          <CardDescription>Manage your coins</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-4xl font-bold flex items-center gap-2">
            {balance !== null ? balance : <Loader2 className="animate-spin" />}
            <span className="text-sm font-normal text-muted-foreground">
              Coins
            </span>
          </div>
        </CardContent>
        <CardFooter className="flex gap-2">
          <Dialog
            open={open}
            onOpenChange={(val) => {
              setOpen(val);
              if (val) fetchTransactions();
            }}
          >
            <DialogTrigger asChild>
              <Button className="w-full">
                <CreditCard className="mr-2 h-4 w-4" /> Recharge
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Add Coins</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <Button
                    variant="outline"
                    onClick={() => handleRecharge(100)}
                    disabled={loading}
                  >
                    100 Coins (₹100)
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleRecharge(500)}
                    disabled={loading}
                  >
                    500 Coins (₹500)
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleRecharge(1000)}
                    disabled={loading}
                  >
                    1000 Coins (₹1000)
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleRecharge(5000)}
                    disabled={loading}
                  >
                    5000 Coins (₹5000)
                  </Button>
                </div>
              </div>

              {/* Simple Transaction History in Dialog for now */}
              <div className="mt-4">
                <h4 className="font-semibold mb-2 flex items-center">
                  <History className="mr-2 h-4 w-4" /> Recent Transactions
                </h4>
                <div className="max-h-[200px] overflow-y-auto space-y-2">
                  {transactions.map((tx: any) => (
                    <div
                      key={tx.id}
                      className="flex justify-between text-sm border-b pb-1"
                    >
                      <span>{tx.type}</span>
                      <span
                        className={
                          tx.type === "credit_recharge"
                            ? "text-green-500"
                            : "text-red-500"
                        }
                      >
                        {tx.type === "credit_recharge" ? "+" : "-"}
                        {tx.amount}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </CardFooter>
      </Card>
    </div>
  );
}
