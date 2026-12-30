/**
 * `ReadoutSplit` — a table with the selected row read out beside it.
 *
 * The table keeps its place; the selected row opens a pane docked beside it
 * on a wide screen and below it on a phone. Pair it with `DataTable`'s
 * `selectedKey`, `onRowClick` and `arrowKeys`, so ↑ and ↓ walk the rows and
 * the readout follows. With nothing selected the table takes the whole width.
 *
 * While the readout is open the table is boxed — border all round, inside the
 * page gutter — and the readout is a bordered card beside it, tops aligned: a
 * bordered card beside a borderless full-bleed table reads as two unrelated
 * things. `KeyValues` inside it take the `rows` layout (`NarrowPane`).
 *
 * With nothing selected the table is a standalone table and runs full bleed
 * like every other list, so its edge does not move when a tab bar switches
 * between it and a full-bleed sibling.
 *
 * On a phone the readout sits under the list, so every pick scrolls it into
 * view: opening it, a new `selection`, and any press on a row while it is
 * open (a caller whose title repeats across rows still gets the scroll).
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';
import { Panel } from './Panel';
import { NarrowPane } from './Surfaces';

export function ReadoutSplit({
  children, open, title, status, tag, actions, readout, onClose, label, className = '', selection, scrollReadout = false,
}: {
  /** The table, usually a `DataTable` with `selectedKey` and `arrowKeys`. */
  children: ReactNode;
  /** A row is selected. */
  open: boolean;
  /** The selected row's name: the panel's h3. */
  title?: ReactNode;
  /** One line under it: "2 of 3 replicas ready · Degraded since 13:58". */
  status?: ReactNode;
  /** A `StatusTag` beside the title. */
  tag?: ReactNode;
  /** The readout's own actions: "Roll back to 2.0.2", "Open". */
  actions?: ReactNode;
  /** The readout body: a `UnitGrid`, or facts in a `Surface frame="sunken"`. */
  readout?: ReactNode;
  /** Clears the selection; draws a Close button. */
  onClose?: () => void;
  /** The readout region's name when there is no title. */
  label?: string;
  className?: string;
  /**
   * The selected row's key. Below `lg` the readout sits under the table, so
   * opening it — or picking another row while it is open — scrolls it into
   * view; pass the key so a change of row counts too.
   */
  selection?: string | null;
  /** Desktop-only independent body scroll; the selected title and Close stay visible. */
  scrollReadout?: boolean;
}) {
  const pane = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [bodyHeight, setBodyHeight] = useState<number>();
  // Without `selection`, a plain-text title stands in for the row's key.
  const picked = selection ?? (typeof title === 'string' ? title : undefined);
  useLayoutEffect(() => {
    const el = body.current;
    if (!scrollReadout || !open || !el || !window.matchMedia) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const measure = () => setBodyHeight(desktop.matches
      ? Math.max(0, viewBottomOf(el) - el.getBoundingClientRect().top - 32)
      : undefined);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    if (pane.current) observer?.observe(pane.current);
    const scroller = scrollerOf(el);
    if (scroller) observer?.observe(scroller);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [scrollReadout, open, picked]);
  useLayoutEffect(() => {
    if (scrollReadout && body.current) body.current.scrollTop = 0;
  }, [scrollReadout, picked]);
  // A press on a row: counts as a pick even when the key did not change.
  const [pressed, setPressed] = useState(0);
  // The readout scrolls only after the user opens or changes a row — a press
  // on a row, by pointer or by key. A page that opens with a default row
  // selected, or whose selection arrives with its data or the URL, lands at
  // the top: the effect still runs on those changes, but no press is pending.
  //
  // The press stays pending until a commit where the readout is open. In a
  // real browser the press (recorded in the capture phase) and the row's own
  // `onClick` (bubble phase) commit separately: React listens for capture
  // and bubble with two native listeners on its root, and the browser runs
  // a microtask checkpoint between them, which flushes the capture-phase
  // update on its own. Consuming the press in that first commit (still
  // closed, no pane) would leave nothing pending for the commit that opens
  // the readout. jsdom dispatches from script with no checkpoint between
  // listeners, so both land in one commit there. A press that opens nothing
  // lapses after `PRESS_TTL` so a later selection from the data or the URL
  // still lands quietly.
  const pending = useRef<number | null>(null);
  useEffect(() => {
    const pressedAt = pending.current;
    if (pressedAt == null) return undefined;
    if (now() - pressedAt > PRESS_TTL) { pending.current = null; return undefined; }
    if (!open || !pane.current) return undefined;
    if (typeof window === 'undefined' || !window.matchMedia
      || !window.matchMedia('(max-width: 1023.98px)').matches) { pending.current = null; return undefined; }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = pane.current;
    // The press is spent only by a scroll. A readout whose content loads
    // after it mounts (a skeleton first, the card later) can fit the view at
    // mount and outgrow it once loaded. While the press is pending
    // the pane is watched (ResizeObserver) and re-checked whenever its size
    // changes, until it scrolls, `SETTLE_TTL` passes, or the person scrolls
    // or types themselves (their move wins over ours).
    if (revealPane(el, reduce)) { pending.current = null; return undefined; }
    if (typeof ResizeObserver === 'undefined') { pending.current = null; return undefined; }
    let done = false;
    const stop = () => {
      if (done) return;
      done = true;
      // A newer press (this effect's cleanup on re-run) keeps its own.
      if (pending.current === pressedAt) pending.current = null;
      ro.disconnect();
      window.clearTimeout(timer);
      USER_MOVES.forEach((t) => window.removeEventListener(t, stop, true));
    };
    const ro = new ResizeObserver(() => {
      if (done || pending.current !== pressedAt) return;
      if (revealPane(el, reduce)) stop();
    });
    ro.observe(el);
    const timer = window.setTimeout(stop, Math.max(0, SETTLE_TTL - (now() - pressedAt)));
    USER_MOVES.forEach((t) => window.addEventListener(t, stop, { capture: true, passive: true }));
    return stop;
  }, [open, picked, pressed]);
  const onListPress = (e: { target: EventTarget }) => {
    const el = e.target as Element | null;
    if (!el?.closest?.('tbody tr, li, [role="row"], [role="option"]')) return;
    pending.current = now();
    setPressed((n) => n + 1);
  };
  // The keys that open or move a row selection (Enter / Space on a row, the
  // arrows in a listbox) count as a press too.
  const onListKey = (e: { key: string; target: EventTarget }) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') onListPress(e);
  };
  return (
    <div
      data-readout-split={open ? 'open' : 'closed'}
      className={`readout-split grid min-w-0 gap-4 ${open ? 'lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]' : ''} ${className}`}
    >
      <div className="min-w-0" onClickCapture={onListPress} onKeyDownCapture={onListKey}>{children}</div>
      {open && (
        <div ref={pane} data-readout-pane className="min-w-0">
          <NarrowPane>
          <Panel
            className="lg:sticky lg:top-4"
            title={title}
            status={status}
            tag={tag}
            label={label ?? 'Selected row'}
            actions={onClose && (
              <Button variant="ghost" size="icon-sm" aria-label="Close the readout" onClick={onClose} icon={<X className="h-3.5 w-3.5" aria-hidden />} />
            )}
          >
            {scrollReadout ? (
              <div
                key={picked}
                ref={body}
                data-readout-scroll
                role="region"
                aria-label="Selected details"
                tabIndex={bodyHeight === undefined ? undefined : 0}
                style={{ maxHeight: bodyHeight }}
                className="grid min-w-0 content-start gap-3 lg:overflow-y-auto lg:overscroll-contain lg:[overflow-anchor:none]"
              >
                {readout}
                {actions && <div data-readout-actions className="flex flex-wrap items-center gap-2">{actions}</div>}
              </div>
            ) : <>
              {readout}
              {actions && <div data-readout-actions className="flex flex-wrap items-center gap-2">{actions}</div>}
            </>}
          </Panel>
          </NarrowPane>
        </div>
      )}
    </div>
  );
}

