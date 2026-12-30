/**
 * `GeoMap`'s loading contract: the app translates its API into map rows; this
 * store owns the timing, the cache and the state. Pure (no React, no map
 * engine), so the shell's tables and status chrome, the canvas and the tests
 * all read the same rows.
 *
 * Two shapes on one `source` object, sharing one keyed store:
 *  - **pull**, `load({ bbox, zoom, center, time, signal, tile? })`: called when
 *    the view settles (debounced), aborting the call before it; optionally per
 *    tile with an LRU cache, so panning back costs nothing; `refreshMs` polls;
 *  - **push**, `subscribe(view, push)`: opened for each settled view, closed
 *    when the view changes; `push` takes upserts, removals or a replacement.
 *
 * Rules it keeps:
 *  - **never an empty flash**: the rows on screen stay until their
 *    replacement lands; a tiled cover holds the previous rows until every
 *    tile of the new one is in; a failed load keeps the last good rows;
 *  - **a stale answer never lands**: a response to an aborted call is dropped
 *    even when the app ignored the signal;
 *  - **outside the zoom range nothing is called** and the layer says which
 *    way to zoom;
 *  - **a hidden page polls nothing** and resumes with one call;
 *  - rows are keyed by the layer's `rowKey` (else `id`), so a row that comes
 *    back changed is updated in place, never drawn twice.
 */
import { tileBBox, tileKey, tilesFor, type BBox, type TileId } from './geodesy';
import type { GeoJsonCollection, LonLat } from './model';

/** What the map shows: the bounds, zoom and centre (and the time, if the map has one). */
export interface GeoView {
  /** `[west, south, east, north]`; west is greater than east across the antimeridian. */
  bbox: BBox;
  zoom: number;
  center: LonLat;
  time?: number;
}

export interface GeoTile extends TileId {
  bbox: BBox;
}

export interface GeoLoadArgs extends GeoView {
  /** Aborted when the view moves on; a response after that is dropped anyway. */
  signal: AbortSignal;
  /** Tiled sources: the tile asked for (load only what is inside `tile.bbox`). */
  tile?: GeoTile;
}

/** Rows for the layer, or a FeatureCollection for a lines or areas layer. */
export type GeoLoadResult<T> = readonly T[] | GeoJsonCollection;

export interface GeoUpdate<T> {
  upsert?: readonly T[];
  remove?: readonly (string | number)[];
  replace?: readonly T[];
}

export interface GeoSource<T = unknown> {
  /** Pull: the rows for a view (or a tile of it). */
  load?: (args: GeoLoadArgs) => Promise<GeoLoadResult<T>> | GeoLoadResult<T>;
  /** Push: called for each settled view; return the unsubscribe. */
  subscribe?: (view: GeoView, push: (update: GeoUpdate<T>) => void) => () => void;
  /** Call `load` again for the current view every so often (at least 1000 ms). */
  refreshMs?: number;
  /** Load per tile: `true` at the view's zoom, or a fixed tile zoom and an LRU size (default 128 tiles). */
  tiled?: boolean | { zoom?: number; cache?: number };
  /** Wait this long after the view stops moving (default 250 ms). */
  debounceMs?: number;
  /** Say the data is stale after this long without new rows (default 3 × `refreshMs`, or 30 s for `subscribe`). */
  staleAfterMs?: number;
  /**
   * Find across everything the source holds, not only what is loaded for the
   * view: the map's Find calls it (debounced, cancelled by the next query) and
   * lists its hits beside the loaded matches. Without it Find says it searches
   * what is loaded.
   */
  search?: (query: string, opts: { signal: AbortSignal }) => Promise<readonly GeoSearchHit[]> | readonly GeoSearchHit[];
  /** Where a hit with no `position` is now (Find moves there, then the view loads it). */
  locate?: (key: string, opts: { signal: AbortSignal }) => Promise<LonLat | null> | LonLat | null;
}

/** One hit from a source's `search`. */
export interface GeoSearchHit {
  /** The row's key (the layer's `rowKey`), so the row is chosen once its view loads. */
  key: string | number;
  /** The words shown (and said) for the hit: the row's name. */
  label: string;
  /** A second line ("Boston to Denver"). */
  detail?: string;
  /** Where it is, if the search knows; else `locate` is asked. */
  position?: LonLat;
}

