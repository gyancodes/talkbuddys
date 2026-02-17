import { describe, it, expect, vi } from "vitest";
import { AuthService } from "../services/AuthService.js";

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
