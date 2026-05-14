import { describe, it, expect, vi } from "vitest";
import { AuthService } from "../services/AuthService.js";
import { authApiSecurity } from "../middleware/authApiSecurity.js";
import { Request, Response, NextFunction } from "express";

// AuthService now wraps better-auth sessions.
// These tests verify the service layer methods exist and handle errors gracefully.

describe("AuthService", () => {
  describe("verifySession", () => {
    it("should return null for empty headers", async () => {
      const result = await AuthService.verifySession(new Headers());
      expect(result).toBeNull();
    });

    it("should return null for invalid session headers", async () => {
      const headers = new Headers({
        Authorization: "Bearer invalid-token",
      });
      const result = await AuthService.verifySession(headers);
      expect(result).toBeNull();
    });
  });
});

describe("authApiSecurity", () => {
  function createMockResponse() {
    const res = {
      statusCode: 200,
      headers: {} as Record<string, string>,
      body: undefined as unknown,
      setHeader: vi.fn((key: string, value: string) => {
        res.headers[key] = value;
      }),
      status: vi.fn((statusCode: number) => {
        res.statusCode = statusCode;
        return res;
      }),
      json: vi.fn((body: unknown) => {
        res.body = body;
        return res;
      }),
    };

    return res as unknown as Response & typeof res;
  }

  function createMockRequest(overrides: Partial<Request>): Request {
    return {
      method: "POST",
      path: "/sign-up/email",
      originalUrl: "/api/auth/sign-up/email",
      headers: {
        "content-type": "application/json",
        "x-request-id": "test-request",
      },
      ip: "127.0.0.1",
      body: {},
      ...overrides,
    } as Request;
  }

  it("rejects privileged role self-registration", () => {
    const req = createMockRequest({
      body: {
        name: "Admin User",
        email: "admin@example.com",
        password: "StrongPass1!",
        role: "admin",
      },
    });
    const res = createMockResponse();
    const next: NextFunction = vi.fn();

    authApiSecurity(req, res, next);

    expect(res.statusCode).toBe(403);
    expect(res.body).toMatchObject({
      success: false,
      error: { code: "FORBIDDEN" },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects unsupported auth fields", () => {
    const req = createMockRequest({
      body: {
        name: "Safe User",
        email: "safe@example.com",
        password: "StrongPass1!",
        role: "user",
        isAdmin: true,
      },
    });
    const res = createMockResponse();
    const next: NextFunction = vi.fn();

    authApiSecurity(req, res, next);

    expect(res.statusCode).toBe(400);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        details: { fields: ["isAdmin"] },
      },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects weak signup passwords before they reach Better Auth", () => {
    const req = createMockRequest({
      body: {
        name: "Safe User",
        email: "safe@example.com",
        password: "password",
        role: "user",
      },
    });
    const res = createMockResponse();
    const next: NextFunction = vi.fn();

    authApiSecurity(req, res, next);

    expect(res.statusCode).toBe(400);
    expect(res.body).toMatchObject({
      success: false,
      error: { code: "WEAK_PASSWORD" },
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("normalizes safe signup requests and passes them through", () => {
    const req = createMockRequest({
      body: {
        name: "  Safe   User  ",
        email: "  SAFE@EXAMPLE.COM ",
        password: "StrongPass1!",
        role: "companion",
        callbackURL: "/companion",
      },
    });
    const res = createMockResponse();
    const next: NextFunction = vi.fn();

    authApiSecurity(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(req.body).toMatchObject({
      name: "Safe User",
      email: "safe@example.com",
      role: "companion",
    });
    expect(res.status).not.toHaveBeenCalled();
  });
});
