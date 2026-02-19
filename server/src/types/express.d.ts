import { Request } from "express";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role?: "user" | "companion" | "admin";
}

export interface AuthenticatedSession {
  id: string;
  userId: string;
  expiresAt: Date;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
  session: AuthenticatedSession;
}