export const MIN_REFRESH_MS = 1000;
export const DEFAULT_DEBOUNCE_MS = 250;
export const DEFAULT_TILE_CACHE = 128;
export const MAX_IN_FLIGHT = 6;
export const MAX_TILES = 64;
export const SUBSCRIBE_STALE_MS = 30_000;

export interface SourceState<T> {
  /** The rows to draw and list. */
  rows: T[];
  /** A call is out (the map shows its bar after a moment). */
  loading: boolean;
  /** The last call failed (`null` when not); the rows are the last good ones. */
  error: unknown;
  /** No new rows for `staleAfterMs`. */
  stale: boolean;
  /** Outside the layer's zoom range: `in` or `out` is the way to go. */
  zoom: 'in' | 'out' | null;
  /** When rows last arrived (ms since the epoch). */
  updatedAt: number | null;
  version: number;
}

/** Whether the page is hidden, and a way to hear when that changes. */
export interface Visibility {
  hidden: () => boolean;
  listen: (cb: () => void) => () => void;
}

const documentVisibility: Visibility = {
  hidden: () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
  listen: (cb) => {
    if (typeof document === 'undefined') return () => {};
    document.addEventListener('visibilitychange', cb);
    return () => document.removeEventListener('visibilitychange', cb);
  },
};

export interface StoreOptions<T> {
  keyOf: (row: T, index: number) => string;
  minZoom?: number;
  maxZoom?: number;
  visibility?: Visibility;
}

/** The rows of a load result. */
export function rowsOf<T>(result: GeoLoadResult<T> | null | undefined): T[] {
  if (!result) return [];
  if (Array.isArray(result)) return [...(result as T[])];
  const fc = result as GeoJsonCollection;
  return Array.isArray(fc.features) ? (fc.features as unknown as T[]) : [];
}

type Timer = ReturnType<typeof setTimeout>;

export class SourceStore<T> {
  private readonly source: GeoSource<T>;
  private readonly opts: StoreOptions<T>;
  private readonly vis: Visibility;
  private view: GeoView | null = null;
  private settled = false;
  private debounce: Timer | undefined;
  private refreshTimer: Timer | undefined;
  private staleTimer: Timer | undefined;
  private ctrl: AbortController | null = null;
  private shown = new Map<string, T>();
  private readonly tiles = new Map<string, T[]>();
  private readonly inflight = new Map<string, AbortController>();
  private queue: GeoTile[] = [];
  private cover: GeoTile[] = [];
  private held: Map<string, T> | null = null;
  private readonly failed = new Map<string, unknown>();
  private unsub: (() => void) | null = null;
  private offVisibility: () => void;
  private readonly listeners = new Set<() => void>();
  private state: SourceState<T> = { rows: [], loading: false, error: null, stale: false, zoom: null, updatedAt: null, version: 0 };
  private destroyed = false;

  constructor(source: GeoSource<T>, opts: StoreOptions<T>) {
    if (!source || (typeof source.load !== 'function' && typeof source.subscribe !== 'function')) {
      throw new Error('A map source needs load, subscribe, or both.');
    }
    this.source = source;
    this.opts = opts;
    this.vis = opts.visibility ?? documentVisibility;
    this.offVisibility = this.vis.listen(() => this.onVisibility());
  }

  // ---------------------------------------------------------------- reading

  getState = (): SourceState<T> => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  /** How many tiles are cached (tests and the harness read it). */
  get cachedTiles(): string[] { return [...this.tiles.keys()]; }

  private get tiled(): { zoom?: number; cache: number } | null {
    const t = this.source.tiled;
    if (!t) return null;
    return { zoom: typeof t === 'object' ? t.zoom : undefined, cache: Math.max(1, (typeof t === 'object' && t.cache) || DEFAULT_TILE_CACHE) };
  }

  private get refreshMs(): number | null {
    const r = this.source.refreshMs;
    return typeof r === 'number' && r > 0 && typeof this.source.load === 'function' ? Math.max(MIN_REFRESH_MS, r) : null;
  }

  private get staleAfter(): number | null {
    if (typeof this.source.staleAfterMs === 'number' && this.source.staleAfterMs > 0) return this.source.staleAfterMs;
    const r = this.refreshMs;
    if (r) return 3 * r;
    return this.source.subscribe ? SUBSCRIBE_STALE_MS : null;
  }

