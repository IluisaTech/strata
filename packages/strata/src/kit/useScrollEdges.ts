/**
 * Which horizontal edges of a scroller have more content past them.
 *
 * A phone table that cuts its last column needs a cue that it scrolls. A
 * background-attachment shadow is painted *under* the rows, so a row fill
 * hides it, and a 12 % black shadow does not show on the dark theme at all.
 * So the scroller carries `data-overflow="start" | "end" | "both"`, and CSS fades the cut side
 * of the content itself (a mask), which reads in both themes over any fill —
 * the same cue the tab row uses.
 *
 * A callback ref, so it attaches whenever the scroller mounts (a table that
 * first renders its loading or empty frame mounts the scroller later).
 */
import { useCallback, useRef, useState } from 'react';

export type ScrollEdges = '' | 'start' | 'end' | 'both';

export function scrollEdges(el: { scrollLeft: number; clientWidth: number; scrollWidth: number }): ScrollEdges {
  const start = el.scrollLeft > 1;
  const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
  return start && end ? 'both' : start ? 'start' : end ? 'end' : '';
}

const FADE_MIN = 12;
const FADE_MAX = 40;

/**
 * How wide each edge's fade is — the visible part of the column the edge
 * cuts, clamped to 12–40 px. A flat 12 px would leave a partly shown column
 * hard-cut at full contrast ("toda", "2 d"); a flat 32 px would dim the last
 * digit of the column beside it that fits. The
 * cut column is the first-row cell that straddles the edge; with none (the
 * edge falls between columns, or no rows) the fade is the 12 px minimum.
 */
export function fadeWidths(box: { left: number; right: number }, cells: { left: number; right: number }[]): { start: number; end: number } {
  const clamp = (v: number) => Math.round(Math.min(FADE_MAX, Math.max(FADE_MIN, v)));
  const endCut = cells.find((c) => c.left < box.right - 1 && c.right > box.right + 1);
  const startCut = cells.find((c) => c.left < box.left - 1 && c.right > box.left + 1);
  return {
    start: startCut ? clamp(startCut.right - box.left) : FADE_MIN,
    end: endCut ? clamp(box.right - endCut.left) : FADE_MIN,
  };
}

function measureFades(el: HTMLElement) {
  const row = el.querySelector('tr');
  if (!row) return;
  const box = el.getBoundingClientRect();
  const cells = Array.from(row.children, (c) => c.getBoundingClientRect());
  const { start, end } = fadeWidths(box, cells);
  el.style.setProperty('--fade-start', `${start}px`);
  el.style.setProperty('--fade-end', `${end}px`);
}

/**
 * A sticky name column must leave room to scroll — at most 60 % of
 * the visible width. A wider one (a flex name on a phone) would pin half the
 * screen and leave a sliver for the columns it was meant to keep in context.
 */
export function stickyFirstFits(firstWidth: number, frameWidth: number): boolean {
  return frameWidth > 0 && firstWidth <= frameWidth * 0.6;
}

export function useScrollEdges<E extends HTMLElement>(): [(el: E | null) => void, ScrollEdges] {
  const [edges, setEdges] = useState<ScrollEdges>('');
  const cleanup = useRef<(() => void) | null>(null);

  const ref = useCallback((el: E | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!el) return;
    const read = () => {
      const next = scrollEdges(el);
      if (next) measureFades(el);
      // The first (name) column is sticky while the table overflows,
      // if it leaves room for the rest to scroll past it.
      if (el.hasAttribute('data-table-scroller')) {
        const first = el.querySelector('tr > :first-child');
        const sticky = !!next && !!first && stickyFirstFits(first.getBoundingClientRect().width, el.clientWidth);
        if (sticky) el.setAttribute('data-sticky-first', ''); else el.removeAttribute('data-sticky-first');
      }
      // A frame that scrolls down too keeps a visible
      // vertical bar (`.table-scroll[data-scroll-y]`).
      if (el.hasAttribute('data-table-scroller')) {
        const scrollsY = el.scrollHeight > el.clientHeight + 1;
        if (scrollsY) el.setAttribute('data-scroll-y', ''); else el.removeAttribute('data-scroll-y');
        // A tab stop only while there is something to scroll with the keys; a table that fits adds none.
        if (next || scrollsY) el.tabIndex = 0; else el.removeAttribute('tabindex');
      }
      setEdges(next);
    };
    read();
    el.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    // The table's width changes with its rows and the frame's with the page.
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(read) : null;
    if (ro) {
      ro.observe(el);
      if (el.firstElementChild) ro.observe(el.firstElementChild);
    }
    cleanup.current = () => {
      el.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
      ro?.disconnect();
    };
  }, []);

  // No unmount effect. React calls the ref with null on unmount, which runs
  // the cleanup above. An unmount effect would also run under StrictMode's dev
  // double-mount and disconnect the listeners while the ref (not re-called)
  // keeps the element, so a dev table would stop updating its edges, rail and
  // `data-scroll-y` after the first read.
  return [ref, edges];
}
