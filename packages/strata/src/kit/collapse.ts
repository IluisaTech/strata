/**
 * The collapse rule: one way for every horizontal row and every docked pane
 * to give way when its container is narrow. The rule is written down in the
 * README (layout rules, "A row folds by its container"); this module is the code every component shares.
 *
 *  - **Container, not viewport.** A row measures the slot it was given
 *    (`slotWidth`, kept current by one shared `ResizeObserver`), so a toolbar
 *    in a side panel folds at the same width as one in a page.
 *  - **One fold order.** A row's items carry an optional `priority` (default
 *    0). When the row does not fit, items go into the row's ⋯ menu lowest
 *    priority first; between equal priorities the one later in the row goes
 *    first. A `pinned` item (the primary action, the selected tab, the page
 *    crumb, a pressed filter) never folds. The menu lists folded items in row
 *    order.
 *  - **Stable.** Item widths are measured once per label and cached, so the
 *    plan depends on the slot's width alone, never on what is folded. Folding
 *    happens as soon as the row does not fit; unfolding waits until the row
 *    fits with `FOLD_HYSTERESIS` px to spare, so a width that sits on the line
 *    cannot flicker.
 *  - **Panes.** Below `PANE_COLLAPSE_BELOW` px of container a docked pane is a
 *    button that opens it as a drawer (`CollapsiblePane`, `SplitPane
 *    collapseBelow`).
 *
 * In a test DOM (no layout, every width 0) nothing folds: the row renders as
 * it would with room to spare.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { usePersistedState } from './state/usePersistedState';

/** Unfolding waits until the row fits with this many px to spare. */
export const FOLD_HYSTERESIS = 16;
/** The gap between a row's items, px (`gap-2`). */
export const FOLD_GAP = 8;
/** Below this container width (px) a docked pane becomes a button that opens a drawer. */
export const PANE_COLLAPSE_BELOW = 720;
/** The container widths the collapse rail renders every row and pane at (px). */
export const COLLAPSE_RAIL_WIDTHS = [320, 400, 480, 560, 640, 720, 800, 960, 1120, 1280] as const;

export interface FoldItem {
  key: string;
  /** Measured width, px. */
  width: number;
  /** Higher stays longer. Default 0. */
  priority?: number;
  /** Never folds (the primary action, the selected tab, the current page). */
  pinned?: boolean;
}

export interface FoldOptions {
  /** Space between items, px. */
  gap?: number;
  /** Width of the ⋯ trigger, px, counted (with one gap) whenever anything folds. */
  more?: number;
  /** Keys that are in the menu whatever the width (a `visible` cap). */
  always?: readonly string[];
  /** The folded keys of the last plan: unfolding needs `hysteresis` px to spare. */
  previous?: readonly string[] | null;
  hysteresis?: number;
}

/**
 * The fold order: the keys that may fold, first to fold first. Lowest
 * priority first; between equals, the one later in the row first.
 */
export function foldOrder(items: readonly Pick<FoldItem, 'key' | 'priority' | 'pinned'>[]): string[] {
  return items
    .map((it, i) => ({ it, i }))
    .filter(({ it }) => !it.pinned)
    .sort((a, b) => ((a.it.priority ?? 0) - (b.it.priority ?? 0)) || (b.i - a.i))
    .map(({ it }) => it.key);
}

function fitCount(items: readonly FoldItem[], order: string[], available: number, gap: number, more: number, start: number): number {
  const need = (k: number) => {
    const folded = new Set(order.slice(0, k));
    const shown = items.filter((it) => !folded.has(it.key));
    const slots = shown.length + (folded.size ? 1 : 0);
    return shown.reduce((s, it) => s + it.width, 0) + (folded.size ? more : 0) + gap * Math.max(0, slots - 1);
  };
  let k = start;
  while (k < order.length && need(k) > available) k += 1;
  return k;
}

/**
 * Which keys go into the ⋯ menu for a row of `items` in `available` px.
 * Returned in row order. Pinned items never fold, even when the pinned items
 * alone do not fit (the row then truncates or wraps them itself).
 */
