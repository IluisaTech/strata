/**
 * Table height: a table either has a maximum height and scrolls inside it,
 * or, when it is the main part of the page, fits the screen.
 *
 * Two modes on the `DataTable` / `TableFrame` scroller:
 *
 *  - `bounded` (the default): the scroller is capped at `--table-max-h`
 *    (`strata.css`) and scrolls inside, header pinned. When the table
 *    starts on the first screen, the cap also stops at the fold
 *    (`--table-room`, measured by `useBoundedRoom`): a bounded box never runs
 *    under the fold, where the wheel would scroll its rows while its bottom
 *    edge stays out of sight.
 *  - `fill`: the page's main table. The scroller is capped at what is left of
 *    the page's scroll viewport once everything above the table and after it
 *    (a pager, the page's bottom padding) is laid out, so the page itself does
 *    not scroll past the table and the rows scroll inside it. Measured here,
 *    because the page scrollers differ per app and a flex/min-h-0 chain from
 *    `<main>` down would have to be threaded through every page's own markup.
 *
 * Either way a table shorter than the cap keeps its content height: the cap
 * is a `max-height`, never a `height`, so a three-row table draws no empty box.
 */
import { useEffect } from 'react';

export type TableHeight = 'bounded' | 'fill' | 'auto';

/**
 * Below this a filled table stops shrinking and the page scrolls instead:
 * about six 36 px rows under the header, so a short window still shows a
 * useful run of rows rather than a sliver.
 */
export const FILL_MIN_PX = 240;

/**
 * The fill cap, in px, for the scroller: the scroll viewport's height, less
 * the content above the frame (`frameTop`, in the scroller's content
 * coordinates), the content after it (`tail`), and the frame's own chrome
 * around the scroller (`chrome`: its border and the horizontal rail).
 */
export function fillMaxHeight(m: { viewport: number; frameTop: number; tail: number; chrome: number }, min = FILL_MIN_PX): number {
  return Math.max(min, Math.floor(m.viewport - m.frameTop - m.tail - m.chrome));
}

/** The gap kept between a bounded table's bottom edge and the fold. */
export const ROOM_GAP_PX = 24;
/** A tail up to this (padding, a footnote, a pager) is kept on the first screen too, so the page does not scroll a few px. */
export const ROOM_TAIL_MAX_PX = 96;

/**
 * The room, in px, a bounded table that starts on the first screen has
 * before the fold, or `null` when it starts below it (the CSS cap alone then
 * applies, and is shorter than a screen). Never below `FILL_MIN_PX`.
 */
export function boundedRoom(m: { viewport: number; frameTop: number; chrome: number; tail?: number }, min = FILL_MIN_PX): number | null {
  if (m.frameTop >= m.viewport) return null;
  const gap = m.tail !== undefined && m.tail <= ROOM_TAIL_MAX_PX ? Math.max(ROOM_GAP_PX, m.tail) : ROOM_GAP_PX;
  return Math.max(min, Math.floor(m.viewport - m.frameTop - m.chrome - gap));
}

/** The nearest ancestor that scrolls vertically: the page's own scroller. */
export function pageScrollerOf(from: Element): HTMLElement | null {
  let el = from.parentElement;
  while (el && el !== document.body && el !== document.documentElement) {
    const oy = window.getComputedStyle(el).overflowY;
    if (oy === 'auto' || oy === 'scroll') return el;
    el = el.parentElement;
  }
  return null;
}

/**
 * The height of what follows `el` in the page, below it: at each level up to
 * the scroller, the in-flow siblings after it that sit *below* it (a pager,
 * a footnote; not a readout pane beside it in a grid), plus the parent's
 * bottom padding and border. Measured from the boxes, not the scroller's
 * `scrollHeight`, so empty space under a short page never counts.
 */
