import { describe, expect, it } from 'vitest';
import { formatCompact, formatInstant, formatNumber, formatSpan, formatTimeTick, granularityOf } from './format';
import { DAY, HOUR, MINUTE } from './scale';

describe('chart formatters', () => {
  it('writes every digit for the table and a short form for the axis', () => {
    expect(formatNumber(1234567.891)).toBe('1,234,567.89');
    expect(formatCompact(134_000)).toBe('134K');
    expect(formatCompact(0)).toBe('0');
    expect(formatNumber(NaN)).toBe('—');
    expect(formatNumber(0.00042)).toBe('0.00042');
  });
  it('writes a day as a date and a clock time as a time, in the zone asked for', () => {
    const t = Date.parse('2026-09-28T00:00:00Z');
    expect(formatTimeTick(t, DAY, 'UTC')).toMatch(/Sep 28|28 Sep/);
    expect(formatTimeTick(Date.parse('2026-09-28T14:30:00Z'), 15 * MINUTE, 'UTC')).toBe('14:30');
    expect(formatTimeTick(Date.parse('2026-09-28T14:30:00Z'), 15 * MINUTE, 'Asia/Kolkata')).toBe('20:00');
  });
  it('names the zone whenever a time is finer than a day', () => {
    expect(formatInstant(Date.parse('2026-09-28T14:30:00Z'), 'minute', 'UTC')).toContain('UTC');
    expect(formatInstant(Date.parse('2026-09-28T00:00:00Z'), 'day', 'UTC')).toContain('2026');
  });
  it('writes a span once, not two full dates', () => {
    const s = formatSpan(Date.parse('2026-09-01T00:00:00Z'), Date.parse('2026-09-30T00:00:00Z'), 'day', 'UTC');
    expect(s).toMatch(/1.*30.*2026/);
    expect(s.match(/2026/g)).toHaveLength(1);
  });
  it('reads a granularity off a step', () => {
    expect([DAY, 3 * HOUR, 5 * MINUTE, 15_000].map(granularityOf)).toEqual(['day', 'hour', 'minute', 'second']);
  });
});
