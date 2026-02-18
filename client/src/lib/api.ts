import { authClient } from "./auth";

// Helper to get headers with auth if needed, but cookies usually handle it.
// better-auth uses cookies by default.

export const api = {
  wallet: {
    getBalance: async () => {
      const res = await fetch("/api/wallet/balance");
      if (!res.ok) throw new Error("Failed to fetch balance");
      return res.json();
    },

    /**
     * Create a payment order. Returns orderId, amount, credits, and gateway config.
     */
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

    /**
     * Verify a payment after the user completes it.
     * In mock mode, the signature can be any string.
     */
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

    /**
     * @deprecated Use createOrder + verifyPayment instead.
     * Kept for backward compatibility.
     */
    recharge: async (amount: number) => {
      const res = await fetch("/api/wallet/recharge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      if (!res.ok) throw new Error("Recharge failed");
      return res.json();
    },

    getTransactions: async (limit?: number, offset?: number) => {
      const params = new URLSearchParams();
      if (limit) params.append("limit", String(limit));
      if (offset) params.append("offset", String(offset));
      const qs = params.toString();
      const res = await fetch(`/api/wallet/transactions${qs ? `?${qs}` : ""}`);
      if (!res.ok) throw new Error("Failed to fetch transactions");
      return res.json();
    },
  },
  companions: {
    search: async (filters: any) => {
      const params = new URLSearchParams();
      if (filters.gender) params.append("gender", filters.gender);
      if (filters.language) params.append("language", filters.language);
      if (filters.minPrice) params.append("minPrice", String(filters.minPrice));
      if (filters.maxPrice) params.append("maxPrice", String(filters.maxPrice));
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
    updateProfile: async (data: any) => {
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
