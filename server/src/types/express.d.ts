import { Request } from "express";

declare global {
  namespace Express {
    interface Request {
      /** Correlates logs and responses; set by `requestIdMiddleware`. */
      requestId?: string;
    }
  }
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "companion" | "admin";
}

export interface AuthenticatedSession {
  id: string;
  userId: string;
  expiresAt: Date;
}

/**
 * Security metadata attached to every authenticated request.
 * Used for audit logging, anomaly detection, and session integrity.
 */
export interface RequestSecurity {
  /** SHA-256 fingerprint of browser characteristics */
  fingerprint: string;
  /** Real client IP (respects X-Forwarded-For) */
  clientIp: string;
  /** Raw User-Agent string */
  userAgent: string;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
  authSession: AuthenticatedSession;
  security: RequestSecurity;
}
