/**
 * `Sheet` — a modal bottom sheet for a phone.
 *
 * On a 390 px phone an anchored menu covers the very card it acts on and
 * hides its subject. A sheet is the phone idiom (iOS action sheets, Material
 * bottom sheets): a scrim, the subject as a heading, full-width 44 px rows,
 * one fit-to-content detent.
 *
 *  - `role="dialog" aria-modal`, labelled by `title`, on `useDialogFocus`
 *    (the kit's dialog contract): focus moves to the first
 *    row, Tab cycles, Escape closes the innermost overlay, the page behind is
 *    scroll-locked.
 *  - The grabber is a real button named "Close" and the last Tab stop (a web
 *    page gets no swipe-to-dismiss gesture from a screen reader).
 *  - Drag the grabber or the title down to dismiss: past a quarter of the
 *    sheet's height, or a flick faster than 0.5 px/ms (`shouldDismiss`).
 *    A mouse drags the grabber only, so it never steals a text selection.
 *  - A finger drags the **body** too, when it is
 *    scrolled to the top and the drag starts downward (Vaul's `shouldDrag`);
 *    an upward start, or a body scrolled down, scrolls instead. Anything
 *    inside `[data-sheet-swipe-ignore]` never starts a drag. Touch events,
 *    not pointer events, because a `pan-y` body hands a pointer to the
 *    browser's scroll (a `pointercancel`) before the drag could claim it.
 *  - Closing slides the sheet down and fades the
 *    scrim in 160 ms (from where a drag let go), then it unmounts. While it
 *    leaves it is `inert` and hidden from assistive technology, and focus has
 *    already gone back. Under reduced motion it goes at once.
 *  - `returnFocus` sends focus somewhere other than the trigger on close (the
 *    moved card's ⋯), one frame after close; the fallback is the element
 *    focused before open, then `main`.
 *  - Under reduced motion nothing slides (the global reduce rule); a drag the
 *    person drives still follows the finger.
 *
 * Children read `SheetContext` (true inside a sheet): `MenuItem` takes the
 * 44 px phone row from it, so a `Menu`'s items need no change.
 * `Popover` and `Menu` render this with `phone="sheet"` below 641 px.
 */
import { createContext, useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useDialogFocus, useDialogTitleId } from './useDialogFocus';
import { DURATION, motionReduced } from './motion';

/** True inside a `Sheet`: rows take the phone size (44 px, body text). */
export const SheetContext = createContext(false);

export type SheetCloseHow = 'escape' | 'scrim' | 'drag' | 'close' | 'action';

/**
 * Whether a released drag dismisses the sheet. `dy` is the downward travel
 * in px, `vy` the release speed in px/ms (downward positive), `height` the
 * sheet's height. A quarter of the height, or a flick over 0.5 px/ms.
 */
export function shouldDismiss(dy: number, vy: number, height: number): boolean {
  if (dy <= 0) return false;
  return dy > 0.25 * height || vy > 0.5;
}

export interface SheetProps {
  open: boolean;
  /** The subject: labels the dialog and is drawn as its heading (one line). */
  title: ReactNode;
  onClose: (how: SheetCloseHow) => void;
  /** Where focus goes after close (default: what was focused before open). */
  returnFocus?: () => HTMLElement | null;
  children: ReactNode;
}

interface Drag { id: number; y0: number; y: number; t: number; vy: number }

/** The exit slide, as the toast's: one step faster than the entry (`--duration-quick`). */
export const SHEET_EXIT_MS = DURATION.quick;

const reducedMotion = motionReduced;

