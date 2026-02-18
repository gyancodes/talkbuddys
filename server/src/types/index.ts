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

// --- Presence Types ---

export type PresenceState = "online" | "busy" | "offline";

// --- WebSocket Types ---

export type WebSocketMessageType =
  | "call"
  | "callAccepted"
  | "callDeclined"
  | "callEnded"
  | "callTimeout"
  | "presence"
  | "error"
  | "ping"
  | "pong";

export interface WebSocketCallPayload {
  sessionId: string;
  callerId: string;
  callType?: CallType;
  timestamp: number;
}

export interface WebSocketCallAcceptedPayload {
  sessionId: string;
  roomId: string;
  token: string;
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

export type WebSocketPayload =
  | WebSocketCallPayload
  | WebSocketCallAcceptedPayload
  | WebSocketCallEndedPayload
  | WebSocketPresencePayload
  | WebSocketErrorPayload;

export interface WebSocketMessage {
  type: WebSocketMessageType;
  payload: WebSocketPayload;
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
