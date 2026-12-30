/**
 * The two seams the state hooks reach the product through, both set on
 * `KitProvider` (`router`, `storage`) and both with a working default, so the
 * hooks run in a test, a page with no router or a server render with no setup.
 *
 *  - `KitRouter`: how the address's query is read and changed, and how an
 *    in-app navigation is held while a page has unsaved changes. The default is
 *    the History API (`historyRouter`). A product with a router passes a small
 *    adapter over it (React Router, Next.js: see the `State and links` page).
 *  - `KitStorage`: where `usePersistedState` keeps a person's choices. The
 *    default is `localStorage`, every call in try/catch, falling back to memory
 *    when storage throws or is blocked (`browserStorage`). A product that keeps
 *    preferences on its server passes an adapter over its own cache.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useKit } from '../KitProvider';

/** How a query change lands in history: `push` adds an entry (Back returns to it); `replace` does not. */
export type HistoryMode = 'push' | 'replace';

/** The address's query as a router sees it, and how to change it. */
export interface KitSearch {
  /** The current query, with or without the leading `?` (`''` for none). */
  search: string;
  /** Changes the query only: the path and the hash stay. */
  setSearch: (search: string, how: HistoryMode) => void;
}

/**
 * The product's router, for the state hooks. Both members are hooks: they are
 * called once per render, in the same order, so the adapter is set once at the
 * root and never swapped while the app runs.
 */
export interface KitRouter {
  /** The query, re-rendering when it changes (Back and Forward included). */
  useSearch: () => KitSearch;
  /**
   * Holds an in-app navigation while `when` is true: call `ask()` and go on
   * only when it resolves `true`. Absent, only leaving the document is held
   * (the browser's own prompt, through `beforeunload`).
   */
  useBlocker?: (when: boolean, ask: () => Promise<boolean>) => void;
}

/** Where `usePersistedState` keeps values. Synchronous reads; a server-backed adapter reads its own cache. */
export interface KitStorage {
  /** The stored text for `key`, or `null`. Never throws. */
  get: (key: string) => string | null;
  /** Stores `value` under `key`. Never throws. */
  set: (key: string, value: string) => void;
  /** Forgets `key`. Never throws. */
  remove: (key: string) => void;
  /**
   * Another tab, or the server, changed a key (`null`: possibly every key).
   * Optional: without it `usePersistedState({ sync: true })` follows this tab only.
   */
  subscribe?: (listener: (key: string | null) => void) => () => void;
}

/* ------------------------------------------------------------------------ */
/* The History API router.                                                   */

const searchListeners = new Set<() => void>();
const notifySearch = () => { for (const l of [...searchListeners]) l(); };

function subscribeSearch(listener: () => void): () => void {
  searchListeners.add(listener);
  if (searchListeners.size === 1 && typeof window !== 'undefined') window.addEventListener('popstate', notifySearch);
  return () => {
    searchListeners.delete(listener);
    if (searchListeners.size === 0 && typeof window !== 'undefined') window.removeEventListener('popstate', notifySearch);
  };
}

const readSearch = () => (typeof window === 'undefined' ? '' : window.location.search);
/** No address on a server: every hook renders its default there and reads the address after hydration. */
const serverSearch = () => '';

function writeSearch(search: string, how: HistoryMode): void {
  if (typeof window === 'undefined') return;
  const q = search && !search.startsWith('?') ? `?${search}` : search;
  if (q === window.location.search || (q === '' && window.location.search === '?')) return;
  const url = `${window.location.pathname}${q}${window.location.hash}`;
  try {
    // The entry's own state is kept: another library (or the product) may own it.
    if (how === 'push') window.history.pushState(window.history.state, '', url);
    else window.history.replaceState(window.history.state, '', url);
  } catch (e) {
    // Safari throttles history calls (a SecurityError past 100 in 30 s); the
    // value is then not in the address, never lost from the screen's own render.
    if (import.meta.env?.DEV) console.warn('useUrlState: the browser refused a history update', e);
  }
  notifySearch();
}

function useHistorySearch(): KitSearch {
  const search = useSyncExternalStore(subscribeSearch, readSearch, serverSearch);
  return { search, setSearch: writeSearch };
}

