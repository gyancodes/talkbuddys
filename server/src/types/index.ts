// --- User Types ---

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  bio?: string;
  gender?: string;
  languages?: string[];
  interests?: string[];
  dob?: Date;
  address?: string;
  phone?: string;
  city?: string;
  country?: string;
  tags?: string[];
  priceVoice?: number;
  priceVideo?: number;
  rating?: number;
  reviewCount?: number;
  verified?: boolean;
  verificationStatus?: "pending" | "approved" | "rejected";
  hasVoiceSample?: boolean;
  balance?: number;
  earningsTotal?: number;
  earningsPending?: number;
  isOnline?: boolean;
  lastSeen?: Date;
}

// --- Session Types ---

export type SessionState =
  | "initiated"
  | "active"
  | "ended"
  | "declined"
  | "timeout";

export type CallType = "voice" | "video";

export interface Session {
  id: string;
  callerId: string;
  calleeId: string;
  state: SessionState;
  callType: CallType;
  roomId?: string;
  startTime?: Date;
  endTime?: Date;
  duration?: number;
  cost?: number;
}

// --- Token Types ---

export interface MediaToken {
  userId: string;
  roomId: string;
  token: string;
  expiresAt: Date;
}

export interface CallTokens {
  roomId: string;
  callerToken: string;
  calleeToken: string;
}

// --- Agora Types ---

export interface AgoraCallTokens {
  channelName: string;
  callerUid: number;
  calleeUid: number;
  callerToken: string;
  calleeToken: string;
  appId: string;
}

export interface AgoraTokenRefreshRequest {
  channelName: string;
  uid: number;
}

// --- Presence Types ---

export type PresenceState = "online" | "busy" | "offline";

// --- WebSocket Types ---

export type WebSocketMessageType =
  | "call"
  | "callAccepted"
  | "callDeclined"
  | "callEnded"
  | "callTimeout"
  | "callBillingWarning"
  | "callBillingEnd"
  | "walletBalanceUpdate"
  | "callTypeChanged"
  | "presence"
  | "presenceUpdate"
  | "error"
  | "ping"
  | "pong";

export interface WebSocketCallPayload {
  sessionId: string;
  callerId: string;
  callerName?: string;
  callerAvatar?: string;
  callType?: CallType;
  timestamp: number;
}

export interface WebSocketCallAcceptedPayload {
  sessionId: string;
  channelName: string;
  token: string;
  uid: number;
  appId: string;
  callType?: CallType;
  // Legacy field kept for backward compat
  roomId?: string;
  timestamp: number;
}

export interface WebSocketCallEndedPayload {
  sessionId: string;
  timestamp: number;
}

export interface WebSocketPresencePayload {
  userId: string;
  state: PresenceState;
  timestamp: number;
}

export interface WebSocketErrorPayload {
  message: string;
  code?: string;
}

export interface WebSocketWalletBalanceUpdatePayload {
  newBalance: number;
  deducted: number;
  sessionId: string;
  timestamp: number;
}

export interface WebSocketCallTypeChangedPayload {
  sessionId: string;
  callType: CallType;
  ratePerMinute: number;
  companionRatePerMinute: number;
  timestamp: number;
}

export type WebSocketPayload =
  | WebSocketCallPayload
  | WebSocketCallAcceptedPayload
  | WebSocketCallEndedPayload
  | WebSocketPresencePayload
  | WebSocketErrorPayload
  | WebSocketWalletBalanceUpdatePayload
  | WebSocketCallTypeChangedPayload;

export interface WebSocketMessage {
  type: WebSocketMessageType;
  payload: WebSocketPayload;
}

// --- Wallet Types ---

export type WalletTxType =
  | "credit_purchase"
  | "debit_call"
  | "payout"
  | "bonus"
  | "refund";

export type WalletTxStatus = "pending" | "success" | "failed";

export interface Wallet {
  id: string;
  userId: string;
  balance: number;
  totalCredited: number;
  totalDebited: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface WalletTransaction {
  id: string;
  walletId: string;
  userId: string;
  gatewayProvider?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  gatewaySignature?: string;
  gatewayCurrency?: string;
  gatewayAmountSubunit?: number;
  gatewayReceipt?: string;
  gatewayStatus?: string;
  amountInr: number;
  credits: number;
  type: WalletTxType;
  status: WalletTxStatus;
  description?: string;
  metadata?: Record<string, unknown>;
  verifiedAt?: Date;
  failedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentGatewayEvent {
  id: string;
  walletTransactionId?: string | null;
  userId?: string | null;
  provider: string;
  eventType: string;
  gatewayOrderId?: string | null;
  gatewayPaymentId?: string | null;
  gatewaySignature?: string | null;
  gatewayStatus?: string | null;
  payload?: Record<string, unknown> | null;
  createdAt: Date;
}

export interface GatewayOrder {
  orderId: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

export interface GatewayWebhookEvent {
  event: string;
  payload: {
    payment: {
      entity: {
        id: string;
        order_id: string;
        amount: number;
        currency: string;
        status: string;
      };
    };
  };
}

export interface CreateOrderRequest {
  amount: number;
}

export interface VerifyPaymentRequest {
  orderId: string;
  paymentId: string;
  signature: string;
}

// --- Request/Response Types ---

export interface CreateSessionRequest {
  calleeId: string;
  callType?: CallType;
}

export interface AcceptSessionRequest {
  sessionId: string;
}

export interface EndSessionRequest {
  sessionId: string;
}

export interface DeclineSessionRequest {
  sessionId: string;
}
