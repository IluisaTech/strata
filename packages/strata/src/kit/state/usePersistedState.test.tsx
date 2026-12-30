// @vitest-environment jsdom
/**
 * usePersistedState: one storage seam, try/catch with a memory fallback,
 * versioned values with migrate, validation that fails closed, optional
 * cross-tab sync, and the default on a server render.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KitProvider, KIT_DEFAULTS } from '../KitProvider';
import { browserStorage, memoryStorage, type KitStorage } from './adapters';
import { usePersistedState, type PersistedStateOptions } from './usePersistedState';

function Toggle({ storageKey = 'panel', opts }: { storageKey?: string; opts?: PersistedStateOptions<boolean> }) {
  const [open, setOpen, { reset }] = usePersistedState(storageKey, true, opts);
  return (
    <>
      <button type="button" onClick={() => setOpen((o) => !o)}>{open ? 'open' : 'closed'}</button>
      <button type="button" onClick={reset}>Reset</button>
    </>
  );
}
const withStorage = (storage: KitStorage, node: React.ReactNode) => <KitProvider value={{ ...KIT_DEFAULTS, storage }}>{node}</KitProvider>;

afterEach(() => { cleanup(); vi.restoreAllMocks(); window.localStorage.clear(); });

describe('usePersistedState', () => {
  it('stores under strata.<key> in a versioned envelope, and two readers agree', async () => {
    render(<><Toggle /><Toggle /></>);
    await userEvent.click(screen.getAllByRole('button', { name: 'open' })[0]);
    expect(window.localStorage.getItem('strata.panel')).toBe('{"v":1,"d":false}');
    expect(screen.getAllByRole('button', { name: 'closed' })).toHaveLength(2);
    await userEvent.click(screen.getAllByRole('button', { name: 'Reset' })[0]);
    expect(window.localStorage.getItem('strata.panel')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'open' })).toHaveLength(2);
  });

  it('storage that throws falls back to memory: the choice holds, nothing throws', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('quota', 'QuotaExceededError'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('blocked', 'SecurityError'); });
    render(withStorage(browserStorage(), <Toggle />));
    await userEvent.click(screen.getByRole('button', { name: 'open' }));
    expect(screen.getByRole('button', { name: 'closed' })).toBeTruthy();
  });

  it('a value from an older version is migrated once and written back', () => {
    const s = memoryStorage();
    s.set('panel', '"collapsed"'); // a hand-written value from before versions: version 0
    const migrate = vi.fn((stored: unknown) => (stored === 'collapsed' ? false : undefined));
    render(withStorage(s, <Toggle opts={{ version: 2, migrate }} />));
    expect(screen.getByRole('button', { name: 'closed' })).toBeTruthy();
    expect(s.get('panel')).toBe('{"v":2,"d":false}');
  });

  it('planted regression: a wrong-version value without migrate is dropped, not shown', () => {
    const s = memoryStorage();
    s.set('panel', '{"v":1,"d":false}');
    render(withStorage(s, <Toggle opts={{ version: 2 }} />));
    expect(screen.getByRole('button', { name: 'open' })).toBeTruthy();
    expect(s.get('panel')).toBeNull();
  });

  it('planted regression: a value that fails validate shows the default', () => {
    const s = memoryStorage();
    s.set('panel', '{"v":1,"d":"<img src=x onerror=alert(1)>"}');
    render(withStorage(s, <Toggle opts={{ validate: (v): v is boolean => typeof v === 'boolean' }} />));
    expect(screen.getByRole('button', { name: 'open' })).toBeTruthy();
  });

  it('unreadable JSON shows the default', () => {
    window.localStorage.setItem('strata.panel', '{nope');
    render(<Toggle />);
    expect(screen.getByRole('button', { name: 'open' })).toBeTruthy();
  });

  it('sync: true follows another tab; off by default it does not', () => {
    render(<><Toggle storageKey="a" opts={{ sync: true }} /><Toggle storageKey="b" /></>);
    act(() => {
      window.localStorage.setItem('strata.a', '{"v":1,"d":false}');
      window.localStorage.setItem('strata.b', '{"v":1,"d":false}');
      window.dispatchEvent(new StorageEvent('storage', { key: 'strata.a' }));
      window.dispatchEvent(new StorageEvent('storage', { key: 'strata.b' }));
    });
    const [a, b] = screen.getAllByRole('button').filter((x) => x.textContent !== 'Reset');
    expect(a.textContent).toBe('closed');
    // Not subscribed: it re-reads only on its own next render.
    expect(b.textContent).toBe('open');
  });

  it('a server render shows the default', () => {
    window.localStorage.setItem('strata.panel', '{"v":1,"d":false}');
    expect(renderToString(<Toggle />)).toContain('open');
  });
});
