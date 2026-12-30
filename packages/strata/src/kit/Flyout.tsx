/**
 * An anchored, non-modal overlay.
 *
 * The fifth container, beside `Dialog`, `Drawer`, `Popover` and the page. A
 * flyout is **a glance at something beside your work**: it floats over the
 * page, anchored to the control that opened it, and the page underneath is not
 * moved, dimmed, made inert or trapped: a notifications list opened from a
 * bell, or an app launcher opened from a side rail.
 *
 * What it is not, and why each is a rule rather than a style:
 *
 *  - **Not docked.** A docked panel opened by a 300 ms hover moves every
 *    pixel of the page to the side — a preview that relays out the work
 *    surface is the opposite of a glance. A flyout is `position: fixed` and never takes
 *    layout from anything.
 *  - **Not a dialog.** No backdrop, no focus trap, no `aria-modal`, and no
 *    `role="dialog"`: it is a `region` with a heading. Tab moves through it
 *    and out of it in document order, which is why the caller renders it
 *    immediately after its trigger.
 *  - **Not clipped.** Fixed, so the rail's own scroller cannot cut it off. The
 *    rail has no `transform`, `filter` or `contain`, which is what keeps a
 *    fixed descendant fixed to the viewport.
 *
 * What it owns: the geometry (8 px right of the rail, top-aligned with the
 * trigger, clamped into the viewport with an 8 px margin); an invisible
 * **bridge** across the gap between the trigger and the panel, so a pointer
 * crossing it never "leaves"; Escape (bubble phase, so a confirm raised from
 * inside keeps its own Escape) and a press outside, both of
 * which call `onDismiss`; and returning focus to the trigger when Escape is
 * pressed with focus inside. Opening, closing, hover intent and pinning are the
 * caller's — they differ from one trigger to another.
 *
 * On a phone (`sheet`) it is a sheet anchored above the bottom bar: full width
 * less 8 px each side, no scrim, at most 70 % of the viewport tall.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { layoutBox, useExitGhost } from './motion';

export type FlyoutDismiss = 'escape' | 'outside';

const MARGIN = 8;

/**
 * Where the panel goes. Pure, so it is unit-tested without a layout engine.
 * `edge` is the right edge of the band the trigger sits in (the rail), so the
 * panel clears the frame rather than overlapping it.
 */
export function placeFlyout(
  anchor: { top: number; right: number; height: number },
  panel: { width: number; height: number },
  viewport: { width: number; height: number },
  edge?: number,
): { left: number; top: number } {
  let left = (edge ?? anchor.right) + MARGIN;
  if (left + panel.width > viewport.width - MARGIN) left = Math.max(MARGIN, viewport.width - MARGIN - panel.width);
  const top = Math.min(
    Math.max(MARGIN, anchor.top - MARGIN),
    Math.max(MARGIN, viewport.height - MARGIN - panel.height),
  );
  return { left, top };
}