  private emit(patch: Partial<SourceState<T>>) {
    if (this.destroyed) return;
    this.state = { ...this.state, ...patch, version: this.state.version + 1 };
    for (const l of [...this.listeners]) l();
  }

  private publishRows(extra: Partial<SourceState<T>> = {}) {
    this.emit({ rows: [...this.shown.values()], ...extra });
  }

  // ---------------------------------------------------------------- the view

  /** The map moved: settle after the debounce (the first view at once). */
  setView(view: GeoView): void {
    if (this.destroyed) return;
    clearTimeout(this.debounce);
    if (!this.settled) { this.settled = true; this.settle(view); return; }
    const wait = Math.max(0, this.source.debounceMs ?? DEFAULT_DEBOUNCE_MS);
    this.debounce = setTimeout(() => this.settle(view), wait);
  }

  /** Load again now (Retry): failed tiles are asked for again. */
  retry(): void {
    if (this.destroyed || !this.view) return;
    this.failed.clear();
    this.emit({ error: null });
    this.settle(this.view);
  }

  destroy(): void {
    this.abortAll();
    this.unsub?.();
    this.unsub = null;
    clearTimeout(this.debounce); clearTimeout(this.refreshTimer); clearTimeout(this.staleTimer);
    this.offVisibility();
    this.listeners.clear();
    this.destroyed = true;
  }

  private tileZoom(z: number): number {
    const fixed = this.tiled?.zoom;
    const zz = typeof fixed === 'number' ? fixed : Math.floor(z);
    return Math.max(this.opts.minZoom !== undefined ? Math.ceil(this.opts.minZoom) : 0, Math.min(this.opts.maxZoom !== undefined ? Math.floor(this.opts.maxZoom) : 24, zz));
  }

  private settle(view: GeoView) {
    if (this.destroyed) return;
    this.view = view;
    clearTimeout(this.refreshTimer);
    const { minZoom, maxZoom } = this.opts;
    if (minZoom !== undefined && view.zoom < minZoom) { this.outOfRange('in'); return; }
    if (maxZoom !== undefined && view.zoom > maxZoom) { this.outOfRange('out'); return; }
    let cover: GeoTile[] | null = null;
    if (this.tiled && this.source.load) {
      const ids = tilesFor(view.bbox, this.tileZoom(view.zoom), MAX_TILES);
      if (!ids) { this.outOfRange('in'); return; }
      cover = ids.map((t) => ({ ...t, bbox: tileBBox(t) }));
    }
    if (this.state.zoom) this.emit({ zoom: null });
    if (this.vis.hidden()) return; // resumed by onVisibility
    this.open(view);
    if (cover) this.loadTiles(cover, false);
    else if (this.source.load) this.loadView(view);
  }

  private open(view: GeoView) {
    if (!this.source.subscribe) return;
    this.unsub?.();
    this.unsub = null;
    let live = true;
    const off = this.source.subscribe(view, (u) => { if (live) this.push(u); });
    this.unsub = () => { live = false; try { off?.(); } catch { /* the app's unsubscribe threw; the stream is dropped anyway */ } };
  }

  private outOfRange(way: 'in' | 'out') {
    this.abortAll();
    this.unsub?.();
    this.unsub = null;
    this.held = null;
    this.shown = new Map();
    clearTimeout(this.staleTimer);
    this.publishRows({ zoom: way, loading: false, stale: false });
  }

  private abortAll() {
    this.ctrl?.abort();
    this.ctrl = null;
    for (const c of this.inflight.values()) c.abort();
    this.inflight.clear();
    this.queue = [];
  }

  // ---------------------------------------------------------------- pull, one call per view

  private call(args: GeoLoadArgs): Promise<GeoLoadResult<T>> {
    try {
      return Promise.resolve(this.source.load!(args));
    } catch (e) {
      return Promise.reject(e);
    }
  }

  private loadView(view: GeoView) {
    this.ctrl?.abort();
    const ctrl = new AbortController();
    this.ctrl = ctrl;
    if (!this.state.loading) this.emit({ loading: true });
    this.call({ ...view, signal: ctrl.signal }).then(
      (res) => {
        if (ctrl.signal.aborted || this.ctrl !== ctrl || this.destroyed) return;
        this.ctrl = null;
        this.shown = this.keyed(rowsOf(res));
        this.fresh();
      },
      (err) => {
        if (ctrl.signal.aborted || this.ctrl !== ctrl || this.destroyed) return;
        this.ctrl = null;
        this.emit({ loading: false, error: err ?? new Error('The layer did not load.') });
        this.scheduleRefresh();
      },
    );
  }

