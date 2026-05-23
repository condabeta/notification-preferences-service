import { describe, it, expect } from 'vitest';
import { isWithinQuietHours, validateQuietHours } from '../../src/domain/quietHours';

describe('quiet hours', () => {
  const qh = { start: '22:00', end: '08:00', timezone: 'Europe/Berlin' };

  it('detects times inside an overnight window', () => {
    expect(isWithinQuietHours(qh, new Date('2026-05-21T21:30:00Z'))).toBe(true);
    expect(isWithinQuietHours(qh, new Date('2026-05-22T01:00:00Z'))).toBe(true);
    expect(isWithinQuietHours(qh, new Date('2026-05-22T05:30:00Z'))).toBe(true);
  });

  it('detects times outside an overnight window', () => {
    expect(isWithinQuietHours(qh, new Date('2026-05-22T08:00:00Z'))).toBe(false);
    expect(isWithinQuietHours(qh, new Date('2026-05-22T12:00:00Z'))).toBe(false);
  });

  it('handles same-day windows', () => {
    const daytime = { start: '09:00', end: '17:00', timezone: 'UTC' };
    expect(isWithinQuietHours(daytime, new Date('2026-05-22T10:00:00Z'))).toBe(true);
    expect(isWithinQuietHours(daytime, new Date('2026-05-22T17:00:00Z'))).toBe(false);
    expect(isWithinQuietHours(daytime, new Date('2026-05-22T08:59:00Z'))).toBe(false);
  });

  it('rejects invalid quiet hours', () => {
    expect(() => validateQuietHours({ start: '99:00', end: '08:00', timezone: 'UTC' })).toThrow();
    expect(() => validateQuietHours({ start: '22:00', end: '08:00', timezone: 'Not/A_Zone' })).toThrow();
    expect(() => validateQuietHours({ start: '08:00', end: '08:00', timezone: 'UTC' })).toThrow();
  });
});