export function planFold(items: readonly FoldItem[], available: number, opts: FoldOptions = {}): string[] {
  const { gap = FOLD_GAP, more = 28, always = [], previous = null, hysteresis = FOLD_HYSTERESIS } = opts;
  const capped = new Set(always);
  // The capped keys fold first whatever their priority, then the rest in fold order.
  const order = [...foldOrder(items).filter((k) => capped.has(k)), ...foldOrder(items).filter((k) => !capped.has(k))];
  const start = order.filter((k) => capped.has(k)).length;
  let k = fitCount(items, order, available, gap, more, start);
  if (previous) {
    // Unfold only with room to spare: the plan at (available − hysteresis), never more folded than before.
    const prev = Math.max(start, order.filter((key) => previous.includes(key)).length);
    if (k < prev) k = Math.min(prev, fitCount(items, order, available - hysteresis, gap, more, start));
  }
  const folded = new Set(order.slice(0, k));
  return items.filter((it) => folded.has(it.key)).map((it) => it.key);
}

/* ------------------------------------------------------------------ */
/* Measuring the slot                                                  */
/* ------------------------------------------------------------------ */

const ROW_FLEX = /^(inline-)?flex$/;

function px(v: string | null | undefined): number { return parseFloat(v ?? '') || 0; }

/** An element's one-line width, read as max-content and restored in the same task (no flicker, no loop). */
export function naturalWidth(el: HTMLElement): number {
  const prev = { width: el.style.width, maxWidth: el.style.maxWidth, flex: el.style.flex };
  el.style.width = 'max-content';
  el.style.maxWidth = 'none';
  el.style.flex = 'none';
  const w = el.getBoundingClientRect().width;
  el.style.width = prev.width;
  el.style.maxWidth = prev.maxWidth;
  el.style.flex = prev.flex;
  return Math.ceil(w);
}

/**
 * The width a row may take: its slot, not its content. In a row flexbox the
 * slot is the row's own width plus the line's free space (negative when the
 * line overflows), so a row sized to its content still sees the room it could
 * grow into; a wrapper that holds only the row is looked through. Anywhere
 * else it is the element's own width. 0 means "not laid out".
 */
export function slotWidth(el: HTMLElement): number {
  const own = el.getBoundingClientRect().width;
  let node: HTMLElement = el;
  for (let depth = 0; depth < 3; depth += 1) {
    const parent = node.parentElement;
    if (!parent) break;
    let style: CSSStyleDeclaration;
    try { style = window.getComputedStyle(parent); } catch { break; }
    const rowFlex = ROW_FLEX.test(style.display) && !style.flexDirection.startsWith('column');
    if (rowFlex) {
      const inner = parent.clientWidth - px(style.paddingLeft) - px(style.paddingRight);
      if (inner <= 0) break;
      const box = node.getBoundingClientRect();
      const kids = Array.from(parent.children).filter((c): c is HTMLElement => c instanceof HTMLElement);
      // The items on this node's line (a wrapping row has several lines).
      const line = kids.filter((c) => {
        const r = c.getBoundingClientRect();
        if (!r.width && !r.height) return false;
        return r.top < box.bottom && r.bottom > box.top;
      });
      const gap = px(style.columnGap === 'normal' ? '0' : style.columnGap);
      let used = gap * Math.max(0, line.length - 1);
      for (const c of line) {
        const cs = window.getComputedStyle(c);
        used += c.getBoundingClientRect().width + px(cs.marginLeft) + px(cs.marginRight);
      }
      const slot = box.width + (inner - used);
      // A wrapper that only holds the row: the row may take what its wrapper may take, less the wrapper's padding.
      return Math.max(0, Math.round(slot - (box.width - own)));
    }
    // A block wrapper that holds only this node, inside a row flexbox: look through it.
    if (parent.children.length === 1 && style.display === 'block') { node = parent; continue; }
    break;
  }
  return Math.round(own);
}

/* One ResizeObserver for every row and pane in the page. */
type Listener = () => void;
const listeners = new WeakMap<Element, Set<Listener>>();
let shared: ResizeObserver | null = null;

function observer(): ResizeObserver | null {
  if (shared) return shared;
  if (typeof ResizeObserver === 'undefined') return null;
  shared = new ResizeObserver((entries) => {
    for (const e of entries) listeners.get(e.target)?.forEach((fn) => fn());
  });
  return shared;
}