  private keyed(rows: T[]): Map<string, T> {
    const m = new Map<string, T>();
    rows.forEach((r, i) => m.set(this.opts.keyOf(r, i), r));
    return m;
  }

  /** New rows arrived: publish them, clear the error and the stale flag, plan the next poll. */
  private fresh() {
    this.publishRows({ loading: this.busy(), error: this.coverError(), stale: false, updatedAt: Date.now() });
    this.scheduleStale();
    if (!this.busy()) this.scheduleRefresh();
  }

  private busy(): boolean {
    return this.ctrl !== null || this.inflight.size > 0 || this.queue.length > 0;
  }

  // ---------------------------------------------------------------- pull, per tile

  private loadTiles(cover: GeoTile[], refetch: boolean) {
    const keys = new Set(cover.map(tileKey));
    for (const [k, c] of this.inflight) if (!keys.has(k)) { c.abort(); this.inflight.delete(k); }
    // The cover's cached tiles are the most recent.
    for (const t of cover) { const k = tileKey(t); const c = this.tiles.get(k); if (c) { this.tiles.delete(k); this.tiles.set(k, c); } }
    const want = cover.filter((t) => { const k = tileKey(t); return !this.inflight.has(k) && (refetch || !this.tiles.has(k)); });
    if (!refetch && cover.some((t) => !this.tiles.has(tileKey(t))) && !this.held) this.held = new Map(this.shown);
    this.cover = cover;
    this.queue = want;
    for (const t of want) this.failed.delete(tileKey(t));
    this.pump();
    this.compose();
  }

  private pump() {
    while (this.inflight.size < MAX_IN_FLIGHT && this.queue.length) {
      const tile = this.queue.shift()!;
      const k = tileKey(tile);
      const ctrl = new AbortController();
      this.inflight.set(k, ctrl);
      this.call({ ...(this.view as GeoView), signal: ctrl.signal, tile }).then(
        (res) => {
          if (ctrl.signal.aborted || this.inflight.get(k) !== ctrl || this.destroyed) return;
          this.inflight.delete(k);
          this.tiles.delete(k);
          this.tiles.set(k, rowsOf(res));
          this.evict();
          this.pump();
          this.compose(true);
        },
        (err) => {
          if (ctrl.signal.aborted || this.inflight.get(k) !== ctrl || this.destroyed) return;
          this.inflight.delete(k);
          this.failed.set(k, err ?? new Error('The tile did not load.'));
          this.pump();
          this.compose();
        },
      );
    }
  }

  private evict() {
    const cap = this.tiled?.cache ?? DEFAULT_TILE_CACHE;
    const keep = new Set(this.cover.map(tileKey));
    for (const k of this.tiles.keys()) {
      if (this.tiles.size <= cap) break;
      if (!keep.has(k)) this.tiles.delete(k);
    }
  }

  private coverError(): unknown {
    for (const t of this.cover) { const e = this.failed.get(tileKey(t)); if (e !== undefined) return e; }
    return null;
  }

  /** The rows on screen: the cover's cached tiles, and the held rows until the cover is complete. */
  private compose(arrived = false) {
    if (!this.tiled || !this.source.load) return;
    const missing = this.cover.some((t) => { const k = tileKey(t); return !this.tiles.has(k) && !this.failed.has(k); });
    const shown = new Map<string, T>();
    if (missing && this.held) for (const [k, r] of this.held) shown.set(k, r);
    for (const t of this.cover) this.tiles.get(tileKey(t))?.forEach((r, i) => shown.set(this.opts.keyOf(r, i), r));
    if (!missing) this.held = null;
    this.shown = shown;
    if (arrived) { this.fresh(); return; }
    this.publishRows({ loading: this.busy(), error: this.coverError() });
    if (!this.busy()) this.scheduleRefresh();
  }

  // ---------------------------------------------------------------- push