export function Flyout({
  id, open, anchorRef, labelledBy, sheet = false, width = 360, onDismiss,
  onPointerEnter, onPointerLeave, className = '', children, attrs, initialFocusRef,
}: {
  id: string;
  open: boolean;
  /** The trigger. Its rect places the panel; a press on it is not "outside". */
  anchorRef: RefObject<HTMLElement | null>;
  /** The id of the panel's own heading. */
  labelledBy: string;
  /** A phone: a sheet above the bottom bar instead of a panel beside the rail. */
  sheet?: boolean;
  width?: number;
  onDismiss: (how: FlyoutDismiss) => void;
  /** Hover-intent hooks; fired by the panel and by the bridge. */
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  className?: string;
  children: ReactNode;
  /** Data attributes for the panel (selectors, measurement hooks). */
  attrs?: Record<`data-${string}`, string>;
  /** Focus only after the initially hidden panel has been placed. */
  initialFocusRef?: RefObject<HTMLElement | null>;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const panelGhost = useExitGhost<HTMLElement>('fade', panelRef);
  const bridgeRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ panel: CSSProperties; bridge: CSSProperties | null } | null>(null);
  const ready = open && (sheet || place !== null);
  useEffect(() => {
    if (!ready || !initialFocusRef) return undefined;
    // A lazy parent's Suspense boundary can still hide a measured panel.
    // Fixed frame counts race that reveal, especially with reduced motion.
    let frame = 0;
    const focusWhenVisible = () => {
      const input = initialFocusRef.current;
      if (!input) return;
      if (!input.getClientRects().length || getComputedStyle(input).visibility === 'hidden') {
        frame = requestAnimationFrame(focusWhenVisible);
        return;
      }
      input.focus();
    };
    frame = requestAnimationFrame(focusWhenVisible);
    return () => cancelAnimationFrame(frame);
  }, [ready, initialFocusRef]);

  useLayoutEffect(() => {
    if (!open || sheet) { setPlace(null); return undefined; }
    const measure = () => {
      const a = anchorRef.current?.getBoundingClientRect();
      const p = panelRef.current ? layoutBox(panelRef.current) : undefined;
      if (!a || !p) return;
      const band = anchorRef.current?.closest('[data-band="rail"]')?.getBoundingClientRect();
      const { left, top } = placeFlyout(
        a, { width: p.width, height: p.height },
        { width: window.innerWidth, height: window.innerHeight }, band?.right,
      );
      setPlace({
        panel: { position: 'fixed', left, top, width },
        // The bridge spans the trigger's height, from its right edge to the
        // panel's left edge.
        bridge: left > a.right ? { position: 'fixed', left: a.right, top: a.top, width: left - a.right, height: a.height } : null,
      });
    };
    measure();
    window.addEventListener('resize', measure);
    // The content can change height after it opens (a list arriving), and the
    // clamp into the viewport depends on the height.
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (ro && panelRef.current) ro.observe(panelRef.current);
    return () => { window.removeEventListener('resize', measure); ro?.disconnect(); };
  }, [open, sheet, width, anchorRef]);

  // Held in a ref: an inline `onDismiss` must not tear the listeners down and add them again each render.
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  useEffect(() => {
    if (!open) return undefined;
    const onDismiss = (how: FlyoutDismiss) => dismissRef.current(how);
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const inside = !!panelRef.current?.contains(document.activeElement);
      onDismiss('escape');
      if (inside) anchorRef.current?.focus();
    }
    function onDown(e: PointerEvent | MouseEvent) {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || bridgeRef.current?.contains(t) || anchorRef.current?.contains(t)) return;
      // A press inside another overlay raised from this one (a confirm) is
      // not a press outside it.
      if ((t as Element).closest?.('[role="dialog"], [data-toast], [data-popover-layer]')) return;
      onDismiss('outside');
    }
    // Bubble phase on purpose: a modal opened over this one handles
    // its own Escape in the capture phase and stops it here.
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, anchorRef]);

  if (!open) return null;

  const panelStyle: CSSProperties = sheet
    ? {
        position: 'fixed', left: MARGIN, right: MARGIN,
        bottom: `calc(3.5rem + ${MARGIN}px + env(safe-area-inset-bottom))`, maxHeight: '70vh',
      }
    // Invisible for the one frame before it is measured, so it never paints
    // in the wrong place.
    : (place?.panel ?? { position: 'fixed', left: 0, top: 0, width, visibility: 'hidden' });

  return (
    <>
      {place?.bridge && (
        <div
          ref={bridgeRef}
          aria-hidden
          data-flyout-bridge
          style={{ ...place.bridge, zIndex: 109 }}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
        />
      )}
      <section
        ref={panelGhost}
        id={id}
        role="region"
        aria-labelledby={labelledBy}
        data-flyout
        {...attrs}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        style={{ ...panelStyle, zIndex: 110, maxHeight: sheet ? '70vh' : 'min(560px, calc(100vh - 16px))' }}
        // Level 1 of the elevation scale. Beside the rail it slides out of the rail once placed;
        // as a phone sheet it rises like a dialog. It leaves as a ghost (`motion.ts`).
        data-elevation="float"
        data-motion={sheet ? 'dialog' : place ? 'fly' : undefined}
        className={`flex flex-col overflow-hidden s-corner-surface border border-edge bg-raised ${className}`}
      >
        {children}
      </section>
    </>
  );
}

