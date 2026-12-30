import { describe, expect, it, vi } from 'vitest';
import * as kit from './index';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as dialog from './Dialog';
import * as toast from './Toast';
import * as testing from './testing';

describe('test-only helpers stay out of the public index', () => {
  it('the kit index exports no `__` name', () => {
    expect(Object.keys(kit).filter((k) => k.startsWith('__'))).toEqual([]);
  });
  it('`@iluisa/strata/kit/testing` exports the three resets, what the announcer says and the accessibility checks', () => {
    expect(Object.keys(testing).sort()).toEqual([
      'AXE_TAGS', '__resetDialogsForTests', '__resetProbesForTests', '__resetToastsForTests',
      'announcerText', 'axeCheck', 'contrastRatio', 'focusableInsideAriaHidden', 'labelInNameMismatches',
    ]);
  });
  it('`kit/Dialog` and `kit/Toast` export no reset (the `./kit/*` subpaths reach them)', () => {
    expect(Object.keys(dialog).filter((k) => k.startsWith('__'))).toEqual([]);
    expect(Object.keys(toast).filter((k) => k.startsWith('__'))).toEqual([]);
  });
  it('the internal registry is closed to importers', () => {
    const exp = JSON.parse(readFileSync(resolve(__dirname, '../../package.json'), 'utf8')).exports;
    expect(exp['./kit/internal/*']).toBeNull();
  });
  it('the resets still clear what the hosts read', async () => {
    const { confirmDialog } = dialog;
    const p = confirmDialog({ title: 'Delete?', confirmLabel: 'Delete' });
    testing.__resetDialogsForTests();
    await expect(p).resolves.toBe(false);
  });
  it('the probe reset forgets probeOnce answers, in memory and (unless memoryOnly) in sessionStorage', async () => {
    const { probeOnce } = await import('./availability');
    const store = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      get length() { return store.size; },
      key: (i: number) => [...store.keys()][i] ?? null,
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    });
    try {
      const off = { available: false, reason: 'Off', needs: [] };
      let calls = 0;
      const probe = async () => { calls += 1; return off; };
      await probeOnce('feature', probe);
      await probeOnce('feature', probe);
      expect(calls).toBe(1);
      testing.__resetProbesForTests({ memoryOnly: true });
      await probeOnce('feature', probe);
      expect(calls).toBe(1); // a reload: the stored "not available" answer still holds
      testing.__resetProbesForTests();
      expect(store.size).toBe(0);
      await probeOnce('feature', probe);
      expect(calls).toBe(2);
    } finally {
      testing.__resetProbesForTests();
      vi.unstubAllGlobals();
    }
  });
});