/** Calls `fn` whenever `el` changes size (and its parent, which owns the slot), through the shared observer. */
export function observeSize(el: Element, fn: Listener): () => void {
  const ro = observer();
  const targets = [el, el.parentElement].filter((t): t is Element => !!t);
  if (!ro) {
    window.addEventListener('resize', fn);
    return () => window.removeEventListener('resize', fn);
  }
  for (const t of targets) {
    let set = listeners.get(t);
    if (!set) { set = new Set(); listeners.set(t, set); ro.observe(t); }
    set.add(fn);
  }
  return () => {
    for (const t of targets) {
      const set = listeners.get(t);
      if (!set) continue;
      set.delete(fn);
      if (!set.size) { listeners.delete(t); ro.unobserve(t); }
    }
  };
}

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * The width of the slot `ref` sits in, kept current by the shared observer.
 * 0 until laid out (and always 0 in a test DOM).
 */
export function useContainerWidth<T extends HTMLElement>(ref: RefObject<T | null>, measure: (el: T) => number = slotWidth): number {
  const [width, setWidth] = useState(0);
  const measureRef = useRef(measure);
  measureRef.current = measure;
  // The element can change under the same ref (a branch that remounts it):
  // after every render, re-subscribe when it has.
  const sub = useRef<{ el: T | null; off: () => void }>({ el: null, off: () => {} });
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (el === sub.current.el) return;
    sub.current.off();
    sub.current = { el, off: () => {} };
    if (!el) return;
    const read = () => {
      const w = measureRef.current(el);
      setWidth((prev) => (prev === w ? prev : w));
    };
    read();
    sub.current.off = observeSize(el, read);
  });
  useEffect(() => () => { sub.current.off(); sub.current = { el: null, off: () => {} }; }, []);
  return width;
}

/**
 * Whether the container is narrower than `below` px, with the same dead band
 * as a row: it turns true under `below` and false again only at
 * `below + hysteresis`. `false` until laid out.
 */
export function useContainerBelow<T extends HTMLElement>(ref: RefObject<T | null>, below: number | undefined, hysteresis = FOLD_HYSTERESIS): boolean {
  const width = useContainerWidth(ref, (el) => Math.round(el.getBoundingClientRect().width));
  const [narrow, setNarrow] = useState(false);
  const next = below === undefined || width === 0 ? false : narrow ? width < below + hysteresis : width < below;
  if (next !== narrow) setNarrow(next);
  return next;
}

/* ------------------------------------------------------------------ */
/* The row hook                                                        */
/* ------------------------------------------------------------------ */

export interface FoldSpec {
  key: string;
  priority?: number;
  pinned?: boolean;
}

export interface UseFoldOptions {
  /** Space between items, px; default the items' row's own column gap. */
  gap?: number;
  /** The ⋯ trigger's width when it is not on screen to be measured. */
  more?: number;
  /** Keys in the menu whatever the width. */
  always?: readonly string[];
  /** Width taken from the slot by things beside the items (a search field), px. */
  reserve?: (root: HTMLElement) => number;
  /** The width the row may take; default `slotWidth(root)`. */
  slot?: (root: HTMLElement) => number;
  /** One more element whose size changes re-plan (the heading a `slot` reads), besides the row and its parent. */
  watch?: (root: HTMLElement) => Element | null | undefined;
  /** Off: nothing folds by width (`overflow="wrap"`). */
  enabled?: boolean;
}

/**
 * Folds a row to its slot. Render each item with `data-fold-key={key}` and
 * the ⋯ trigger (when shown) with `data-fold-more`, inside `ref`. Returns the
 * keys in the menu (row order); `measured` is false until the row has been
 * laid out, when nothing is folded by width.
 */