export function Sheet({ open, title, onClose, returnFocus, children }: SheetProps) {
  // Hooks first, unconditionally (React error #310): this returns null when closed.
  const panelRef = useRef<HTMLDivElement>(null);
  // A closed sheet is `inert`, set on the element: a spread `inert=""` writes nothing under React 19,
  // where `inert` is a boolean prop, and `inert={true}` warns under React 18.
  const rootRef = useRef<HTMLDivElement>(null);
  const titleId = useDialogTitleId('sheet-title');
  const drag = useRef<Drag | null>(null);
  // A drag that ends on the grabber also fires its click; that is not a Close.
  const dragged = useRef(false);
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const onEscape = useCallback(() => onClose('escape'), [onClose]);
  const bodyRef = useRef<HTMLDivElement>(null);
  // The exit: after `open` turns false the sheet stays mounted for
  // the slide, drawing what it last showed (a caller may already render
  // nothing for a closed menu).
  const [leaving, setLeaving] = useState(false);
  const wasOpen = useRef(open);
  const last = useRef<{ title: ReactNode; children: ReactNode }>({ title, children });
  if (open) last.current = { title, children };
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useDialogFocus({ open, panelRef, onClose: onEscape, returnFocus });

  useEffect(() => {
    if (open) { wasOpen.current = true; setLeaving(false); return undefined; }
    if (!wasOpen.current) return undefined;
    wasOpen.current = false;
    if (reducedMotion()) { setDy(0); return undefined; }
    setLeaving(true);
    const timer = window.setTimeout(() => { setLeaving(false); setDy(0); }, SHEET_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  // The drag's three steps, shared by the pointer (grabber, title) and the
  // touch (body) paths.
  const begin = (id: number, y: number, t: number) => {
    drag.current = { id, y0: y, y, t, vy: 0 };
    dragged.current = false;
    setDragging(true);
  };
  const follow = (id: number, y: number, t: number) => {
    const d = drag.current;
    if (!d || d.id !== id) return;
    const dt = Math.max(1, t - d.t);
    d.vy = (y - d.y) / dt;
    d.y = y;
    d.t = t;
    // Downward follows the finger; upward is damped and springs back.
    const raw = y - d.y0;
    setDy(raw >= 0 ? raw : -Math.sqrt(-raw) * 2);
  };
  const release = (id: number, y: number) => {
    const d = drag.current;
    if (!d || d.id !== id) return;
    drag.current = null;
    setDragging(false);
    const travel = y - d.y0;
    const height = panelRef.current?.getBoundingClientRect().height || 1;
    if (Math.abs(travel) < 4) { setDy(0); return; }
    dragged.current = true;
    // A dismiss leaves `dy` where the finger let go: the exit slides on from there.
    if (shouldDismiss(travel, d.vy, height)) { closeRef.current('drag'); return; }
    setDy(0);
  };
  const cancel = () => { drag.current = null; setDragging(false); setDy(0); };

  // The body: touch only, at scrollTop 0, starting downward. Native
  // listeners, because the move must be cancellable (`passive: false`) to
  // keep the browser from scrolling or overscrolling the body meanwhile.
  const showing = open || leaving;
  // `leaving` too: the root unmounts in the commit `open` turns false and mounts again for the slide.
  useLayoutEffect(() => { rootRef.current?.toggleAttribute('inert', !open); }, [open, leaving]);
  useEffect(() => {
    const body = bodyRef.current;
    if (!open || !body) return undefined;
    let armed: { id: number; y: number; t: number } | null = null;
    const onStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (e.touches.length !== 1 || !touch) { armed = null; return; }
      if ((e.target as Element | null)?.closest?.('[data-sheet-swipe-ignore]')) { armed = null; return; }
      armed = body.scrollTop <= 0 ? { id: touch.identifier, y: touch.clientY, t: e.timeStamp } : null;
    };
    const onMove = (e: TouchEvent) => {
      const touch = Array.from(e.touches).find((x) => x.identifier === (drag.current?.id ?? armed?.id));
      if (!touch) return;
      if (armed && !drag.current) {
        const dy0 = touch.clientY - armed.y;
        if (Math.abs(dy0) < 4) return;
        // Upward, or the body scrolled meanwhile: it is a scroll, not a drag.
        if (dy0 < 0 || body.scrollTop > 0) { armed = null; return; }
        begin(armed.id, armed.y, armed.t);
        armed = null;
      }
      if (drag.current) {
        if (e.cancelable) e.preventDefault();
        follow(touch.identifier, touch.clientY, e.timeStamp);
      }
    };
    const onEnd = (e: TouchEvent) => {
      armed = null;
      const d = drag.current;
      if (!d) return;
      const touch = Array.from(e.changedTouches).find((x) => x.identifier === d.id);
      if (touch) release(d.id, touch.clientY); else if (e.type === 'touchcancel') cancel();
    };
    body.addEventListener('touchstart', onStart, { passive: true });
    body.addEventListener('touchmove', onMove, { passive: false });
    body.addEventListener('touchend', onEnd);
    body.addEventListener('touchcancel', onEnd);
    return () => {
      body.removeEventListener('touchstart', onStart);
      body.removeEventListener('touchmove', onMove);
      body.removeEventListener('touchend', onEnd);
      body.removeEventListener('touchcancel', onEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the steps read refs; re-bind per open
  }, [open, showing]);

  if (!showing || typeof document === 'undefined') return null;

  const start = (mouseOk: boolean) => (e: ReactPointerEvent<HTMLElement>) => {
    if (!open) return;
    if (e.pointerType === 'mouse' && (!mouseOk || e.button !== 0)) return;
    begin(e.pointerId, e.clientY, e.timeStamp);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* no capture in a test DOM */ }
  };
  const move = (e: ReactPointerEvent<HTMLElement>) => follow(e.pointerId, e.clientY, e.timeStamp);
  const end = (e: ReactPointerEvent<HTMLElement>) => release(e.pointerId, e.clientY);
  const dragProps = (mouseOk: boolean) => ({
    onPointerDown: start(mouseOk), onPointerMove: move, onPointerUp: end, onPointerCancel: cancel,
  });
  const height = panelRef.current?.getBoundingClientRect().height || 0;
  const fade = dy > 0 && height > 0 ? Math.max(0, 1 - dy / height) : 1;

  const shown = open ? { title, children } : last.current;

  return createPortal(
    <div
      ref={rootRef}
      data-sheet-root
      data-sheet-leaving={leaving && !open ? '' : undefined}
      aria-hidden={open ? undefined : true}
      className={`fixed inset-0 z-[110] ${open ? '' : 'pointer-events-none'}`}
    >
      <div
        aria-hidden
        data-sheet-scrim
        data-motion={open ? 'scrim' : undefined}
        className={`absolute inset-0 bg-scrim ${open ? '' : 'sheet-scrim-out'}`}
        style={{ opacity: open ? fade : 0 }}
        onClick={(e) => { e.stopPropagation(); onClose('scrim'); }}
      />
      <div
        ref={panelRef}
        role={open ? 'dialog' : undefined}
        aria-modal={open ? 'true' : undefined}
        aria-labelledby={titleId}
        tabIndex={-1}
        data-sheet
        data-elevation="raised"
        className={`sheet absolute inset-x-0 bottom-0 mx-auto flex w-full max-w-[640px] flex-col rounded-t-lg border-t border-edge bg-raised focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${open ? (dragging ? '' : 'sheet-settle') : 'sheet-out'}`}
        style={{ transform: open ? (dy ? `translateY(${dy}px)` : undefined) : 'translateY(100%)' }}
      >
        <div data-sheet-head className="shrink-0 cursor-grab touch-none select-none pt-6" {...dragProps(false)}>
          <h2 id={titleId} className="truncate px-4 pb-2 text-sm font-medium text-ink">{shown.title}</h2>
        </div>
        <div ref={bodyRef} data-dialog-body data-sheet-body className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-edge" style={{ touchAction: 'pan-y' }}>
          <SheetContext.Provider value>{shown.children}</SheetContext.Provider>
        </div>
        {/* The grabber: drawn at the top, last in the Tab order. */}
        <button
          type="button"
          aria-label="Close"
          data-dialog-close
          data-sheet-grabber
          onClick={() => { if (dragged.current) { dragged.current = false; return; } onClose('close'); }}
          className="absolute inset-x-0 top-0 mx-auto flex h-6 w-24 cursor-grab touch-none items-center justify-center rounded-md focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          {...dragProps(true)}
        >
          <span aria-hidden className="h-1 w-9 rounded-full bg-fill-strong" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