  private push(u: GeoUpdate<T>) {
    if (this.destroyed || this.state.zoom || !u) return;
    if (u.replace) this.shown = this.keyed([...u.replace]);
    if (u.upsert) {
      const start = this.shown.size;
      u.upsert.forEach((r, i) => this.shown.set(this.opts.keyOf(r, start + i), r));
    }
    if (u.remove) for (const id of u.remove) this.shown.delete(String(id));
    this.publishRows({ stale: false, error: null, updatedAt: Date.now() });
    this.scheduleStale();
  }

  // ---------------------------------------------------------------- timers

  private scheduleRefresh() {
    clearTimeout(this.refreshTimer);
    const r = this.refreshMs;
    if (!r || this.vis.hidden() || this.state.zoom) return;
    this.refreshTimer = setTimeout(() => this.refresh(), r);
  }

  private refresh() {
    if (this.destroyed || !this.view || this.state.zoom || this.vis.hidden()) return;
    if (this.tiled) this.loadTiles(this.cover, true);
    else this.loadView(this.view);
  }

  private scheduleStale() {
    clearTimeout(this.staleTimer);
    const after = this.staleAfter;
    if (!after) return;
    this.staleTimer = setTimeout(() => { if (!this.state.zoom) this.emit({ stale: true }); }, after);
  }

  private onVisibility() {
    if (this.destroyed) return;
    if (this.vis.hidden()) {
      clearTimeout(this.refreshTimer);
      this.unsub?.();
      this.unsub = null;
      return;
    }
    // Back: one call at once, and the stream again.
    if (this.view && !this.state.zoom) this.settle(this.view);
  }
}

// ---------------------------------------------------------------- diffs for the engine

export interface FeatureDiff<F> {
  add: F[];
  update: F[];
  remove: string[];
}

/**
 * What changed between the features last drawn and the next ones, by key: a
 * key is in one list at most, so the engine's remove → add → update order
 * never sees one key twice. Unchanged features are left alone.
 */
export function diffFeatures<F>(prev: ReadonlyMap<string, F>, next: readonly F[], keyOf: (f: F) => string, same: (a: F, b: F) => boolean = sameJson): FeatureDiff<F> {
  const add: F[] = []; const update: F[] = []; const seen = new Set<string>();
  for (const f of next) {
    const k = keyOf(f);
    if (seen.has(k)) continue;
    seen.add(k);
    const before = prev.get(k);
    if (before === undefined) add.push(f);
    else if (!same(before, f)) update.push(f);
  }
  const remove = [...prev.keys()].filter((k) => !seen.has(k));
  return { add, update, remove };
}

const sameJson = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

// ---------------------------------------------------------------- trails

export interface TrailOptions {
  /** Keep the last N positions per feature. */
  last?: number;
  /** Keep the positions of the last `windowMs` milliseconds. */
  windowMs?: number;
}

export interface TrailPoint { p: LonLat; t: number; h?: number }

/** The default number of positions kept when a trail sets neither `last` nor `windowMs`. */
export const TRAIL_LAST = 20;

/** Where each moving feature has been: positions per key, by count or by time window. */
export class TrailBook {
  private readonly book = new Map<string, TrailPoint[]>();
  constructor(private readonly opts: TrailOptions = {}) {}

  /** Add a fix (skipped when it has not moved). */
  record(key: string, p: LonLat, t: number, h?: number): void {
    let list = this.book.get(key);
    if (!list) { list = []; this.book.set(key, list); }
    const last = list[list.length - 1];
    if (last && last.p[0] === p[0] && last.p[1] === p[1] && last.h === h) return;
    list.push({ p: [p[0], p[1]], t, ...(h !== undefined ? { h } : {}) });
    this.trim(list, t);
  }

  private trim(list: TrailPoint[], now: number) {
    const { last, windowMs } = this.opts;
    if (typeof windowMs === 'number' && windowMs > 0) {
      while (list.length > 1 && now - list[0].t > windowMs) list.shift();
    } else {
      const n = Math.max(2, Math.round(last ?? TRAIL_LAST));
      while (list.length > n) list.shift();
    }
  }

  /** Forget the features that are gone. */
  keepOnly(keys: ReadonlySet<string>): void {
    for (const k of [...this.book.keys()]) if (!keys.has(k)) this.book.delete(k);
  }

  get(key: string): readonly TrailPoint[] { return this.book.get(key) ?? []; }

  entries(): IterableIterator<[string, TrailPoint[]]> { return this.book.entries(); }
}
