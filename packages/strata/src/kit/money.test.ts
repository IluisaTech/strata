import { describe, expect, it } from 'vitest';
import { formatUsd } from './money';

describe('formatUsd', () => {
  it('keeps one shape down a column', () => {
    expect(formatUsd(8064, { whole: true })).toBe('$8,064');
    expect(formatUsd(0, { whole: true })).toBe('$0');
    expect(formatUsd(0)).toBe('$0.00');
    expect(formatUsd(3200.43)).toBe('$3,200.43');
    expect(formatUsd(null)).toBe('—');
  });
});