export function tailBelow(el: HTMLElement, stop: HTMLElement | null): number {
  let tail = 0;
  let node: HTMLElement = el;
  while (node !== stop && node.parentElement && node.parentElement !== document.body) {
    const parent = node.parentElement;
    const bottom = node.getBoundingClientRect().bottom;
    let below = 0;
    for (let sib = node.nextElementSibling as HTMLElement | null; sib; sib = sib.nextElementSibling as HTMLElement | null) {
      const cs = window.getComputedStyle(sib);
      if (cs.position === 'absolute' || cs.position === 'fixed' || cs.display === 'none') continue;
      const r = sib.getBoundingClientRect();
      if (r.height === 0 || r.top < bottom - 1) continue;
      below = Math.max(below, r.bottom + (parseFloat(cs.marginBottom) || 0) - bottom);
    }
    const pcs = window.getComputedStyle(parent);
    // The scroller's own bottom border is outside its viewport; its padding is in it.
    tail += below + (parseFloat(pcs.paddingBottom) || 0) + (parent === stop ? 0 : parseFloat(pcs.borderBottomWidth) || 0);
    node = parent;
  }
  return tail;
}

/**
 * Sets the fill cap on `scroller` while `on`, and keeps it current as the
 * window, the page scroller and the frame's ancestors resize. A no-op
 * without layout (jsdom has no `ResizeObserver`; the cap is then unset).
 */
export function useFillHeight(frame: HTMLElement | null, scroller: HTMLElement | null, on: boolean) {
  useEffect(() => {
    if (!on || !frame || !scroller || typeof window === 'undefined') return undefined;
    const page = pageScrollerOf(frame);
    const measure = () => {
      const view = page ? page.getBoundingClientRect() : { top: 0 };
      const viewport = page ? page.clientHeight : window.innerHeight;
      const scrollTop = page ? page.scrollTop : window.scrollY;
      const fr = frame.getBoundingClientRect();
      const frameTop = fr.top - view.top + scrollTop;
      const chrome = fr.height - scroller.offsetHeight;
      const next = `${fillMaxHeight({ viewport, frameTop, tail: tailBelow(frame, page), chrome })}px`;
      if (scroller.style.maxHeight !== next) scroller.style.maxHeight = next;
    };
    measure();
    window.addEventListener('resize', measure);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (ro) {
      ro.observe(frame);
      for (let el = frame.parentElement; el && el !== document.body; el = el.parentElement) {
        ro.observe(el);
        if (el === page) break;
      }
    }
    return () => {
      window.removeEventListener('resize', measure);
      ro?.disconnect();
      scroller.style.maxHeight = '';
    };
  }, [frame, scroller, on]);
}

/**
 * Sets `--table-room` on a bounded table's frame while `on`: what is left of
 * the first screen below its top. The CSS cap is
 * `min(var(--table-max-h), var(--table-room))`. Measured against the page's
 * content (scroll offset added back), so scrolling never moves it.
 */
export function useBoundedRoom(frame: HTMLElement | null, scroller: HTMLElement | null, on: boolean) {
  useEffect(() => {
    if (!on || !frame || !scroller || typeof window === 'undefined') return undefined;
    const page = pageScrollerOf(frame);
    const measure = () => {
      const view = page ? page.getBoundingClientRect() : { top: 0 };
      const viewport = page ? page.clientHeight : window.innerHeight;
      const scrollTop = page ? page.scrollTop : window.scrollY;
      const fr = frame.getBoundingClientRect();
      const room = boundedRoom({ viewport, frameTop: fr.top - view.top + scrollTop, chrome: fr.height - scroller.offsetHeight, tail: tailBelow(frame, page) });
      const next = room === null ? '' : `${room}px`;
      if (frame.style.getPropertyValue('--table-room') !== next) {
        if (next) frame.style.setProperty('--table-room', next); else frame.style.removeProperty('--table-room');
      }
    };
    measure();
    window.addEventListener('resize', measure);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (ro) {
      // The frame's top moves when anything above it changes size: watch the
      // ancestors up to the page scroller (their size changes with it).
      for (let el = frame.parentElement; el && el !== document.body; el = el.parentElement) {
        ro.observe(el);
        if (el === page) break;
      }
    }
    return () => {
      window.removeEventListener('resize', measure);
      ro?.disconnect();
      frame.style.removeProperty('--table-room');
    };
  }, [frame, scroller, on]);
}
