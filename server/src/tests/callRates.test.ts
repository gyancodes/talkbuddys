import { describe, it, expect } from 'vitest';
import {
  getCallRate,
  getCompanionCallRate,
  DEFAULT_VOICE_CALL_RATE,
  DEFAULT_VIDEO_CALL_RATE,
  COMPANION_VOICE_CALL_RATE,
  COMPANION_VIDEO_CALL_RATE,
} from '../constants/callRates';
import { switchCallTypeSchema } from '../validators/session.validators';

describe('callRates', () => {
  it('video bills higher than voice for the caller', () => {
    expect(getCallRate('video')).toBeGreaterThan(getCallRate('voice'));
  });

  it('returns the documented actual rates', () => {
    expect(getCallRate('voice')).toBe(DEFAULT_VOICE_CALL_RATE);
    expect(getCallRate('video')).toBe(DEFAULT_VIDEO_CALL_RATE);
    expect(getCompanionCallRate('voice')).toBe(COMPANION_VOICE_CALL_RATE);
    expect(getCompanionCallRate('video')).toBe(COMPANION_VIDEO_CALL_RATE);
  });
});

describe('switchCallTypeSchema', () => {
  it('accepts a valid voice/video switch', () => {
    const parsed = switchCallTypeSchema.parse({
      sessionId: 'abc',
      callType: 'video',
    });
    expect(parsed.callType).toBe('video');
  });

  it('rejects an invalid call type', () => {
    expect(() =>
      switchCallTypeSchema.parse({ sessionId: 'abc', callType: 'chat' }),
    ).toThrow();
  });

  it('rejects a missing sessionId', () => {
    expect(() =>
      switchCallTypeSchema.parse({ callType: 'voice' }),
    ).toThrow();
  });
});