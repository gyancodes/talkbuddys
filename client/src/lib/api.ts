import { authClient } from "./auth";

// ─── Shared Types ───────────────────────────────────────────────

export interface WalletSummary {
  balance: number;
  totalCredited: number;
  totalDebited: number;
  lastTransactionAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WalletTransaction {
  id: string;
  walletId: string;
  userId: string;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  amountInr: number;
  credits: number;
  type: "credit_purchase" | "debit_call" | "payout" | "bonus" | "refund";
  status: "pending" | "success" | "failed";
  description: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionFilters {
  limit?: number;
  offset?: number;
  type?: WalletTransaction["type"];
  status?: WalletTransaction["status"];
  from?: string;
  to?: string;
  sort?: "asc" | "desc";
}

export interface PaginatedTransactions {
  transactions: WalletTransaction[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

// ─── API Client ─────────────────────────────────────────────────

export const api = {
  wallet: {
    getBalance: async (): Promise<{
      balance: number;
      totalCredited: number;
      totalDebited: number;
    }> => {
      const res = await fetch("/api/wallet/balance");
      if (!res.ok) throw new Error("Failed to fetch balance");
      return res.json();
    },

    getSummary: async (): Promise<WalletSummary> => {
      const res = await fetch("/api/wallet/summary");
      if (!res.ok) throw new Error("Failed to fetch wallet summary");
      return res.json();
    },

    createOrder: async (amount: number) => {
      const res = await fetch("/api/wallet/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to create order");
      }
      return res.json();
    },

    verifyPayment: async (
      orderId: string,
      paymentId: string,
      signature: string,
    ) => {
      const res = await fetch("/api/wallet/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, paymentId, signature }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Payment verification failed");
      }
      return res.json();
    },

    getTransactions: async (
      filters?: TransactionFilters,
    ): Promise<PaginatedTransactions> => {
      const params = new URLSearchParams();
      if (filters?.limit) params.append("limit", String(filters.limit));
      if (filters?.offset) params.append("offset", String(filters.offset));
      if (filters?.type) params.append("type", filters.type);
      if (filters?.status) params.append("status", filters.status);
      if (filters?.from) params.append("from", filters.from);
      if (filters?.to) params.append("to", filters.to);
      if (filters?.sort) params.append("sort", filters.sort);
      const qs = params.toString();
      const res = await fetch(
        `/api/wallet/transactions${qs ? `?${qs}` : ""}`,
      );
      if (!res.ok) throw new Error("Failed to fetch transactions");
      return res.json();
    },

    /** @deprecated Use createOrder + verifyPayment instead */
    recharge: async (amount: number) => {
      const res = await fetch("/api/wallet/recharge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      if (!res.ok) throw new Error("Recharge failed");
      return res.json();
    },
  },
  companions: {
    search: async (filters: Record<string, string | number | boolean>) => {
      const params = new URLSearchParams();
      if (filters.gender) params.append("gender", String(filters.gender));
      if (filters.language) params.append("language", String(filters.language));
      if (filters.minPrice)
        params.append("minPrice", String(filters.minPrice));
      if (filters.maxPrice)
        params.append("maxPrice", String(filters.maxPrice));
      if (filters.isOnline) params.append("isOnline", "true");

      const res = await fetch(`/api/companions?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch companions");
      return res.json();
    },
    getById: async (id: string) => {
      const res = await fetch(`/api/companions/${id}`);
      if (!res.ok) throw new Error("Failed to fetch companion details");
      return res.json();
    },
  },
  user: {
    updateProfile: async (data: Record<string, unknown>) => {
      const res = await fetch("/api/users/me/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update profile");
      return res.json();
    },
  },
  admin: {
    getVerifications: async () => {
      const res = await fetch("/api/admin/verifications");
      if (!res.ok) throw new Error("Failed to fetch verifications");
      return res.json();
    },
    verifyUser: async (
      userId: string,
      status: "approved" | "rejected",
      reason?: string,
    ) => {
      const res = await fetch(`/api/admin/verify/${userId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reason }),
      });
      if (!res.ok) throw new Error("Failed to verify user");
      return res.json();
    },
  },
};
