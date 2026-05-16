import { describe, it, expect } from 'vitest';
import { SessionService } from '../services/SessionService';

describe('SessionService', () => {
  describe('createSession', () => {
    it('should reject missing users before creating a session', async () => {
      const callerId = 'user-1';
      const calleeId = 'user-2';

      await expect(
        SessionService.createSession(callerId, calleeId),
      ).rejects.toThrow('Caller not found');
    });
  });

  describe('getSessionById', () => {
    it('should return null for non-existent session', async () => {
      const session = await SessionService.getSessionById('non-existent-session');
      expect(session).toBeNull();
    });
  });

  describe('getActiveSessionForUser', () => {
    it('should return active session for user', async () => {
      const userId = 'user-1';
      const session = await SessionService.getActiveSessionForUser(userId);
      expect(session).toBeDefined();
    });
  });
});
