import { describe, expect, it } from 'vitest';
import { formatDateTime, isoToDay, isoToWallTime, wallTimeToIso } from '../../shared/time.ts';

const IST = 'Asia/Kolkata';

describe('time conversion', () => {
  it('stores IST wall time as the right UTC instant and reads it back', () => {
    expect(wallTimeToIso('2026-05-04T10:30', IST)).toBe('2026-05-04T05:00:00.000Z');
    expect(isoToWallTime('2026-05-04T05:00:00.000Z', IST)).toBe('2026-05-04T10:30');
  });
  it('handles the day changing between UTC and IST', () => {
    expect(wallTimeToIso('2026-01-01T02:00', IST)).toBe('2025-12-31T20:30:00.000Z');
    expect(isoToDay('2025-12-31T20:30:00.000Z', IST)).toBe('2026-01-01');
  });
  it('handles daylight saving in other zones', () => {
    expect(wallTimeToIso('2026-01-15T09:00', 'Europe/London')).toBe('2026-01-15T09:00:00.000Z');
    expect(wallTimeToIso('2026-07-15T09:00', 'Europe/London')).toBe('2026-07-15T08:00:00.000Z');
    expect(wallTimeToIso('2026-03-29T01:30', 'Europe/London')).toBeNull(); // Skipped by the clock change.
  });
  it('rejects incomplete and impossible values', () => {
    for (const bad of ['', '2026-05-04', '2026-02-30T10:00', '2026-13-01T10:00', 'tomorrow']) expect(wallTimeToIso(bad, IST)).toBeNull();
  });
  it('labels displayed times with the timezone', () => {
    expect(formatDateTime('2026-05-04T05:00:00.000Z', IST)).toMatch(/4 May 2026.*10:30 am IST/i);
    expect(formatDateTime(null, IST)).toBe('Not set');
  });
});
