/**
 * `DiagramScene`: the diagram's Y.Doc as shapes. Reads are plain snapshots,
 * cached per shape and refreshed only for the shapes a transaction touched, so a
 * renderer can memo on identity. Writes go through one local origin, which is
 * what the undo manager tracks: undo takes back your own edits, never a
 * collaborator's.
 */
import * as Y from 'yjs';
import { compareOrder, jitteredKeyBetween, keyBetween } from './fractional';
import { connectorPath } from './geometry';
import {
  COLORS, DEFAULTS, DEFAULT_PAGE, SCHEMA_VERSION, SHAPE_TYPES, isBound,
  type Endpoint, type Shape, type ShapeInput, type ShapeType,
} from './schema';

type YShape = Y.Map<unknown>;

const ID_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export function newShapeId(random: () => number = Math.random): string {
  let s = '';
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (random === Math.random && c?.getRandomValues) {
    const b = c.getRandomValues(new Uint8Array(12));
    for (const x of b) s += ID_CHARS[x % 62];
    return s;
  }
  for (let i = 0; i < 12; i++) s += ID_CHARS[Math.floor(random() * 62) % 62];
  return s;
}

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown) => (typeof v === 'string' ? v : undefined);

/** A plain snapshot of one shape map (tolerant: a renderer never throws on a stranger's garbage). */
export function readShape(id: string, m: YShape): Shape | null {
  const type = m.get('type');
  if (typeof type !== 'string' || !(SHAPE_TYPES as readonly string[]).includes(type)) return null;
  const t = m.get('text');
  const s: Shape = {
    id,
    type: type as ShapeType,
    page: str(m.get('page')) ?? DEFAULT_PAGE,
    parent: str(m.get('parent')) ?? null,
    index: str(m.get('index')) ?? 'a0',
    x: num(m.get('x')),
    y: num(m.get('y')),
    w: num(m.get('w')),
    h: num(m.get('h')),
    rot: num(m.get('rot')),
    locked: m.get('locked') === true,
    text: t instanceof Y.Text ? t.toString() : typeof t === 'string' ? t : '',
  };
  for (const k of ['color', 'size', 'align', 'ref', 'kind', 'route', 'arrowStart', 'arrowEnd', 'dash', 'pts', 'group'] as const) {
    const v = m.get(k);
    if (typeof v === 'string') (s as unknown as Record<string, unknown>)[k] = v;
  }
  if (s.color && !(COLORS as readonly string[]).includes(s.color)) s.color = undefined;
  const sw = m.get('strokeW');
  if (typeof sw === 'number') s.strokeW = sw;
  if (m.get('clip') === true) s.clip = true;
  const fb = m.get('fallback');
  if (Array.isArray(fb) && fb.length === 4 && fb.every((n) => typeof n === 'number')) s.fallback = fb as Shape['fallback'];
  for (const k of ['from', 'to'] as const) {
    const e = m.get(k);
    if (e && typeof e === 'object') s[k] = e as Endpoint;
  }
  return s;
}

export interface SceneOptions {
  /** Random source for ids and order-key jitter (tests pass a seeded one). */
  random?: () => number;
  /** Undo grouping window, ms. */
  captureTimeout?: number;
}

export class DiagramScene {
  readonly doc: Y.Doc;
  readonly meta: Y.Map<unknown>;
  readonly pages: Y.Map<Y.Map<unknown>>;
  readonly shapes: Y.Map<YShape>;
  /** The transaction origin of this scene's own writes. */
  readonly origin: object = { canvas: 'local' };
  readonly undoManager: Y.UndoManager;
  private readonly random: () => number;
  private readonly cache = new Map<string, Shape>();
  private order: Shape[] | null = null;
  private version = 0;
  private readonly listeners = new Set<() => void>();
  private readonly onDeep: (events: Y.YEvent<Y.AbstractType<unknown>>[]) => void;

