import { describe, expect, it } from 'vitest';
import { statusOf } from './statusOf';

describe('statusOf', () => {
  it('reads the r72 lane and install words (STD-status-vocab)', () => {
    expect(statusOf('healthy')).toBe('healthy');
    expect(statusOf('degraded')).toBe('degraded');
    expect(statusOf('failing')).toBe('unhealthy');
    expect(statusOf('unknown')).toBe('unknown');
    expect(statusOf('waiting')).toBe('pending');
    expect(statusOf('refused')).toBe('blocked');
  });

  it('folds promotion statuses onto the lifecycle', () => {
    expect(statusOf('AWAITING_APPROVAL')).toBe('action-required');
    expect(statusOf('PENDING_RULES')).toBe('in-progress');
    expect(statusOf('COMPLETED')).toBe('complete');
    expect(statusOf('canceled')).toBe('cancelled');
  });
});