/**
 * Same-document links (a hash route, `?tab=` on this page) are not covered by
 * `beforeunload`. While a page is dirty the History router holds a plain click
 * on such a link and asks first. A link to another document is left to the
 * browser's own prompt.
 */
function useHistoryBlocker(when: boolean, ask: () => Promise<boolean>): void {
  useLinkHold(when, ask);
}

/** The default router: the address bar through the History API. */
export const historyRouter: KitRouter = { useSearch: useHistorySearch, useBlocker: useHistoryBlocker };

/* ------------------------------------------------------------------------ */
/* The link hold (the History router's blocker).                             */

function sameDocumentTarget(a: HTMLAnchorElement): URL | null {
  if (a.target && a.target !== '_self') return null;
  if (a.hasAttribute('download')) return null;
  const href = a.getAttribute('href');
  if (href == null) return null;
  let to: URL;
  try { to = new URL(a.href, window.location.href); } catch { return null; }
  const here = new URL(window.location.href);
  if (to.origin !== here.origin || to.pathname !== here.pathname) return null;
  if (to.href === here.href) return null;
  return to;
}

/* Set while a held click is replayed after "Discard and leave", so it passes. */
let replaying = false;

function useLinkHold(when: boolean, ask: () => Promise<boolean>): void {
  const askRef = useRef(ask);
  askRef.current = ask;
  useEffect(() => {
    if (!when || typeof document === 'undefined') return undefined;
    const onClick = (e: MouseEvent) => {
      if (replaying || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a) return;
      const to = sameDocumentTarget(a);
      if (!to) return;
      // Held before the app's own handlers (a nav item's router push) see it.
      e.preventDefault();
      e.stopPropagation();
      void askRef.current().then((ok) => {
        if (!ok) return;
        if (!a.isConnected) { window.location.assign(to.href); return; }
        // The same click again, now let through, so the app's handlers run as they would have.
        replaying = true;
        try { a.click(); } finally { replaying = false; }
      });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [when]);
}

/* ------------------------------------------------------------------------ */
/* Storage.                                                                  */

/** The prefix the default storage adds, so the kit's keys never collide with the product's own. */
export const STORAGE_PREFIX = 'strata.';

/** A storage that lives in memory only: a test, a server render, or a browser that blocks storage. */
export function memoryStorage(): KitStorage {
  const map = new Map<string, string>();
  const listeners = new Set<(key: string | null) => void>();
  return {
    get: (k) => map.get(k) ?? null,
    set: (k, v) => { map.set(k, v); },
    remove: (k) => { map.delete(k); },
    subscribe: (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
  };
}

/**
 * `localStorage` under `strata.<key>`, each call in try/catch. When storage
 * throws (blocked cookies, a private window, a full quota) the value is kept
 * in memory for this page instead, so a choice still holds until reload.
 * `subscribe` follows other tabs through the `storage` event.
 */
export function browserStorage(prefix: string = STORAGE_PREFIX): KitStorage {
  const memory = new Map<string, string>();
  const ls = (): Storage | null => {
    try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
  };
  return {
    get(key) {
      if (memory.has(key)) return memory.get(key)!;
      try { return ls()?.getItem(prefix + key) ?? null; } catch { return null; }
    },
    set(key, value) {
      try {
        const s = ls();
        if (!s) throw new Error('no storage');
        s.setItem(prefix + key, value);
        memory.delete(key);
      } catch { memory.set(key, value); }
    },
    remove(key) {
      memory.delete(key);
      try { ls()?.removeItem(prefix + key); } catch { /* blocked: nothing stored there */ }
    },
    subscribe(listener) {
      if (typeof window === 'undefined') return () => {};
      const on = (e: StorageEvent) => {
        if (e.key === null) listener(null);
        else if (e.key.startsWith(prefix)) listener(e.key.slice(prefix.length));
      };
      window.addEventListener('storage', on);
      return () => window.removeEventListener('storage', on);
    },
  };
}

const defaultStorage = browserStorage();

/** The router the hooks use: the provider's, else the History API. */
export function useKitRouter(): KitRouter {
  return useKit().router ?? historyRouter;
}

/** The storage the hooks use: the provider's, else `localStorage` with the memory fallback. */
export function useKitStorage(): KitStorage {
  return useKit().storage ?? defaultStorage;
}