  constructor(doc: Y.Doc, o: SceneOptions = {}) {
    this.doc = doc;
    this.random = o.random ?? Math.random;
    this.meta = doc.getMap('meta');
    this.pages = doc.getMap('pages') as Y.Map<Y.Map<unknown>>;
    this.shapes = doc.getMap('shapes') as Y.Map<YShape>;
    this.undoManager = new Y.UndoManager([this.meta, this.pages, this.shapes], {
      trackedOrigins: new Set([this.origin]),
      captureTimeout: o.captureTimeout ?? 400,
    });
    this.shapes.forEach((m, id) => this.refresh(id, m));
    this.onDeep = (events) => {
      for (const e of events) {
        if (e.path.length > 0) {
          const id = String(e.path[0]);
          this.refresh(id, this.shapes.get(id));
        } else if (e.target === this.shapes) {
          for (const id of e.changes.keys.keys()) this.refresh(id, this.shapes.get(id));
        }
      }
      this.order = null;
      this.version++;
      for (const l of [...this.listeners]) l();
    };
    this.shapes.observeDeep(this.onDeep);
  }

  destroy(): void {
    this.shapes.unobserveDeep(this.onDeep);
    this.undoManager.destroy();
    this.listeners.clear();
  }

  private refresh(id: string, m: YShape | undefined) {
    const s = m instanceof Y.Map ? readShape(id, m) : null;
    if (s) this.cache.set(id, s);
    else this.cache.delete(id);
  }

