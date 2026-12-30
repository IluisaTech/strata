/**
 * A person's own choice that should still hold next visit: a collapsed panel,
 * a column width, a density, the last-used view. Not shared in a link (that is
 * `useUrlState`) and not data (that is the app's server state).
 *
 *   const [open, setOpen] = usePersistedState('runs.filters-open', true);
 *
 * Values go through the `KitProvider` storage (`localStorage` under
 * `strata.<key>` by default, falling back to memory when storage is blocked).
 * Each value is stored with a version. When the shape of a value changes, raise
 * `version` and pass `migrate`; without it an older value is dropped and the
 * default shows. A stored value that fails `validate` is dropped the same way:
 * a stale or tampered value never reaches the screen.
 *
 * `sync: true` follows changes made in another tab (or pushed by a server
 * adapter). Off by default: a panel collapsing because of a click in another
 * window is a surprise.
 *
 * On a server the default renders; the stored value shows after hydration.
 */
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useKitStorage, type KitStorage } from './adapters';

export interface PersistedStateOptions<T> {
  /** The value's shape version. Default 1. Raise it when the shape changes. */
  version?: number;
  /** Turns a value stored under an older `version` into the current shape; `undefined` drops it. */
  migrate?: (stored: unknown, fromVersion: number) => T | undefined;
  /** Whether a stored value is usable; a value that fails shows the default. */
  validate?: (value: unknown) => value is T;
  /** Follow changes from other tabs (and a server adapter). Default false. */
  sync?: boolean;
}

export type PersistedStateSetter<T> = (next: T | ((current: T) => T)) => void;

interface Envelope { v: number; d: unknown }

/* Same-tab listeners per storage and key: two components on one key agree. */
const listeners = new WeakMap<KitStorage, Map<string, Set<() => void>>>();
function keyListeners(storage: KitStorage, key: string): Set<() => void> {
  let byKey = listeners.get(storage);
  if (!byKey) { byKey = new Map(); listeners.set(storage, byKey); }
  let set = byKey.get(key);
  if (!set) { set = new Set(); byKey.set(key, set); }
  return set;
}
function notify(storage: KitStorage, key: string): void {
  for (const l of [...keyListeners(storage, key)]) l();
}

/**
 * The stored value, or `undefined` when nothing usable is stored. A value
 * written by hand before versions (plain JSON, not an envelope) reads as
 * version 0.
 */
export function readPersisted<T>(raw: string | null, opts: PersistedStateOptions<T>): T | undefined {
  if (raw == null) return undefined;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return undefined; }
  const version = opts.version ?? 1;
  let stored: unknown;
  let from: number;
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && typeof (parsed as Envelope).v === 'number' && 'd' in (parsed as object)) {
    stored = (parsed as Envelope).d;
    from = (parsed as Envelope).v;
  } else {
    stored = parsed;
    from = 0;
  }
  let value: unknown = stored;
  if (from !== version) {
    if (!opts.migrate) return undefined;
    try { value = opts.migrate(stored, from); } catch { return undefined; }
    if (value === undefined) return undefined;
  }
  if (opts.validate && !opts.validate(value)) return undefined;
  return value as T;
}

/** A value kept for this person across visits. Returns `[value, set, { reset }]`. */
export function usePersistedState<T>(
  key: string,
  defaultValue: T,
  options: PersistedStateOptions<T> = {},
): [T, PersistedStateSetter<T>, { reset: () => void }] {
  const storage = useKitStorage();
  const sync = options.sync ?? false;

  const subscribe = useCallback((onChange: () => void) => {
    const own = keyListeners(storage, key);
    own.add(onChange);
    const off = sync && storage.subscribe
      ? storage.subscribe((k) => { if (k === null || k === key) onChange(); })
      : undefined;
    return () => { own.delete(onChange); off?.(); };
  }, [storage, key, sync]);

  const raw = useSyncExternalStore(subscribe, () => storage.get(key), () => null);

  const live = useRef(options);
  live.current = options;
  const defaultRef = useRef(defaultValue);
  defaultRef.current = defaultValue;

  const value = useMemo(() => {
    const v = readPersisted<T>(raw, live.current);
    return v === undefined ? defaultRef.current : v;
  }, [raw]);

  const valueRef = useRef(value);
  valueRef.current = value;

  // A stored value that migrated is written back in the current shape once, so
  // the migration runs on one visit, not every render of every visit.
  useEffect(() => {
    if (raw == null) return;
    const version = live.current.version ?? 1;
    try {
      const parsed = JSON.parse(raw) as Partial<Envelope> | null;
      if (parsed && typeof parsed === 'object' && parsed.v === version) return;
    } catch { /* unreadable: dropped below */ }
    const v = readPersisted<T>(raw, live.current);
    if (v === undefined) storage.remove(key);
    else storage.set(key, JSON.stringify({ v: version, d: v }));
    notify(storage, key);
  }, [raw, storage, key]);

  const set = useCallback<PersistedStateSetter<T>>((next) => {
    const current = valueRef.current;
    const v = typeof next === 'function' ? (next as (c: T) => T)(current) : next;
    let text: string;
    try { text = JSON.stringify({ v: live.current.version ?? 1, d: v }); } catch { return; }
    storage.set(key, text);
    valueRef.current = v;
    notify(storage, key);
  }, [storage, key]);

  const reset = useCallback(() => {
    storage.remove(key);
    valueRef.current = defaultRef.current;
    notify(storage, key);
  }, [storage, key]);

  return [value, set, useMemo(() => ({ reset }), [reset])];
}
