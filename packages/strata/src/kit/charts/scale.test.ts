import { describe, expect, it } from 'vitest';
import { binaryStep, bucketLabelIndices, barThickness, niceDomain, niceStep, timeTicks, zoneOffset, DAY, HOUR, MINUTE } from './scale';

describe('nice ticks', () => {
  it('steps by 1, 2 or 5 × 10ⁿ', () => {
    expect([0.7, 1, 1.3, 2, 2.4, 4.9, 5, 7, 12, 180, 0.031].map(niceStep)).toEqual([1, 1, 2, 2, 5, 5, 5, 10, 20, 200, 0.05]);
  });
  it('widens the domain to round ticks and starts a quantity at zero', () => {
    expect(niceDomain(12, 134_000, 4)).toEqual({ min: 0, max: 150_000, step: 50_000, ticks: [0, 50_000, 100_000, 150_000] });
    expect(niceDomain(0.12, 0.93, 4).ticks).toEqual([0, 0.5, 1]);
  });
  it('keeps tick values free of floating-point noise', () => {
    expect(niceDomain(0, 0.3, 3).ticks).toEqual([0, 0.1, 0.2, 0.3]);
  });
  it('gives a flat or empty series a real axis', () => {
    expect(niceDomain(0, 0, 4).ticks).toEqual([0, 0.5, 1]);
    expect(niceDomain(7, 7, 4).max).toBeGreaterThanOrEqual(7);
    expect(niceDomain(-3, -3, 4).max).toBe(0);
  });
  it('crosses zero for negative values', () => {
    expect(niceDomain(-40, 90, 4).ticks).toEqual([-50, 0, 50, 100]);
  });
  it('may leave zero out when asked', () => {
    expect(niceDomain(95, 100, 4, false).min).toBeGreaterThan(90);
  });
});

describe('byte ticks', () => {
  it('steps in powers of two of the unit', () => {
    const MiB = 1024 ** 2;
    expect(binaryStep(150 * MiB)).toBe(256 * MiB);
    expect(binaryStep(100 * MiB)).toBe(128 * MiB);
    expect(niceDomain(0, 500 * MiB, 4, true, binaryStep).ticks.map((t) => t / MiB)).toEqual([0, 128, 256, 384, 512]);
  });
});

describe('time ticks', () => {
  const start = Date.parse('2026-09-01T00:00:00Z');
  it('picks a calendar step that fits the width', () => {
    const { step, ticks } = timeTicks(start, start + 29 * DAY, 5, 'UTC');
    expect(step).toBe(7 * DAY);
    expect(ticks.length).toBeLessThanOrEqual(6);
    expect(ticks[0]).toBe(start);
  });
  it('lands on round clock times in the display zone', () => {
    const from = Date.parse('2026-09-30T13:07:00Z');
    const { step, ticks } = timeTicks(from, from + HOUR, 5, 'UTC');
    expect(step).toBe(15 * MINUTE);
    expect(new Date(ticks[0]).toISOString()).toBe('2026-09-30T13:15:00.000Z');
  });
  it('aligns days to midnight in a zone that is not UTC', () => {
    const from = Date.parse('2026-09-01T00:00:00Z');
    const { ticks } = timeTicks(from, from + 10 * DAY, 12, 'America/New_York');
    // Midnight in New York is 04:00 UTC in September.
    expect(new Date(ticks[0]).toISOString()).toBe('2026-09-01T04:00:00.000Z');
  });
  it('knows a zone offset', () => {
    expect(zoneOffset(Date.parse('2026-09-01T00:00:00Z'), 'UTC')).toBe(0);
    expect(zoneOffset(Date.parse('2026-09-01T00:00:00Z'), 'Asia/Kolkata')).toBe(5.5 * HOUR);
  });
});

describe('bars', () => {
  it('labels every k-th bucket, counted back from the latest', () => {
    expect(bucketLabelIndices(30, 5, true)).toEqual([1, 8, 15, 22, 29]);
    expect(bucketLabelIndices(4, 10)).toEqual([0, 1, 2, 3]);
    expect(bucketLabelIndices(0, 4)).toEqual([]);
  });
  it('never lets a bar fill its slot or pass 24 px', () => {
    expect(barThickness(100)).toBe(24);
    expect(barThickness(10)).toBeCloseTo(6.4);
    expect(barThickness(30, 3)).toBeCloseTo((24 - 4) / 3);
  });
});