  /** For `useSyncExternalStore`. */
  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => { this.listeners.delete(cb); };
  };
  getVersion = (): number => this.version;

  /** Seed meta and the first page if this is a new diagram (deterministic ids, so two first-openers agree). */
  ensureInitialized(title?: string): void {
    if (this.meta.get('schema') !== undefined && this.pages.size > 0) return;
    this.transact(() => {
      if (this.meta.get('schema') === undefined) this.meta.set('schema', SCHEMA_VERSION);
      if (this.meta.get('grid') === undefined) this.meta.set('grid', 'dots');
      if (this.meta.get('defaultPage') === undefined) this.meta.set('defaultPage', DEFAULT_PAGE);
      if (title && this.meta.get('title') === undefined) this.meta.set('title', title);
      if (!this.pages.size) {
        const p = new Y.Map<unknown>();
        p.set('id', DEFAULT_PAGE);
        p.set('name', 'Page 1');
        p.set('index', 'a0');
        this.pages.set(DEFAULT_PAGE, p);
      }
    }, false);
  }

  get size(): number { return this.cache.size; }
  get(id: string): Shape | undefined { return this.cache.get(id); }
  has(id: string): boolean { return this.cache.has(id); }
  lookup = (id: string): Shape | undefined => this.cache.get(id);

  /** Every shape, z-order: page roots by index, each frame followed by its contents. Cycles render at the root. */
  all(): Shape[] {
    if (this.order) return this.order;
    const kids = new Map<string | null, Shape[]>();
    for (const s of this.cache.values()) {
      const p = this.effectiveParent(s.id);
      const list = kids.get(p) ?? [];
      list.push(s);
      kids.set(p, list);
    }
    for (const l of kids.values()) l.sort(compareOrder);
    const out: Shape[] = [];
    const seen = new Set<string>();
    const walk = (p: string | null) => {
      for (const s of kids.get(p) ?? []) {
        if (seen.has(s.id)) continue;
        seen.add(s.id);
        out.push(s);
        if (s.type === 'frame') walk(s.id);
      }
    };
    walk(null);
    this.order = out;
    return out;
  }

  /**
   * The parent a shape renders under: its `parent` if that is an existing frame
   * and the chain has no cycle; on a cycle the member with the lowest id renders
   * at the root.
   */
  effectiveParent(id: string): string | null {
    const s = this.cache.get(id);
    if (!s?.parent) return null;
    const p = this.cache.get(s.parent);
    if (!p || p.type !== 'frame') return null;
    const chain: string[] = [id];
    const seen = new Set<string>([id]);
    let cur: Shape | undefined = p;
    while (cur) {
      if (seen.has(cur.id)) {
        const loop = chain.slice(chain.indexOf(cur.id));
        const lowest = [...loop].sort()[0];
        return lowest === id ? null : s.parent;
      }
      seen.add(cur.id);
      chain.push(cur.id);
      const next: Shape | undefined = cur.parent ? this.cache.get(cur.parent) : undefined;
      cur = next && next.type === 'frame' ? next : undefined;
    }
    return s.parent;
  }

  /** Shapes whose effective parent is `frameId`, recursively. */
  descendants(frameId: string): string[] {
    const out: string[] = [];
    const walk = (p: string) => {
      for (const s of this.cache.values()) if (this.effectiveParent(s.id) === p && !out.includes(s.id)) { out.push(s.id); if (s.type === 'frame') walk(s.id); }
    };
    walk(frameId);
    return out;
  }

  /** Run `fn` as one transaction of this scene (tracked by undo unless `track` is false). */
  transact<T>(fn: () => T, track = true): T {
    let out!: T;
    this.doc.transact(() => { out = fn(); }, track ? this.origin : { canvas: 'untracked' });
    return out;
  }

  private siblings(parent: string | null): Shape[] {
    return [...this.cache.values()].filter((s) => (s.parent ?? null) === parent).sort(compareOrder);
  }

  topIndex(parent: string | null): string {
    const sib = this.siblings(parent);
    return jitteredKeyBetween(sib.length ? sib[sib.length - 1].index : null, null, this.random);
  }

  bottomIndex(parent: string | null): string {
    const sib = this.siblings(parent);
    return jitteredKeyBetween(null, sib.length ? sib[0].index : null, this.random);
  }

  /** Create a shape; returns its id. */
  create(input: ShapeInput): string {
    const id = input.id && !this.shapes.has(input.id) ? input.id : newShapeId(this.random);
    this.transact(() => {
      const m = new Y.Map<unknown>();
      const def = DEFAULTS[input.type] ?? {};
      const full: Record<string, unknown> = { ...def, ...input, id };
      if (full.page === undefined) full.page = (this.meta.get('defaultPage') as string) || DEFAULT_PAGE;
      if (full.parent === undefined) full.parent = null;
      if (full.index === undefined) full.index = this.topIndex((full.parent as string | null) ?? null);
      for (const k of ['x', 'y', 'w', 'h', 'rot'] as const) if (full[k] === undefined) full[k] = 0;
      const text = typeof full.text === 'string' ? full.text : '';
      delete full.text;
      if (full.locked === false) delete full.locked;
      for (const [k, v] of Object.entries(full)) if (v !== undefined) m.set(k, v);
      m.set('text', new Y.Text(text));
      this.shapes.set(id, m);
      if (input.type === 'connector') this.refreshFallback(id);
    });
    return id;
  }

  /**
   * Create several shapes in one transaction. `id`s in the inputs are temporary names that connectors' `from`/`to`
   * and `parent` may refer to; returns temp → real id.
   */
  createMany(inputs: ShapeInput[]): Map<string, string> {
    const ids = new Map<string, string>();
    for (const i of inputs) if (i.id) ids.set(i.id, newShapeId(this.random));
    const remap = (e: Endpoint | undefined): Endpoint | undefined => (e && isBound(e) ? { ...e, shape: ids.get(e.shape) ?? e.shape } : e);
    this.transact(() => {
      const tops = new Map<string | null, string | null>();
      for (const input of inputs) {
        const parent = input.parent ? ids.get(input.parent) ?? input.parent : null;
        let index = input.index;
        if (!index) {
          const prev = tops.has(parent) ? tops.get(parent)! : (this.siblings(parent).slice(-1)[0]?.index ?? null);
          index = keyBetween(prev, null);
          tops.set(parent, index);
        }
        const real = this.create({ ...input, id: input.id ? ids.get(input.id) : undefined, parent, index, from: remap(input.from), to: remap(input.to) });
        if (input.id) ids.set(input.id, real);
        else ids.set(real, real);
      }
      for (const real of ids.values()) this.refreshFallback(real);
    });
    return ids;
  }

  update(id: string, patch: Partial<Omit<Shape, 'id' | 'type'>>): void {
    this.updateMany({ [id]: patch });
  }

  updateMany(patches: Record<string, Partial<Omit<Shape, 'id' | 'type'>>>): void {
    this.transact(() => {
      for (const [id, patch] of Object.entries(patches)) {
        const m = this.shapes.get(id);
        if (!(m instanceof Y.Map)) continue;
        for (const [k, v] of Object.entries(patch)) {
          if (k === 'text') { this.writeText(m, String(v ?? '')); continue; }
          if (k === 'id' || k === 'type') continue;
          if (v === undefined) m.delete(k);
          else if (m.get(k) !== v) m.set(k, v);
        }
      }
      for (const [id, patch] of Object.entries(patches)) if ('from' in patch || 'to' in patch || 'route' in patch) this.refreshFallback(id);
    });
  }

  setText(id: string, text: string): void {
    const m = this.shapes.get(id);
    if (!(m instanceof Y.Map)) return;
    this.transact(() => this.writeText(m, text));
  }

  private writeText(m: YShape, text: string) {
    let t = m.get('text');
    if (!(t instanceof Y.Text)) { t = new Y.Text(); m.set('text', t); }
    const yt = t as Y.Text;
    const cur = yt.toString();
    if (cur === text) return;
    let a = 0;
    while (a < cur.length && a < text.length && cur[a] === text[a]) a++;
    let b = 0;
    while (b < cur.length - a && b < text.length - a && cur[cur.length - 1 - b] === text[text.length - 1 - b]) b++;
    if (cur.length - a - b > 0) yt.delete(a, cur.length - a - b);
    if (text.length - a - b > 0) yt.insert(a, text.slice(a, text.length - b));
  }

  /** Write a connector's resolved ends as its fallback (drawn if a bound shape disappears). */
  refreshFallback(id: string): void {
    // Read the maps, not the cache: inside a transaction the cache has not caught up yet.
    const live = (k: string): Shape | undefined => {
      const m = this.shapes.get(k);
      return m instanceof Y.Map ? readShape(k, m) ?? undefined : undefined;
    };
    const c = live(id);
    if (!c || c.type !== 'connector') return;
    const p = connectorPath(c, live);
    const fb: [number, number, number, number] = [p.start.x, p.start.y, p.end.x, p.end.y].map((n) => Math.round(n * 2) / 2) as [number, number, number, number];
    const cur = c.fallback;
    if (cur && cur.every((n, i) => n === fb[i])) return;
    const m = this.shapes.get(id);
    if (m) this.transact(() => m.set('fallback', fb));
  }

  /**
   * Delete shapes, a frame's contents with it. Connectors bound to a deleted shape stay, with that end turned into
   * a free point where it was (nothing else cascades).
   */
  remove(ids: Iterable<string>): void {
    const gone = new Set<string>();
    for (const id of ids) {
      if (!this.cache.has(id)) continue;
      gone.add(id);
      const s = this.cache.get(id)!;
      if (s.type === 'frame') for (const d of this.descendants(id)) gone.add(d);
    }
    if (!gone.size) return;
    this.transact(() => {
      for (const c of this.cache.values()) {
        if (c.type !== 'connector' || gone.has(c.id)) continue;
        const fromGone = isBound(c.from) && gone.has(c.from.shape);
        const toGone = isBound(c.to) && gone.has(c.to.shape);
        if (!fromGone && !toGone) continue;
        const p = connectorPath(c, this.lookup);
        const m = this.shapes.get(c.id)!;
        if (fromGone) m.set('from', { x: p.start.x, y: p.start.y });
        if (toGone) m.set('to', { x: p.end.x, y: p.end.y });
        m.set('fallback', [p.start.x, p.start.y, p.end.x, p.end.y]);
      }
      for (const id of gone) this.shapes.delete(id);
    });
  }

  /** Move shapes into a frame (or the root), keeping them on top of their new siblings. */
  reparent(ids: string[], parent: string | null): void {
    this.transact(() => {
      let prev: string | null = this.siblings(parent).slice(-1)[0]?.index ?? null;
      for (const id of ids) {
        const s = this.cache.get(id);
        if (!s || (s.parent ?? null) === parent || id === parent) continue;
        prev = keyBetween(prev, null);
        const m = this.shapes.get(id)!;
        m.set('parent', parent);
        m.set('index', prev);
      }
    });
  }

  /** Bring to front (`]`), send to back (`[`), one step forward/backward (mod+] / mod+[). */
  reorder(ids: string[], how: 'front' | 'back' | 'forward' | 'backward'): void {
    const set = new Set(ids);
    const byParent = new Map<string | null, Shape[]>();
    for (const id of ids) {
      const s = this.cache.get(id);
      if (!s) continue;
      const l = byParent.get(s.parent ?? null) ?? [];
      l.push(s);
      byParent.set(s.parent ?? null, l);
    }
    this.transact(() => {
      for (const [parent, moving] of byParent) {
        moving.sort(compareOrder);
        const sib = this.siblings(parent).filter((s) => !set.has(s.id));
        let lo: string | null = null;
        let hi: string | null = null;
        if (how === 'front') lo = sib.length ? sib[sib.length - 1].index : null;
        else if (how === 'back') hi = sib.length ? sib[0].index : null;
        else {
          const all = this.siblings(parent);
          if (how === 'forward') {
            const top = all.indexOf(moving[moving.length - 1]);
            const next = all.slice(top + 1).find((s) => !set.has(s.id));
            if (!next) continue;
            lo = next.index;
            const after = all.slice(all.indexOf(next) + 1).find((s) => !set.has(s.id));
            hi = after ? after.index : null;
          } else {
            const bottom = all.indexOf(moving[0]);
            const prev = all.slice(0, bottom).reverse().find((s) => !set.has(s.id));
            if (!prev) continue;
            hi = prev.index;
            const before = all.slice(0, all.indexOf(prev)).reverse().find((s) => !set.has(s.id));
            lo = before ? before.index : null;
          }
        }
        if (lo !== null && hi !== null && lo >= hi) { hi = null; }
        let cur = lo;
        for (const s of moving) {
          cur = keyBetween(cur, hi);
          this.shapes.get(s.id)?.set('index', cur);
        }
      }
    });
  }

  undo(): void { this.undoManager.undo(); }
  redo(): void { this.undoManager.redo(); }
  canUndo(): boolean { return this.undoManager.undoStack.length > 0; }
  canRedo(): boolean { return this.undoManager.redoStack.length > 0; }
  /** Start a new undo step (call at the start and end of a gesture). */
  stopCapturing(): void { this.undoManager.stopCapturing(); }

  private gestureTimeout: number | null = null;
  /** Everything written until `endGesture` is one undo step (a drag writes many times). */
  beginGesture(): void {
    this.undoManager.stopCapturing();
    if (this.gestureTimeout === null) this.gestureTimeout = this.undoManager.captureTimeout;
    this.undoManager.captureTimeout = Number.MAX_SAFE_INTEGER;
  }
  endGesture(): void {
    if (this.gestureTimeout !== null) this.undoManager.captureTimeout = this.gestureTimeout;
    this.gestureTimeout = null;
    this.undoManager.stopCapturing();
  }
}