/** How long a row press waits for the selection it caused to open the readout. */
const PRESS_TTL = 1500;
/** How long an opened readout is watched for its content to load and grow. */
const SETTLE_TTL = 5000;
/** A person scrolling or typing ends the watch: their move wins over ours. */
const USER_MOVES = ['wheel', 'touchstart', 'keydown'] as const;

/**
 * Brings the open readout into view below the sticky bar, if it is not.
 * Returns true when it scrolled, false when the readout was already in view.
 */
function revealPane(el: HTMLElement, reduce: boolean): boolean {
  // A no-op when the readout's head is already in view below the sticky bar,
  // so the toolbar is not parked under the header for nothing. When it does
  // scroll, it lands below the bar (`scroll-margin-top` = the bar's height).
  el.style.marginBottom = '';
  const top = stickyTop(el);
  const r = el.getBoundingClientRect();
  // "In view" means the readout's actions are in view too, not only its
  // head. The view ends at the scroller's bottom (a phone's tab bar sits
  // below the scroller), not the window's.
  const viewBottom = viewBottomOf(el);
  // The readout is in view when its *card* is — its bottom (border and
  // padding included) 16 px clear of the view's bottom, so the card's own
  // padding and border never land flush on a phone's tab bar.
  const need = r.bottom;
  if (r.top >= top && need + 16 <= viewBottom) return false;
  // When only the card's foot is below the view and its head is already
  // below the bar, scroll just far enough to bring it 16 px clear of the
  // view's bottom; scrolling the head to the top would run to the page's end
  // and park the table's search box half under the sticky tab bar. Only when
  // that would push the head under the bar (a tall readout) does the head go
  // to the top.
  let delta = need + 16 - viewBottom;
  // Never stop with a line sliced by the sticky bar ("8 customers" cut through its x-height). Whatever small block
  // (≤ 48 px: a meta line, a toolbar) would straddle the bar's edge after
  // the scroll is scrolled wholly under it, so the first thing below the
  // bar is a whole element — as long as the card's head stays below it.
  const cut = top + delta;
  const at = document.elementFromPoint?.(r.left + 8, cut);
  let tucked = false;
  if (at && !el.contains(at)) {
    const b = at.getBoundingClientRect();
    if (b.top < cut && b.bottom > cut && b.height <= 48) { delta += b.bottom - cut; tucked = true; }
  }
  if (r.top >= top && r.top - delta >= top) {
    const sc = scrollerOf(el);
    // When the scroller runs out before the tucked block is wholly under the
    // bar (the readout is the page's last block), the readout takes the
    // missing room as a bottom margin while it is open, so no sliver of the
    // block shows.
    if (tucked) {
      const room = sc
        ? sc.scrollHeight - sc.clientHeight - sc.scrollTop
        : document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      if (delta > room + 0.5) el.style.marginBottom = `${Math.ceil(delta - room)}px`;
    }
    const opts: ScrollToOptions = { top: delta, behavior: reduce ? 'auto' : 'smooth' };
    if (sc) sc.scrollBy?.(opts); else window.scrollBy?.(opts);
    return true;
  }
  // The head lands 8 px below the bar, unless the block before the card ends
  // less than 8 px above it: then the head lands that much below the bar
  // instead, so the block ends exactly at the bar's edge rather than showing
  // as a sliver.
  const gap = r.top - precedingBottom(el);
  // `scroll-margin-top` is measured from the scroller's own top edge, but
  // `top` is a viewport y; only the part of `top` inside the scroller is
  // margin, or a scroller that starts under an app bar would count that
  // offset twice.
  el.style.scrollMarginTop = `${scrollMarginFor(el, top) + (gap >= 0 && gap < 8 ? gap : 8)}px`;
  // `start`: the readout's head lands at the top of the view. `nearest`
  // would leave a tall readout's top below the fold.
  el.scrollIntoView?.({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  return true;
}
/**
 * The bottom of whatever is drawn just before `el` in its column: the nearest
 * previous sibling with a box, looking up through its ancestors. `-Infinity`
 * when nothing precedes it.
 */
export function precedingBottom(el: Element): number {
  let node: Element | null = el;
  while (node && node !== document.body) {
    for (let sib = node.previousElementSibling; sib; sib = sib.previousElementSibling) {
      const b = sib.getBoundingClientRect();
      if (b.height > 0 && b.width > 0) return b.bottom;
    }
    node = node.parentElement;
  }
  return -Infinity;
}
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** The nearest scrolling ancestor, or `null` for the window. */
export function scrollerOf(from: Element): HTMLElement | null {
  let scroller: HTMLElement | null = from.parentElement;
  while (scroller && scroller !== document.body) {
    const oy = window.getComputedStyle(scroller).overflowY;
    if (oy === 'auto' || oy === 'scroll') return scroller;
    scroller = scroller.parentElement;
  }
  return null;
}

/**
 * How far below its scroller's top edge the readout's head must land: the
 * viewport y `top` (from `stickyTop`) less the scroller's own top. For the
 * window the two are the same.
 */
export function scrollMarginFor(from: Element, top: number): number {
  const scroller = scrollerOf(from);
  const rootTop = scroller ? Math.max(0, scroller.getBoundingClientRect().top) : 0;
  return Math.max(0, top - rootTop);
}

/** The bottom of the readout's visible area: its scroller's, or the window's. */
export function viewBottomOf(from: Element): number {
  const win = window.innerHeight || document.documentElement.clientHeight;
  const scroller = scrollerOf(from);
  return scroller ? Math.min(win, scroller.getBoundingClientRect().bottom || win) : win;
}

/**
 * The top of the readout's visible area: the top of its scroller (or the
 * window), pushed down by anything pinned there (a sticky bar or tab row
 * that does not contain the readout). The readout must land below it.
 */
export function stickyTop(from: Element): number {
  let scroller: HTMLElement | null = from.parentElement;
  while (scroller && scroller !== document.body) {
    const oy = window.getComputedStyle(scroller).overflowY;
    if (oy === 'auto' || oy === 'scroll') break;
    scroller = scroller.parentElement;
  }
  const root = scroller && scroller !== document.body ? scroller : null;
  let top = root ? Math.max(0, root.getBoundingClientRect().top) : 0;
  (root ?? document.body).querySelectorAll<HTMLElement>('.sticky, [data-sticky-top]').forEach((n) => {
    if (n.contains(from) || from.contains(n)) return;
    const cs = window.getComputedStyle(n);
    if (cs.position !== 'sticky' && cs.position !== 'fixed') return;
    const r = n.getBoundingClientRect();
    if (r.height > 0 && r.top <= top + 1 && r.bottom > top && r.bottom < window.innerHeight / 2) top = r.bottom;
  });
  return top;
}
