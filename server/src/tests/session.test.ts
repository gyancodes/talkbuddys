import { describe, it, expect } from 'vitest';
import { SessionService } from '../services/SessionService';

describe('SessionService', () => {
  describe('createSession', () => {
    it('should create a new session', async () => {
      const callerId = 'user-1';
      const calleeId = 'user-2';
      
      const session = await SessionService.createSession(callerId, calleeId);
      
      expect(session).toBeDefined();
      expect(session.id).toBeDefined();
      expect(session.callerId).toEqual(callerId);
      expect(session.calleeId).toEqual(calleeId);
      expect(session.state).toEqual('initiated');
      expect(session.startTime).toBeDefined();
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
