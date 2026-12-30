/**
 * State that belongs in the address: what a person would send a colleague, or
 * expect Back to undo. A tab, a filter, a sort, a page of results, a map view.
 *
 *   const [status, setStatus] = useUrlState('status', url.enum(STATUSES), 'all');
 *
 * The value is read from the query through the `KitProvider` router (the
 * History API by default). Text that does not parse shows the default; a
 * value equal to the default is left out of the address. The setter takes a
 * value or a function of the current value.
 *
 * Replace or push. Refining what is shown (filter text, a filter, the sort, a
 * map's pan and zoom) replaces the entry, so Back leaves the page instead of
 * stepping through every keystroke. Going somewhere (a tab, a page of results,
 * an opened item) pushes, so Back returns. The default is `replace`; pass
 * `{ history: 'push' }` on the hook or on one call.
 *
 * On a server there is no address: the hook renders the default there and
 * the address's value after hydration.
 */
import { useCallback, useMemo, useRef } from 'react';
import { useKitRouter, type HistoryMode, type KitSearch } from './adapters';
import { getParam, setParams, type UrlCodec } from './codecs';

export interface UrlStateOptions {
  /** How a change lands in history. Default `replace`: see the module note. */
  history?: HistoryMode;
}

export type UrlStateSetter<T> = (next: T | ((current: T) => T), opts?: UrlStateOptions) => void;

/* Several setters called in one event (a filter and the page going back to 1)
   compose into one query and one history entry: the second write starts from
   the first's query, and a write after a push in the same tick replaces the
   entry the push made instead of adding another. */
let pendingSearch: string | null = null;
let pendingPushed = false;
function startTick(): void {
  if (pendingSearch !== null) return;
  queueMicrotask(() => { pendingSearch = null; pendingPushed = false; });
}

function commit(router: KitSearch, changes: Record<string, string | null>, how: HistoryMode): void {
  const base = pendingSearch ?? router.search;
  const next = setParams(base, changes);
  if (next === base) return;
  startTick();
  pendingSearch = next;
  const mode: HistoryMode = how === 'push' && !pendingPushed ? 'push' : 'replace';
  if (how === 'push') pendingPushed = true;
  router.setSearch(next, mode);
}

function decode<T>(raw: string | null, codec: UrlCodec<T>, fallback: T): T {
  if (raw === null) return fallback;
  const v = codec.read(raw);
  return v === undefined ? fallback : v;
}

/** One value in the address. Returns `[value, set]`. */
export function useUrlState<T>(
  key: string,
  codec: UrlCodec<T>,
  defaultValue: T,
  options: UrlStateOptions = {},
): [T, UrlStateSetter<T>] {
  const router = useKitRouter().useSearch();
  const raw = getParam(router.search, key);
  // The default is compared by its written text, so an array or object default
  // written inline does not make every render a new value.
  const defaultText = codec.write(defaultValue);
  const value = useMemo(() => decode(raw, codec, defaultValue), [raw, defaultText]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = useRef({ router, value, codec, defaultValue, defaultText, history: options.history ?? 'replace' as HistoryMode });
  live.current = { router, value, codec, defaultValue, defaultText, history: options.history ?? 'replace' };

  const set = useCallback<UrlStateSetter<T>>((next, opts) => {
    const l = live.current;
    const current = pendingSearch !== null ? decode(getParam(pendingSearch, key), l.codec, l.defaultValue) : l.value;
    const v = typeof next === 'function' ? (next as (c: T) => T)(current) : next;
    const text = l.codec.write(v);
    commit(l.router, { [key]: text === l.defaultText ? null : text }, opts?.history ?? l.history);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return [value, set];
}

/** One field of `useUrlStates`: the codec, the default, and (optionally) how its changes land. */
export interface UrlField<T> {
  codec: UrlCodec<T>;
  default: T;
  history?: HistoryMode;
}

type Values<S> = { [K in keyof S]: S[K] extends UrlField<infer T> ? T : never };

/**
 * Several values in the address that change together: a list's query, filters,
 * sort and page. `set` takes the fields that change; one call is one history
 * entry, pushed when any changed field pushes. `prefix` namespaces the keys,
 * for two lists on one page (`prefix: 'runs.'` → `?runs.q=`).
 */
export function useUrlStates<S extends Record<string, UrlField<any>>>( // eslint-disable-line @typescript-eslint/no-explicit-any
  schema: S,
  options: { prefix?: string } = {},
): [Values<S>, (changes: Partial<Values<S>>, opts?: UrlStateOptions) => void] {
  const prefix = options.prefix ?? '';
  const router = useKitRouter().useSearch();
  const keys = Object.keys(schema);
  const raws = keys.map((k) => getParam(router.search, prefix + k));
  const sig = raws.map((r) => (r === null ? '\u0000' : r)).join('\u0001')
    + '\u0002' + keys.map((k) => schema[k].codec.write(schema[k].default)).join('\u0001');
  const values = useMemo(() => {
    const out: Record<string, unknown> = {};
    keys.forEach((k, i) => { out[k] = decode(raws[i], schema[k].codec, schema[k].default); });
    return out as Values<S>;
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = useRef({ router, schema });
  live.current = { router, schema };

  const set = useCallback((changes: Partial<Values<S>>, opts?: UrlStateOptions) => {
    const { router: r, schema: sc } = live.current;
    const out: Record<string, string | null> = {};
    let how: HistoryMode = 'replace';
    for (const [k, v] of Object.entries(changes)) {
      const field = sc[k];
      if (!field) continue;
      const text = field.codec.write(v);
      out[prefix + k] = text === field.codec.write(field.default) ? null : text;
      if (field.history === 'push') how = 'push';
    }
    if (Object.keys(out).length === 0) return;
    commit(r, out, opts?.history ?? how);
  }, [prefix]);

  return [values, set];
}
