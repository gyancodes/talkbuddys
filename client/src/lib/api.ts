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

export interface WalletGatewayConfig {
  key: string;
  name: string;
  description: string;
  amount: number;
  currency: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
}

export interface CreateWalletOrderResponse {
  orderId: string;
  amount: number;
  currency: string;
  credits: number;
  transactionId: string;
  gatewayConfig: WalletGatewayConfig;
}

export interface VerifyWalletPaymentResponse {
  success: boolean;
  credits: number;
  newBalance: number;
  transactionId: string;
  alreadyProcessed: boolean;
}

export interface PayoutRecord {
  id: string;
  companionId: string;
  amount: number;
  status: "pending" | "processed" | "rejected";
  paymentMethod: string | null;
  paymentDetails: Record<string, unknown> | null;
  processedBy: string | null;
  processedAt: string | null;
  referenceId: string | null;
  createdAt: string;
}

export interface PaginatedWithdrawals {
  withdrawals: PayoutRecord[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface Review {
  id: string;
  callSessionId: string | null;
  reviewerId: string;
  targetId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface PaginatedReviews {
  reviews: Review[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  reportedUserId: string;
  reason: string;
  description: string | null;
  callSessionId: string | null;
  status: "pending" | "resolved" | "dismissed";
  reporterName?: string;
  reporterEmail?: string;
  reportedUserName?: string;
  reportedUserEmail?: string;
  reportedUserAvatar?: string | null;
  resolvedByName?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedReports {
  reports: ReportRecord[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  bio?: string;
  gender?: string;
  languages?: string[];
  interests?: string[];
  dob?: string;
  address?: string;
  phone?: string;
  city?: string;
  country?: string;
  tags?: string[];
  earningsTotal?: number;
  earningsPending?: number;
  isOnline?: boolean;
  verified?: boolean;
  balance?: number;
  verificationStatus?: "pending" | "approved" | "rejected" | null;
  hasVoiceSample?: boolean;
}

// ─── API Client ─────────────────────────────────────────────────

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined"
    ? window.location.origin
    : "http://localhost:3001");

const apiUrl = (path: string) => `${API_BASE}${path}`;

type ApiEnvelope<T> = {
  success: boolean;
  message?: string;
  data?: T;
  error?: string | { message?: string; code?: string };
  errorCode?: string;
};

function unwrapApiData<T>(payload: T | ApiEnvelope<T>): T {
  if (
    payload &&
    typeof payload === "object" &&
    "success" in payload &&
    "data" in payload
  ) {
    return (payload as ApiEnvelope<T>).data as T;
  }

  return payload as T;
}

function apiErrorMessage(payload: any, fallback: string): string {
  if (typeof payload?.message === "string") return payload.message;
  if (typeof payload?.error === "string") return payload.error;
  if (typeof payload?.error?.message === "string") return payload.error.message;
  return fallback;
}

export const api = {
  wallet: {
    getBalance: async (): Promise<{
      balance: number;
      totalCredited: number;
      totalDebited: number;
    }> => {
      const res = await fetch(`${API_BASE}/api/wallet/balance`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch balance");
      return unwrapApiData(await res.json());
    },

    getSummary: async (): Promise<WalletSummary> => {
      const res = await fetch(`${API_BASE}/api/wallet/summary`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch wallet summary");
      return unwrapApiData(await res.json());
    },

    createOrder: async (amount: number): Promise<CreateWalletOrderResponse> => {
      const res = await fetch(`${API_BASE}/api/wallet/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(apiErrorMessage(data, "Failed to create order"));
      }
      return unwrapApiData(await res.json());
    },

    verifyPayment: async (
      orderId: string,
      paymentId: string,
      signature: string,
    ): Promise<VerifyWalletPaymentResponse> => {
      const res = await fetch(`${API_BASE}/api/wallet/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ orderId, paymentId, signature }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(apiErrorMessage(data, "Payment verification failed"));
      }
      return unwrapApiData(await res.json());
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
        `${API_BASE}/api/wallet/transactions${qs ? `?${qs}` : ""}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Failed to fetch transactions");
      return unwrapApiData(await res.json());
    },

    /** @deprecated Use createOrder + verifyPayment instead */
    recharge: async (amount: number) => {
      const res = await fetch(`${API_BASE}/api/wallet/recharge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount }),
      });
      if (!res.ok) throw new Error("Recharge failed");
      return res.json();
    },

    withdraw: async (amount: number, paymentMethod: string, paymentDetails: any) => {
      const res = await fetch(`${API_BASE}/api/wallet/withdraw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount, paymentMethod, paymentDetails }),
      });
      if (!res.ok) {
         const data = await res.json().catch(() => ({}));
         throw new Error(apiErrorMessage(data, "Withdrawal failed"));
      }
      return unwrapApiData(await res.json());
    },
  },
  withdrawals: {
    getHistory: async (
      filters?: { limit?: number; offset?: number },
    ): Promise<PaginatedWithdrawals> => {
      const params = new URLSearchParams();
      if (filters?.limit) params.append("limit", String(filters.limit));
      if (filters?.offset) params.append("offset", String(filters.offset));
      const qs = params.toString();
      const res = await fetch(
        `${API_BASE}/api/wallet/withdrawals${qs ? `?${qs}` : ""}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Failed to fetch withdrawal history");
      return unwrapApiData(await res.json());
    },
  },
  reviews: {
    create: async (
      targetId: string,
      rating: number,
      comment?: string,
      callSessionId?: string,
    ): Promise<Review> => {
      const res = await fetch(`${API_BASE}/api/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ targetId, rating, comment, callSessionId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error?.message || "Failed to create review");
      }
      return unwrapApiData(await res.json());
    },
    getForTarget: async (
      targetId: string,
      filters?: { limit?: number; offset?: number },
    ): Promise<PaginatedReviews> => {
      const params = new URLSearchParams();
      if (filters?.limit) params.append("limit", String(filters.limit));
      if (filters?.offset) params.append("offset", String(filters.offset));
      const qs = params.toString();
      const res = await fetch(
        `${API_BASE}/api/reviews/${targetId}${qs ? `?${qs}` : ""}`,
      );
      if (!res.ok) throw new Error("Failed to fetch reviews");
      return unwrapApiData(await res.json());
    },
    getByUser: async (
      userId: string,
      filters?: { limit?: number; offset?: number },
    ): Promise<PaginatedReviews> => {
      const params = new URLSearchParams();
      if (filters?.limit) params.append("limit", String(filters.limit));
      if (filters?.offset) params.append("offset", String(filters.offset));
      const qs = params.toString();
      const res = await fetch(
        `${API_BASE}/api/reviews/user/${userId}${qs ? `?${qs}` : ""}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Failed to fetch user reviews");
      return unwrapApiData(await res.json());
    },
  },
  reports: {
    create: async (
      reportedUserId: string,
      reason: string,
      description?: string,
      callSessionId?: string,
    ) => {
      const res = await fetch(`${API_BASE}/api/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ reportedUserId, reason, description, callSessionId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error?.message || "Failed to submit report");
      }
      return unwrapApiData(await res.json());
    },
    getMy: async (filters?: { limit?: number; offset?: number }) => {
      const params = new URLSearchParams();
      if (filters?.limit) params.append("limit", String(filters.limit));
      if (filters?.offset) params.append("offset", String(filters.offset));
      const qs = params.toString();
      const res = await fetch(
        `${API_BASE}/api/reports/my${qs ? `?${qs}` : ""}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Failed to fetch reports");
      return unwrapApiData(await res.json());
    },
  },
  sessions: {
    create: async (calleeId: string, callType: "video" | "voice") => {
      const res = await fetch(`${API_BASE}/api/sessions/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ calleeId, callType }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error?.message || "Failed to create session");
      }
      return unwrapApiData(await res.json());
    },
    accept: async (sessionId: string) => {
      const res = await fetch(`${API_BASE}/api/sessions/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ sessionId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error?.message || "Failed to accept session");
      }
      return unwrapApiData(await res.json());
    },
    decline: async (sessionId: string) => {
      const res = await fetch(`${API_BASE}/api/sessions/decline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ sessionId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error?.message || "Failed to decline session");
      }
      return unwrapApiData(await res.json());
    },
    end: async (sessionId: string) => {
      const res = await fetch(`${API_BASE}/api/sessions/end`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ sessionId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error?.message || "Failed to end session");
      }
      return unwrapApiData(await res.json());
    },
    refreshToken: async (channelName: string, uid: number) => {
      const res = await fetch(`${API_BASE}/api/sessions/refresh-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ channelName, uid }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error?.message || "Failed to refresh token");
      }
      return unwrapApiData(await res.json());
    },
    switchCallType: async (
      sessionId: string,
      callType: "video" | "voice",
    ) => {
      const res = await fetch(
        `${API_BASE}/api/sessions/switch-call-type`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ sessionId, callType }),
        },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error?.message || "Failed to switch call type");
      }
      return unwrapApiData(await res.json());
    },
    getActive: async () => {
      const res = await fetch(`${API_BASE}/api/sessions/active`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to get active session");
      return unwrapApiData(await res.json());
    },
    getById: async (sessionId: string) => {
      const res = await fetch(`${API_BASE}/api/sessions/${sessionId}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to get session");
      return unwrapApiData(await res.json());
    },
    getHistory: async (limit: number = 20, offset: number = 0) => {
      const params = new URLSearchParams();
      params.append("limit", String(limit));
      params.append("offset", String(offset));
      const res = await fetch(
        `${API_BASE}/api/sessions/history?${params.toString()}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Failed to fetch session history");
      return unwrapApiData(await res.json());
    },
  },
  companions: {
    apply: async (voiceSample: Blob): Promise<{ url: string; status: string }> => {
      const formData = new FormData();
      formData.append("voiceSample", voiceSample, "voice-sample.webm");
      const res = await fetch(`${API_BASE}/api/companions/apply`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(apiErrorMessage(data, "Voice sample upload failed"));
      }
      return unwrapApiData(await res.json());
    },
    search: async (filters: Record<string, string | number | boolean>) => {
      const params = new URLSearchParams();
      if (filters.gender) params.append("gender", String(filters.gender));
      if (filters.language) params.append("language", String(filters.language));
      if (filters.minPrice) params.append("minPrice", String(filters.minPrice));
      if (filters.maxPrice) params.append("maxPrice", String(filters.maxPrice));
      if (filters.isOnline) params.append("isOnline", "true");

      const res = await fetch(
        `${API_BASE}/api/companions?${params.toString()}`,
      );
      if (!res.ok) throw new Error("Failed to fetch companions");
      return unwrapApiData(await res.json());
    },
    getById: async (id: string) => {
      const res = await fetch(`${API_BASE}/api/companions/${id}`);
      if (!res.ok) throw new Error("Failed to fetch companion details");
      return unwrapApiData(await res.json());
    },
  },
  user: {
    requestSignupOtp: async (data: {
      name: string;
      email: string;
      password: string;
      role: "user" | "companion";
    }): Promise<{ sent: boolean }> => {
      const res = await fetch(`${API_BASE}/api/users/signup/request-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(apiErrorMessage(error, "Failed to send verification code"));
      }
      return unwrapApiData(await res.json());
    },
    verifySignupOtp: async (data: {
      name: string;
      email: string;
      password: string;
      role: "user" | "companion";
      otp: string;
    }): Promise<{ user: UserProfile }> => {
      const res = await fetch(`${API_BASE}/api/users/signup/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(apiErrorMessage(error, "Failed to verify code"));
      }
      return unwrapApiData(await res.json());
    },
    getProfile: async (): Promise<UserProfile> => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const res = await fetch(`${API_BASE}/api/users/me`, {
          credentials: "include",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Failed to fetch profile");
        return unwrapApiData(await res.json());
      } finally {
        clearTimeout(timeout);
      }
    },
    updateProfile: async (
      data: Record<string, unknown>,
    ): Promise<UserProfile> => {
      const res = await fetch(`${API_BASE}/api/users/me/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(apiErrorMessage(data, "Failed to update profile"));
      }
      return unwrapApiData(await res.json());
    },
    uploadAvatar: async (file: File): Promise<{ url: string; profile: UserProfile }> => {
      const formData = new FormData();
      formData.append("avatar", file);
      const res = await fetch(`${API_BASE}/api/users/me/avatar`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(apiErrorMessage(data, "Failed to upload avatar"));
      }
      return unwrapApiData(await res.json());
    },
    sendWelcomeEmail: async () => {
      const res = await fetch(`${API_BASE}/api/users/me/welcome`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to send welcome email");
      return unwrapApiData(await res.json());
    },
    updateStatus: async (isOnline: boolean) => {
      const res = await fetch(`${API_BASE}/api/users/me/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isOnline }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      return unwrapApiData(await res.json());
    },
    checkEmail: async (email: string): Promise<{ exists: boolean }> => {
      const res = await fetch(
        `${API_BASE}/api/users/check-email?email=${encodeURIComponent(email)}`,
      );
      if (!res.ok) throw new Error("Failed to check email availability");
      return unwrapApiData(await res.json());
    },
    getRtmToken: async (): Promise<{ token: string; appId: string }> => {
      const res = await fetch(`${API_BASE}/api/users/me/rtm-token`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch RTM token");
      const json = await res.json();
      return json.data;
    },
  },
  push: {
    subscribe: async (
      platform: "android" | "ios",
      token: string,
      deviceInfo?: Record<string, unknown>,
    ) => {
      const res = await fetch(`${API_BASE}/api/push/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ platform, token, deviceInfo }),
      });
      if (!res.ok) throw new Error("Failed to subscribe push");
      return (await res.json()).success;
    },
    unsubscribe: async (token: string) => {
      const res = await fetch(`${API_BASE}/api/push/unsubscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ token }),
      });
      if (!res.ok) throw new Error("Failed to unsubscribe push");
      return (await res.json()).success;
    },
    getSubscriptions: async () => {
      const res = await fetch(`${API_BASE}/api/push/subscriptions`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to get push subscriptions");
      return (await res.json()).data;
    },
  },
  admin: {
    // ─── Users ────────────────────────────────────────────
    users: {
      list: async (filters?: Record<string, any>) => {
        const params = new URLSearchParams();
        if (filters?.search) params.append("search", filters.search);
        if (filters?.role) params.append("role", filters.role);
        if (filters?.status) params.append("status", filters.status);
        if (filters?.limit) params.append("limit", String(filters.limit));
        if (filters?.offset) params.append("offset", String(filters.offset));
        const qs = params.toString();
        const res = await fetch(
          apiUrl(`/api/admin/users${qs ? `?${qs}` : ""}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to fetch users");
        return unwrapApiData(await res.json());
      },
      getById: async (id: string) => {
        const res = await fetch(apiUrl(`/api/admin/users/${id}`), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch user detail");
        return unwrapApiData(await res.json());
      },
      ban: async (id: string, reason?: string) => {
        const res = await fetch(apiUrl(`/api/admin/users/${id}/ban`), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ reason }),
        });
        if (!res.ok) throw new Error("Failed to ban user");
        return unwrapApiData(await res.json());
      },
      unban: async (id: string) => {
        const res = await fetch(apiUrl(`/api/admin/users/${id}/unban`), {
          method: "POST",
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to unban user");
        return unwrapApiData(await res.json());
      },
      suspend: async (id: string, reason?: string) => {
        const res = await fetch(apiUrl(`/api/admin/users/${id}/suspend`), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ reason }),
        });
        if (!res.ok) throw new Error("Failed to suspend user");
        return unwrapApiData(await res.json());
      },
      assignRole: async (id: string, role: string) => {
        const res = await fetch(apiUrl(`/api/admin/users/${id}/role`), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ role }),
        });
        if (!res.ok) throw new Error("Failed to assign role");
        return unwrapApiData(await res.json());
      },
      getActivity: async (id: string) => {
        const res = await fetch(apiUrl(`/api/admin/users/${id}/activity`), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch activity");
        return unwrapApiData(await res.json());
      },
    },

    // ─── Reports ─────────────────────────────────────────
    reports: {
      list: async (filters?: { status?: string; limit?: number; offset?: number }) => {
        const params = new URLSearchParams();
        if (filters?.status) params.append("status", filters.status);
        if (filters?.limit) params.append("limit", String(filters.limit));
        if (filters?.offset) params.append("offset", String(filters.offset));
        const qs = params.toString();
        const res = await fetch(
          apiUrl(`/api/admin/reports${qs ? `?${qs}` : ""}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to fetch reports");
        return unwrapApiData(await res.json());
      },
      getById: async (id: string) => {
        const res = await fetch(apiUrl(`/api/admin/reports/${id}`), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch report detail");
        return unwrapApiData(await res.json());
      },
      resolve: async (id: string) => {
        const res = await fetch(apiUrl(`/api/admin/reports/${id}/resolve`), {
          method: "PATCH",
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to resolve report");
        return unwrapApiData(await res.json());
      },
      dismiss: async (id: string) => {
        const res = await fetch(apiUrl(`/api/admin/reports/${id}/dismiss`), {
          method: "PATCH",
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to dismiss report");
        return unwrapApiData(await res.json());
      },
    },

    // ─── Companions ───────────────────────────────────────
    companions: {
      list: async (filters?: Record<string, any>) => {
        const params = new URLSearchParams();
        if (filters?.search) params.append("search", filters.search);
        if (filters?.verificationStatus)
          params.append("verificationStatus", filters.verificationStatus);
        if (filters?.minRating)
          params.append("minRating", String(filters.minRating));
        if (filters?.limit) params.append("limit", String(filters.limit));
        if (filters?.offset) params.append("offset", String(filters.offset));
        const qs = params.toString();
        const res = await fetch(
          apiUrl(`/api/admin/companions${qs ? `?${qs}` : ""}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to fetch companions");
        return unwrapApiData(await res.json());
      },
      getById: async (id: string) => {
        const res = await fetch(apiUrl(`/api/admin/companions/${id}`), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch companion detail");
        return unwrapApiData(await res.json());
      },
      getMetrics: async (id: string) => {
        const res = await fetch(apiUrl(`/api/admin/companions/${id}/metrics`), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch companion metrics");
        return unwrapApiData(await res.json());
      },
      getPayouts: async (id: string, limit?: number, offset?: number) => {
        const params = new URLSearchParams();
        if (limit) params.append("limit", String(limit));
        if (offset) params.append("offset", String(offset));
        const qs = params.toString();
        const res = await fetch(
          apiUrl(`/api/admin/companions/${id}/payouts${qs ? `?${qs}` : ""}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to fetch companion payouts");
        return unwrapApiData(await res.json());
      },
    },

    // ─── Revenue ──────────────────────────────────────────
    revenue: {
      getOverview: async (period?: string) => {
        const params = period ? `?period=${period}` : "";
        const res = await fetch(apiUrl(`/api/admin/revenue/overview${params}`), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch revenue overview");
        return unwrapApiData(await res.json());
      },
      getTransactions: async (filters?: Record<string, any>) => {
        const params = new URLSearchParams();
        if (filters?.userId) params.append("userId", filters.userId);
        if (filters?.type) params.append("type", filters.type);
        if (filters?.status) params.append("status", filters.status);
        if (filters?.from) params.append("from", filters.from);
        if (filters?.to) params.append("to", filters.to);
        if (filters?.limit) params.append("limit", String(filters.limit));
        if (filters?.offset) params.append("offset", String(filters.offset));
        const qs = params.toString();
        const res = await fetch(
          apiUrl(`/api/admin/revenue/transactions${qs ? `?${qs}` : ""}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to fetch transactions");
        return unwrapApiData(await res.json());
      },
    },

    // ─── Payouts ──────────────────────────────────────────
    payouts: {
      list: async (status?: string, limit?: number, offset?: number) => {
        const params = new URLSearchParams();
        if (status) params.append("status", status);
        if (limit) params.append("limit", String(limit));
        if (offset) params.append("offset", String(offset));
        const qs = params.toString();
        const res = await fetch(
          apiUrl(`/api/admin/payouts${qs ? `?${qs}` : ""}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to fetch payouts");
        return unwrapApiData(await res.json());
      },
      process: async (id: string) => {
        const res = await fetch(apiUrl(`/api/admin/payouts/${id}/process`), {
          method: "POST",
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to process payout");
        return unwrapApiData(await res.json());
      },
      complete: async (id: string, referenceId?: string) => {
        const res = await fetch(apiUrl(`/api/admin/payouts/${id}/complete`), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ referenceId }),
        });
        if (!res.ok) throw new Error("Failed to complete payout");
        return unwrapApiData(await res.json());
      },
      reject: async (id: string, reason?: string) => {
        const res = await fetch(apiUrl(`/api/admin/payouts/${id}/reject`), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ reason }),
        });
        if (!res.ok) throw new Error("Failed to reject payout");
        return unwrapApiData(await res.json());
      },
    },

    // ─── Verification ─────────────────────────────────────
    verification: {
      getPending: async (limit?: number, offset?: number) => {
        const params = new URLSearchParams();
        if (limit) params.append("limit", String(limit));
        if (offset) params.append("offset", String(offset));
        const qs = params.toString();
        const res = await fetch(
          apiUrl(`/api/admin/verification/pending${qs ? `?${qs}` : ""}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to fetch pending verifications");
        return unwrapApiData(await res.json());
      },
      reviewDocument: async (
        docId: string,
        status: "approved" | "rejected",
        notes?: string,
      ) => {
        const res = await fetch(
          apiUrl(`/api/admin/verification/documents/${docId}/review`),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ status, notes }),
          },
        );
        if (!res.ok) throw new Error("Failed to review document");
        return unwrapApiData(await res.json());
      },
      getHistory: async (userId: string) => {
        const res = await fetch(
          apiUrl(`/api/admin/verification/history/${userId}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to fetch verification history");
        return unwrapApiData(await res.json());
      },
    },

    // ─── Analytics ────────────────────────────────────────
    analytics: {
      getMetrics: async () => {
        const res = await fetch(apiUrl("/api/admin/analytics/metrics"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch metrics");
        return unwrapApiData(await res.json());
      },
      getSessions: async (days?: number) => {
        const params = days ? `?days=${days}` : "";
        const res = await fetch(apiUrl(`/api/admin/analytics/sessions${params}`), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch session analytics");
        return unwrapApiData(await res.json());
      },
      getRevenue: async (days?: number) => {
        const params = days ? `?days=${days}` : "";
        const res = await fetch(apiUrl(`/api/admin/analytics/revenue${params}`), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch revenue analytics");
        return unwrapApiData(await res.json());
      },
      getGeographic: async () => {
        const res = await fetch(apiUrl("/api/admin/analytics/geographic"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch geographic data");
        return unwrapApiData(await res.json());
      },
      getLeaderboard: async (metric?: string, limit?: number) => {
        const params = new URLSearchParams();
        if (metric) params.append("metric", metric);
        if (limit) params.append("limit", String(limit));
        const qs = params.toString();
        const res = await fetch(
          apiUrl(`/api/admin/analytics/leaderboard${qs ? `?${qs}` : ""}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to fetch leaderboard");
        return unwrapApiData(await res.json());
      },
      getRetention: async (days?: number) => {
        const params = days ? `?days=${days}` : "";
        const res = await fetch(apiUrl(`/api/admin/analytics/retention${params}`), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch retention data");
        return unwrapApiData(await res.json());
      },
    },

    // ─── Monitoring ───────────────────────────────────────
    monitoring: {
      getRealtime: async () => {
        const res = await fetch(apiUrl("/api/admin/monitoring/realtime"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch realtime stats");
        return unwrapApiData(await res.json());
      },
      getWebSocket: async () => {
        const res = await fetch(apiUrl("/api/admin/monitoring/websocket"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch WebSocket stats");
        return unwrapApiData(await res.json());
      },
      getHealth: async () => {
        const res = await fetch(apiUrl("/api/admin/monitoring/health"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch health");
        return unwrapApiData(await res.json());
      },
      getDatabase: async () => {
        const res = await fetch(apiUrl("/api/admin/monitoring/database"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch database status");
        return unwrapApiData(await res.json());
      },
      getErrors: async (limit?: number) => {
        const params = limit ? `?limit=${limit}` : "";
        const res = await fetch(
          apiUrl(`/api/admin/monitoring/errors${params}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to fetch errors");
        return unwrapApiData(await res.json());
      },
      getUptime: async () => {
        const res = await fetch(apiUrl("/api/admin/monitoring/uptime"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch uptime");
        return unwrapApiData(await res.json());
      },
      getPerRoute: async () => {
        const res = await fetch(apiUrl("/api/admin/monitoring/per-route"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch per-route metrics");
        return unwrapApiData(await res.json());
      },
      getCallMetrics: async () => {
        const res = await fetch(apiUrl("/api/admin/monitoring/call-metrics"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch call metrics");
        return unwrapApiData(await res.json());
      },
      getAlerts: async () => {
        const res = await fetch(apiUrl("/api/admin/monitoring/alerts"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch alerts");
        return unwrapApiData(await res.json());
      },
      getCombined: async () => {
        const res = await fetch(apiUrl("/api/admin/monitoring/combined"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch monitoring data");
        return unwrapApiData(await res.json());
      },
    },

    // ─── Settings ─────────────────────────────────────────
    settings: {
      getAll: async () => {
        const res = await fetch(apiUrl("/api/admin/settings"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch settings");
        return unwrapApiData(await res.json());
      },
      update: async (key: string, value: any) => {
        const res = await fetch(apiUrl(`/api/admin/settings/${key}`), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ value }),
        });
        if (!res.ok) throw new Error("Failed to update setting");
        return unwrapApiData(await res.json());
      },
    },

    // ─── Export ───────────────────────────────────────────
    export: {
      users: async () => {
        const res = await fetch(apiUrl("/api/admin/export/users"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to export users");
        return res.blob();
      },
      transactions: async (from?: string, to?: string) => {
        const params = new URLSearchParams();
        if (from) params.append("from", from);
        if (to) params.append("to", to);
        const qs = params.toString();
        const res = await fetch(
          apiUrl(`/api/admin/export/transactions${qs ? `?${qs}` : ""}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to export transactions");
        return res.blob();
      },
      companions: async () => {
        const res = await fetch(apiUrl("/api/admin/export/companions"), {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to export companions");
        return res.blob();
      },
    },

    // ─── Audit Logs ───────────────────────────────────────
    sendPush: async (payload: {
      userId?: string;
      role?: "user" | "companion" | "admin";
      broadcast?: boolean;
      type: string;
      title: string;
      body: string;
      data?: Record<string, string>;
      imageUrl?: string;
    }): Promise<{ devices: number; sent: number; failed: number }> => {
      const res = await fetch(apiUrl("/api/push/send"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message || "Failed to send push notification",
        );
      }
      return json.data ?? { devices: 0, sent: 0, failed: 0 };
    },
    auditLogs: {
      list: async (limit?: number, offset?: number) => {
        const params = new URLSearchParams();
        if (limit) params.append("limit", String(limit));
        if (offset) params.append("offset", String(offset));
        const qs = params.toString();
        const res = await fetch(
          apiUrl(`/api/admin/audit-logs${qs ? `?${qs}` : ""}`),
          { credentials: "include" },
        );
        if (!res.ok) throw new Error("Failed to fetch audit logs");
        return unwrapApiData(await res.json());
      },
    },
  },
};
