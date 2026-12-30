import { describe, expect, it } from 'vitest';
import * as availability from './availability';
import { gateFrom404, isRouteMissing, parseAvailability } from './availability';

describe('the availability helpers', () => {
  it('tell a missing route from a missing object', () => {
    expect(isRouteMissing({ status: 404, body: '404 page not found' })).toBe(true);
    expect(isRouteMissing({ status: 404 })).toBe(true);
    expect(isRouteMissing({ status: 501, body: { code: 'not_implemented' } })).toBe(true);
    expect(isRouteMissing({ status: 404, body: { problem: { schema: 'problem.v1', code: 'http_404' } } })).toBe(true);
    expect(isRouteMissing({ status: 404, body: { code: 'service_not_found' } })).toBe(false);
    expect(isRouteMissing({ status: 404, body: { error: 'not found' } })).toBe(false);
  });

  it('turn a missing route into the gate shape and rethrow anything else', () => {
    const needs = [{ what: 'A signing key', who: 'org admin' }];
    expect(gateFrom404({ status: 404 }, { reason: 'Signing is off.', needs })).toEqual({ available: false, reason: 'Signing is off.', needs });
    expect(parseAvailability({ available: false, reason: 'Off' })).toEqual({ available: false, reason: 'Off', needs: [] });
    const other = { status: 500 };
    expect(() => gateFrom404(other, {})).toThrow();
  });

  it('export no test-only helper', () => {
    expect(Object.keys(availability).sort()).toEqual(['gateFrom404', 'isRouteLevelProblem', 'isRouteMissing', 'parseAvailability', 'probeOnce']);
  });
});