export function useFold<T extends HTMLElement>(items: readonly FoldSpec[], opts: UseFoldOptions = {}) {
  const { gap, more = 28, always = [], reserve, slot = slotWidth, enabled = true, watch } = opts;
  const ref = useRef<T>(null);
  const widths = useRef(new Map<string, number>());
  const measuredGap = useRef<number | null>(null);
  const edgeCredit = useRef(0);
  const focusMore = useRef(false);
  const moreWidth = useRef(more);
  const [plan, setPlan] = useState<string[] | null>(null);
  const [tick, setTick] = useState(0);

  // A size change re-plans.
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return undefined;
    const bump = () => setTick((t) => t + 1);
    const off = observeSize(el, bump);
    return () => { off(); };
  }, [enabled]);

  // The watched element (an ancestor whose width is the slot) is looked up
  // after every render: a parent's ref is not attached yet when a child's
  // layout effect first runs, so a mount-time lookup would miss it.
  const watched = useRef<{ el: Element | null; off: () => void }>({ el: null, off: () => {} });
  useIsoLayoutEffect(() => {
    const root = ref.current;
    const extra = (root && enabled && watch?.(root)) || null;
    if (extra === watched.current.el) return;
    watched.current.off();
    watched.current = { el: extra, off: extra ? observeSize(extra, () => setTick((t) => t + 1)) : () => {} };
  });
  useEffect(() => () => { watched.current.off(); watched.current = { el: null, off: () => {} }; }, []);

  useIsoLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    if (!enabled) { if (plan !== null) setPlan(null); return; }
    // Cache the one-line width of every item on screen (a folded item keeps
    // its last width). The natural width, not the laid-out box: an item flex
    // has already squeezed would make a row that does not fit look as if it
    // did. Margins count on both sides, as between two items; the row's
    // first and last items often drop their outer margin, credited below.
    let edge = Infinity;
    let rowGap: number | null = null;
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-fold-key]'))) {
      if (el.closest('[role="menu"]')) continue;
      if (el.getBoundingClientRect().width <= 0) continue;
      const style = window.getComputedStyle(el);
      const m = Math.max(px(style.marginLeft), px(style.marginRight));
      edge = Math.min(edge, m);
      widths.current.set(el.dataset.foldKey!, naturalWidth(el) + 2 * m);
      if (rowGap === null && el.parentElement) {
        // '' where nothing is laid out (a test DOM): keep the default.
        const g = window.getComputedStyle(el.parentElement).columnGap;
        if (g) rowGap = px(g === 'normal' ? '0' : g);
      }
    }
    if (rowGap !== null) measuredGap.current = rowGap;
    if (edge !== Infinity) edgeCredit.current = 2 * edge;
    const trigger = root.querySelector<HTMLElement>('[data-fold-more]');
    if (trigger && trigger.getBoundingClientRect().width > 0) moreWidth.current = trigger.getBoundingClientRect().width;
    const room = slot(root) - (reserve ? reserve(root) : 0) + edgeCredit.current;
    if (slot(root) <= 0) { if (plan !== null) setPlan(null); return; }
    const capped = new Set(always);
    // An item never measured (new, or folded since the first paint) is shown once so it can be.
    const unmeasured = items.some((i) => !capped.has(i.key) && !widths.current.has(i.key));
    if (unmeasured) {
      if (plan === null || plan.some((k) => !capped.has(k))) setPlan(items.filter((i) => capped.has(i.key)).map((i) => i.key));
      return;
    }
    const next = planFold(
      items.map((i) => ({ ...i, width: widths.current.get(i.key) ?? 0 })),
      room,
      { gap: gap ?? measuredGap.current ?? FOLD_GAP, more: moreWidth.current, always, previous: plan, hysteresis: FOLD_HYSTERESIS },
    );
    if (!plan || next.join('|') !== plan.join('|')) {
      // Focus on an item that is about to fold moves to the ⋯ trigger, not to the page.
      const active = document.activeElement;
      const host = active && root.contains(active) ? active.closest<HTMLElement>('[data-fold-key]') : null;
      if (host && next.includes(host.dataset.foldKey!)) focusMore.current = true;
      setPlan(next);
    }
  });
  // After the fold has rendered: hand focus to the ⋯ trigger.
  useIsoLayoutEffect(() => {
    if (!focusMore.current) return;
    const target = ref.current?.querySelector<HTMLElement>('[data-fold-more] button, [data-fold-more] [aria-haspopup]');
    if (!target) return;
    focusMore.current = false;
    target.focus();
  });
  void tick; // the plan effect runs after every render; a size change renders through `tick`

  return { ref, folded: plan ?? [...always], measured: plan !== null };
}

const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';

/**
 * A pane's or section's open state, remembered for the person under
 * `persistKey` through the kit's persisted state (`usePersistedState`: the
 * `KitProvider` storage, `localStorage` by default), so it still holds after
 * navigation and on the next visit. Without a key the state is per mount.
 * Both hooks always run, so the hook order never depends on the key.
 */
export function usePersistedOpen(persistKey: string | undefined, initial: boolean): [boolean, (next: boolean | ((prev: boolean) => boolean)) => void] {
  const [stored, setStored] = usePersistedState<boolean>(persistKey ?? '', initial, { validate: isBoolean });
  const local = useState(initial);
  return persistKey ? [stored, setStored] : local;
}
