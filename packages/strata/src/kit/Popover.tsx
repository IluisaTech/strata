/**
 * Anchored triggers — `Popover`, and the trigger under `Menu`.
 *
 * The trigger *is* a `Button` (a control with a label that does something when
 * you press it), and what it sizes to is decided by its own `className`. This
 * component owns four behaviours and nothing else — the content of the
 * popover is entirely the caller's:
 *
 *  - `aria-haspopup` and `aria-expanded` on the trigger, so a screen-reader
 *    user knows a menu opened;
 *  - closing on an outside click, with the listener removed on unmount;
 *  - Escape to close;
 *  - focus back on the trigger when the popover closes, never on `<body>`.
 *
 * This is deliberately **not** a `Dialog`. A popover is anchored to its trigger
 * and does not take the page: it has no scrim, it does not trap Tab, and the
 * page behind it is not inert. A panel that is not a menu is a non-modal
 * `role="dialog"` named by its trigger (or `title`): focus moves into it on
 * open, Tab from the trigger goes into it, and Escape or Tab past either end
 * closes it back onto the trigger. The dialog policy in `Dialog`'s doc comment
 * still decides between a dialog, a drawer and a page; this is the fourth
 * thing, and it is for a menu or a small control surface that belongs to the
 * button that opened it.
 */
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent as ReactFocusEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { Button, type ButtonProps, type ButtonSize, type ButtonVariant, type ButtonTone } from './Button';
import { Sheet, SheetContext } from './Sheet';
import { usePhone } from './usePhone';
import { Kbd, ariaKeyshortcuts, usePlatform } from './Kbd';
import { initialFocusTarget, tabStops, usePopupLayer } from './useDialogFocus';
import { layoutBox, originAt, useExitGhost } from './motion';

export type PopoverAlign = 'start' | 'end';

interface PopoverOwnProps {
  /** The trigger's label. Omit only with `size="icon"` and an `aria-label`. */
  label?: ReactNode;
  /** Leading glyph on the trigger. */
  icon?: ReactNode;
  /** Shows a chevron that rotates when open. Menus want it; icon buttons do not. */
  chevron?: boolean;
  /** The trigger's `Button` variant. Defaults to `secondary`. */
  variant?: ButtonVariant;
  /** The trigger's `Button` size. Defaults to `md`; the icon sizes need an `aria-label`. */
  size?: ButtonSize;
  /** The trigger's `Button` tone. */
  tone?: ButtonTone;
  /** Disables the trigger, so the panel cannot open. */
  disabled?: boolean;
  /** Which edge of the trigger the panel is aligned to. */
  align?: PopoverAlign;
  /**
   * Which way the panel opens from the trigger: `bottom` (default), `top`
   * or `right`. Use `top` for a trigger pinned to the bottom of the viewport,
   * where a downward panel would open off-screen.
   */
  side?: 'bottom' | 'top' | 'right';
  /**
   * Makes the wrapper a block that fills its row, rather than an
   * `inline-block` that shrinks to the trigger. Use it for a full-width
   * trigger row. Off by default.
   */
  block?: boolean;
  /**
   * Renders the caller's own trigger element instead of a `Button`. It is
   * called with the ref, the ARIA attributes, the click handler and the open
   * state, which the element must apply.
   */
  trigger?: (props: PopoverTriggerProps) => ReactNode;
  /** Layout only — the trigger's width, for a trigger that fills its field. */
  triggerClassName?: string;
  /** Layout only — the panel's width. */
  panelClassName?: string;
  /**
   * The trigger's accessible name. Required when the trigger has no visible
   * label (an icon size); also the phone sheet's heading when `sheetTitle` is unset.
   */
  'aria-label'?: string;
  /**
   * How the surface opens on a phone (≤ 640 px). `anchored` (default) is the
   * panel beside the trigger; `sheet` is a bottom `Sheet` with `sheetTitle`
   * as its heading. Wider screens always get the anchored panel.
   */
  phone?: 'anchored' | 'sheet';
  /** The sheet's heading — the subject the menu acts on ("Set up Northwind workspace"). Defaults to `aria-label`, then `label`. */
  sheetTitle?: ReactNode;
  /**
   * The panel's accessible name. A panel that is not a menu is a `role="dialog"`
   * named by its trigger; pass this when the trigger's text does not say what
   * the panel is ("Filters" for a funnel icon).
   */
  title?: string;
  /** Sheet only: where focus goes after close when the trigger may have moved or gone (the moved card's ⋯). Default: the trigger. */
  returnFocus?: () => HTMLElement | null;
  /**
   * The popover's content. Called with `close` so an item can dismiss the
   * popover after doing its work.
   */
  children: (close: () => void) => ReactNode;
  /**
   * Whether the panel is open, for a caller that holds the open state itself
   * (with `onOpenChange`). Omit both for the usual self-managed popover.
   */
  open?: boolean;
  /**
   * Called with the new open state whenever the panel opens or closes. With
   * `open`, the caller must update its state here for the panel to change.
   */
  onOpenChange?: (open: boolean) => void;
}

export interface PopoverTriggerProps {
  ref: Ref<HTMLButtonElement>;
  /** The trigger's id: a dialog panel is named by it. */
  id: string;
  'aria-haspopup': 'menu' | 'listbox' | 'dialog' | 'true';
  'aria-expanded': boolean;
  'aria-controls': string | undefined;
  onClick: () => void;
  open: boolean;
}

/**
 * Where a `side="right"` panel goes: fixed, 8 px right of the trigger's row,
 * bottom-aligned with it (`align="end"`) or top-aligned (`align="start"`, its
 * first row level with the trigger when `firstRow` is known). `edge` is the
 * trigger's container's right edge (the rail, or a `data-popover-edge` box
 * such as a Kanban card): the panel opens past it; with no room on the right
 * it flips to the trigger's left, and only when neither side fits is it
 * shifted into the viewport with an 8 px margin. Fixed, because the rail is a
 * scroller and an absolutely positioned panel inside it would be clipped.
 */
export function placeRight(
  anchor: DOMRect, panel: { width: number; height: number }, align: PopoverAlign,
  viewport = { width: window.innerWidth, height: window.innerHeight },
  edge?: number,
  firstRow?: number,
  /** Unused (a flip is anchored to the trigger, not its container); kept so callers compile. */
  _edgeLeft?: number,
  /**
   * The left edge of the next marked container to the right (the next
   * column's card). A panel opened past its own container that would reach
   * within 8 px of it opens from the trigger instead; if that does not clear
   * it either, it flips as when the viewport has no room.
   */
  obstacle?: number,
): { left: number; top: number } {
  const M = 8;
  let left = (edge ?? anchor.right) + M;
  // The obstacle check applies only where the menu fits — opened past its
  // card it would butt the next card, opened from the trigger it clears it. When neither
  // clears, the panel stays where it is and overlaps the next column (as
  // Trello and Linear card menus do); it never jumps sideways onto another
  // column.
  if (obstacle != null && edge != null && left + panel.width > obstacle - M
    && anchor.right + M + panel.width <= Math.min(viewport.width, obstacle) - M) {
    left = anchor.right + M;
  }
  if (left + panel.width > viewport.width - M) {
    // No room in the viewport on the right: **flip** to the trigger's left
    // and **shift** into the viewport — Floating UI's `flip` + `shift`
    // (https://floating-ui.com/docs/flip). The panel's right edge is aligned
    // to the trigger's left edge, so it stays with its ⋯; flipped past the
    // trigger's *container*, a menu in a 188–220 px column would sit over the
    // column to the left, far from its ⋯.
    const flipped = anchor.left - M - panel.width;
    left = flipped >= M ? flipped : Math.max(M, viewport.width - M - panel.width);
  }
  // Top-aligned, the panel's *first
  // row* is level with the trigger (centre on centre) when the caller knows
  // where that row sits (`firstRow`: panel top to the row's centre); the
  // otherwise the panel's top edge is level with the trigger's top, which
  // puts the first row a padding low.
  let top = align === 'end' ? anchor.bottom - panel.height
    : firstRow != null ? anchor.top + anchor.height / 2 - firstRow : anchor.top;
  top = Math.min(Math.max(M, top), Math.max(M, viewport.height - M - panel.height));
  return { left, top };
}

/** A box in viewport coordinates. */
export interface Box { left: number; top: number; right: number; bottom: number }

/**
 * Where a `side="bottom"` / `side="top"` panel goes so it stays on screen. A
 * menu opened at a phone's right and bottom edges would otherwise land off
 * screen, and a page that clips its overflow cannot scroll it into reach.
 *
 *  - **Flip**: the asked side, unless the panel does not fit there and the
 *    other side has more room; then the other side.
 *  - **Shift**: the asked edge alignment, unless the panel would cross the
 *    bounds; then the other alignment, and if neither fits, clamped inside.
 *  - **Cap**: when neither side fits, the panel's height is capped to the room
 *    on the side it took, and it scrolls.
 *
 * `bounds` is the viewport intersected with every clipping ancestor. Returns
 * the panel's left edge in viewport coordinates.
 */
export function placeAnchored(
  anchor: Box, panel: { width: number; height: number }, side: 'bottom' | 'top', align: PopoverAlign, bounds: Box,
): { side: 'bottom' | 'top'; left: number; maxHeight?: number } {
  const M = 8;
  const GAP = 4;
  const below = bounds.bottom - M - (anchor.bottom + GAP);
  const above = anchor.top - GAP - (bounds.top + M);
  const fits = (s: 'bottom' | 'top') => (s === 'bottom' ? below : above) >= panel.height;
  const other = side === 'bottom' ? 'top' : 'bottom';
  const room = (s: 'bottom' | 'top') => (s === 'bottom' ? below : above);
  const chosen = fits(side) || (!fits(other) && room(side) >= room(other)) ? side : other;
  const maxHeight = fits(chosen) ? undefined : Math.max(96, Math.floor(room(chosen)));

  const lo = bounds.left + M;
  const hi = bounds.right - M - panel.width;
  const startLeft = anchor.left;
  const endLeft = anchor.right - panel.width;
  const ok = (x: number) => x >= lo && x <= hi;
  const want = align === 'end' ? endLeft : startLeft;
  const alt = align === 'end' ? startLeft : endLeft;
  const left = ok(want) ? want : ok(alt) ? alt : Math.min(Math.max(lo, want), Math.max(lo, hi));
  return { side: chosen, left, maxHeight };
}

/**
 * The viewport, cut down by every ancestor of `el` that clips its overflow.
 *
 * An axis counts only when the ancestor really clips it — `hidden`/`clip`, or
 * a scroller that actually scrolls on that axis. A sideways-only scroller
 * (`overflow-x:auto`, so the browser computes `overflow-y:auto` too) is not a
 * vertical bound just because the spec forces its other axis off `visible`.
 *
 * The panel itself is portalled into a fixed layer, outside all of these; this
 * tells whether the *trigger* is still in view.
 */
export function clipBounds(el: Element | null): Box {
  let box: Box = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  for (let n = el?.parentElement ?? null; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    const cs = window.getComputedStyle(n);
    const hard = (v: string) => v === 'hidden' || v === 'clip';
    const scrolls = (v: string) => v === 'auto' || v === 'scroll';
    const clipsX = hard(cs.overflowX) || (scrolls(cs.overflowX) && n.scrollWidth > n.clientWidth + 1);
    const clipsY = hard(cs.overflowY) || (scrolls(cs.overflowY) && n.scrollHeight > n.clientHeight + 1);
    if (!clipsX && !clipsY) continue;
    const r = n.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    box = {
      left: clipsX ? Math.max(box.left, r.left) : box.left,
      right: clipsX ? Math.min(box.right, r.right) : box.right,
      top: clipsY ? Math.max(box.top, r.top) : box.top,
      bottom: clipsY ? Math.min(box.bottom, r.bottom) : box.bottom,
    };
  }
  return box;
}

/**
 * Where a `side="bottom"` / `"top"` panel sits in the fixed layer: the left
 * edge and side from `placeAnchored` against the viewport, then the top from
 * the side taken and the (possibly capped) height.
 */
export function placeFixed(
  anchor: Box, panel: { width: number; height: number }, side: 'bottom' | 'top', align: PopoverAlign,
  viewport: Box = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight },
): { side: 'bottom' | 'top'; left: number; top: number; maxHeight?: number } {
  const GAP = 4;
  const placed = placeAnchored(anchor, panel, side, align, viewport);
  const height = placed.maxHeight != null ? Math.min(panel.height, placed.maxHeight) : panel.height;
  const top = placed.side === 'bottom' ? anchor.bottom + GAP : anchor.top - GAP - height;
  return { ...placed, top };
}

/**
 * Every popover panel carries this attribute. Overlays that close on a press
 * outside themselves (`Flyout`, a parent popover) and the dialog focus
 * tracker treat a press or focus inside a popover layer as their own.
 */
export const POPOVER_LAYER = 'data-popover-layer';

function usePopover(onClosed?: () => void, asSheet = false, held?: { open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const [own, setOwn] = useState(false);
  const controlled = held?.open !== undefined;
  const open = controlled ? !!held!.open : own;
  const openNow = useRef(open);
  openNow.current = open;
  // The caller's callbacks are held in refs: an inline `onOpenChange` or `onClosed` is a new function on
  // every render, and the listeners below must not be torn down and added again for it.
  const onOpenChange = useRef(held?.onOpenChange);
  onOpenChange.current = held?.onOpenChange;
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;
  const setOpen = useCallback((next: boolean | ((was: boolean) => boolean)) => {
    const value = typeof next === 'function' ? next(openNow.current) : next;
    if (!controlled) setOwn(value);
    if (value !== openNow.current) onOpenChange.current?.(value);
  }, [controlled]);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // How the last press arrived: a pointer, or a key.
  const byPointer = useRef(false);

  const close = useCallback(() => {
    setOpen(false);
    // Focus goes back to the trigger, always. A popover that closes into
    // `<body>` sends a keyboard user back to the top of the document.
    // After a pointer pick the focus still returns, but without the keyboard
    // ring — a ring left on a trigger after a click reads as a stuck selection.
    triggerRef.current?.focus(byPointer.current ? ({ focusVisible: false } as FocusOptions) : undefined);
    onClosedRef.current?.();
  }, [setOpen]);

  // A layer over a modal it sits in: Escape on its trigger or in its panel closes it, not the modal.
  const isTop = usePopupLayer(open && !asSheet, (t) => !!(rootRef.current?.contains(t) || panelRef.current?.contains(t)));
  useEffect(() => {
    // A sheet owns its own dismissal (scrim, Escape, drag, Close) through the
    // dialog contract; the outside-press listener would close it on a press
    // inside it, since a sheet is not the anchored panel.
    if (!open || asSheet) return undefined;
    function onDown(e: MouseEvent) {
      byPointer.current = true;
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      // A press inside another popover's panel (one opened from this one)
      // is not a press outside this one.
      if ((t as Element).closest?.(`[${POPOVER_LAYER}]`)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      byPointer.current = false;
      // Only the innermost layer closes: a menu or a dialog opened over this one owns the key.
      if (e.key === 'Escape' && isTop()) { e.stopPropagation(); close(); }
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close, asSheet, setOpen, isTop]);


  return { open, setOpen, close, rootRef, triggerRef, panelRef };
}

/** The panel grows from the middle of its trigger (`--strata-origin`, read by `motion.css`). */
function growFrom(t: DOMRect, left: number, top: number, p: { width: number; height: number }): CSSProperties {
  return { ['--strata-origin' as string]: originAt(t, { left, top, width: p.width, height: p.height }) } as CSSProperties;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A button that opens a small surface anchored to itself.
 *
 * The panel is portalled to `<body>` and placed with `position: fixed`, so
 * no scroller, mask or `overflow:clip` between the trigger and the page can
 * cut it. It follows the trigger on scroll and resize, hides while the
 * trigger is scrolled out of its own scroller, and Tab past either end of the
 * panel closes it back onto the trigger (the portalled panel is not next to
 * the trigger in the document's Tab order).
 */
/**
 * Whether the popover panel is placed and visible. The panel is
 * `visibility: hidden` until it is measured, and focus() on a hidden element is
 * a no-op, so a menu waits for this before moving focus in. Outside a Popover
 * (a bare MenuList in a test or a sheet) it is true.
 */
const PanelShownContext = createContext(true);

/** The open trigger's id, so a menu with no `label` of its own is named by its trigger ("Actions"). */
const TriggerIdContext = createContext<string | undefined>(undefined);

export function Popover({
  label, icon, chevron = false, variant = 'secondary', size = 'md', tone, disabled,
  align = 'start', side = 'bottom', triggerClassName = '', panelClassName = 'w-56',
  block = false, trigger, children, phone = 'anchored', sheetTitle, returnFocus, open: heldOpen, onOpenChange, menuOwn = false, title, ...rest
}: PopoverOwnProps & {
  /** The trigger's `aria-haspopup`: what kind of surface it opens. Defaults to `dialog`. */
  haspopup?: 'menu' | 'listbox' | 'dialog' | 'true';
  /** Set by `Menu`, which supplies its own `role="menu"` list. Leave it unset. */
  menuOwn?: boolean;
}) {
  const isPhone = usePhone();
  const asSheet = phone === 'sheet' && isPhone;
  const { open, setOpen, close, rootRef, triggerRef, panelRef } = usePopover(undefined, asSheet, { open: heldOpen, onOpenChange });
  const panelId = useId();
  const triggerId = `${panelId}-trigger`;
  const haspopup = rest.haspopup ?? 'dialog';
  const ariaLabel = rest['aria-label'];
  // A panel that is not a menu (or a listbox) is a small non-modal dialog.
  const isDialog = haspopup === 'dialog' && !menuOwn;
  const panelGhostRef = useExitGhost<HTMLDivElement>('pop', panelRef);
  const [placed, setPlaced] = useState<{ side: 'bottom' | 'top' | 'right'; style: CSSProperties; fly?: boolean } | null>(null);

  // Measured before paint, so the panel never shows at the wrong place first;
  // until then it is laid out invisibly at the corner.
  useLayoutEffect(() => {
    if (!open) { setPlaced(null); return undefined; }
    const place = () => {
      const trig = triggerRef.current ?? rootRef.current;
      const panel = panelRef.current;
      const t = trig?.getBoundingClientRect();
      if (!trig || !panel || !t) return;
      // Not laid out (a hidden tab, or a test DOM): nothing to measure
      // against, so the panel is shown unplaced rather than left hidden.
      if (t.width === 0 && t.height === 0) {
        setPlaced((prev) => (prev && prev.style.visibility == null && prev.side === side ? prev : { side, style: { position: 'fixed', left: 0, top: 0 } }));
        return;
      }
      // The trigger scrolled out of its own scroller: the panel goes with it.
      const view = clipBounds(trig);
      const hidden = t.bottom <= view.top || t.top >= view.bottom || t.right <= view.left || t.left >= view.right;
      // The panel's natural size, without a cap from a previous place.
      const prevMax = panel.style.maxHeight;
      panel.style.maxHeight = '';
      // Its laid-out box, not its drawn one: a re-place that lands in the first frame of the entrance
      // (`data-motion="pop"`, `scale(.97)`) would otherwise place the panel by a scaled box and leave it
      // a fraction of a pixel off for good (`layoutBox`).
      const p = layoutBox(panel);
      panel.style.maxHeight = prevMax;
      let next: { side: 'bottom' | 'top' | 'right'; style: CSSProperties; fly?: boolean };
      if (side === 'right') {
        // Anchored to the *rail's* edge when the trigger lives in one, so the
        // panel clears the frame rather than overlapping it.
        // Or to its container's edge when the caller marks one
        // (`data-popover-edge`, a Kanban card), so the panel opens past the
        // card (a flip goes to the trigger's left, not past the card).
        const railEl = trig.closest('[data-band="rail"]');
        const band = (railEl ?? trig.closest('[data-popover-edge]'))?.getBoundingClientRect();
        const first = align === 'start' ? panel.querySelector('[role="menuitem"], [role="option"]')?.getBoundingClientRect() : undefined;
        const firstRow = first && first.height > 0 ? (first.top - p.drawnTop + first.height / 2) / p.scale : undefined;
        // The nearest other marked container to
        // the right that shares the panel's rows is an obstacle.
        let obstacle: number | undefined;
        if (!railEl && band) {
          for (const o of Array.from(document.querySelectorAll('[data-popover-edge]'))) {
            const r = o.getBoundingClientRect();
            if (r.left >= band.right && r.top < t.top + p.height && r.bottom > t.top - p.height) obstacle = Math.min(obstacle ?? Infinity, r.left);
          }
        }
        const { left, top } = placeRight(t, p, align, undefined, band?.right, firstRow, band?.left, obstacle);
        // Only a rail menu flies in from
        // the side; a content menu opened beside its trigger (a Kanban card's
        // ⋯) appears in place like every other menu.
        next = { side: 'right', style: { position: 'fixed', left, top, ...growFrom(t, left, top, p) }, fly: !!railEl };
      } else {
        const f = placeFixed(t, { width: p.width, height: p.height }, side, align);
        const style: CSSProperties = { position: 'fixed', left: f.left, top: f.top, ...growFrom(t, f.left, f.top, p) };
        if (f.maxHeight != null) { style.maxHeight = f.maxHeight; style.overflowY = 'auto'; }
        next = { side: f.side, style };
      }
      // A panel whose rows are still to arrive (an ActionMenu's portalled rows, `data-await-items`) stays
      // hidden, so it is never seen at its empty width; the ResizeObserver places and shows it once they land.
      const awaiting = !!panel.querySelector('[data-await-items]') && !panel.querySelector('[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"]');
      if (hidden || awaiting) next.style.visibility = 'hidden';
      setPlaced((prev) => (prev && prev.side === next.side && prev.fly === next.fly && JSON.stringify(prev.style) === JSON.stringify(next.style) ? prev : next));
    };
    place();
    window.addEventListener('resize', place);
    // Capture: a scroll in any scroller between the trigger and the page.
    window.addEventListener('scroll', place, true);
    // The content may arrive after the panel opens (a lazy menu), and an
    // upward or bottom-aligned panel's top depends on its height.
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
    if (ro && panelRef.current) ro.observe(panelRef.current);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); ro?.disconnect(); };
  }, [open, side, align, rootRef, triggerRef, panelRef]);

  // A custom trigger that did not apply `id` still names the dialog panel.
  useLayoutEffect(() => {
    const t = triggerRef.current;
    if (t && !t.id) t.id = triggerId;
  });

  // A dialog panel takes focus once it is placed and visible (focus() on a
  // hidden element is a no-op): an element marked `data-autofocus`, else its
  // first control, else the panel itself. Not when something inside already
  // has it (a field's own autoFocus).
  const shown = !!placed && placed.style.visibility !== 'hidden';
  const focusedIn = useRef(false);
  useEffect(() => {
    if (!open) { focusedIn.current = false; return; }
    const el = panelRef.current;
    if (!isDialog || asSheet || !shown || !el || focusedIn.current) return;
    focusedIn.current = true;
    if (el.contains(document.activeElement)) return;
    (initialFocusTarget(el) ?? el).focus({ preventScroll: true });
  }, [open, shown, isDialog, asSheet, panelRef]);

  // The panel is portalled to <body>, so in the document's Tab order it comes
  // last. While it is open, Tab on the trigger goes into it instead.
  useEffect(() => {
    if (!open || !isDialog || asSheet) return undefined;
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Tab' || e.shiftKey || document.activeElement !== triggerRef.current) return;
      const el = panelRef.current;
      if (!el) return;
      e.preventDefault();
      (el.querySelector<HTMLElement>(FOCUSABLE) ?? el).focus();
    }
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, isDialog, asSheet, panelRef, triggerRef]);

  const onPanelKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !panelRef.current) return;
    // A modal dialog opened from this panel traps its own Tab: its stops are not the popover's, and
    // Tab past them must not close the popover (which would unmount the dialog). A portalled one is
    // outside the panel in the DOM, but its keys still arrive here through the React tree.
    const nested = (e.target as HTMLElement).closest?.('[aria-modal="true"]');
    if (nested && nested !== panelRef.current) return;
    // The stops a browser would use: a SegmentedControl's or a Toolbar's one stop, a radio group's checked radio.
    const items = tabStops(panelRef.current);
    const first = items[0];
    const last = items[items.length - 1];
    // In a menu, Tab from any row closes it and focus moves on as the WAI-ARIA menu button has it:
    // close() puts focus on the trigger synchronously and the browser's own Tab (not prevented) then moves it to
    // the element after the trigger (Shift+Tab: the one before). Other popovers close back onto their trigger.
    const onMenuRow = (document.activeElement as HTMLElement | null)?.closest?.('[role^="menuitem"]') != null
      && panelRef.current.contains(document.activeElement);
    if (onMenuRow) { close(); return; }
    const leaving = items.length === 0
      || (e.shiftKey && document.activeElement === first)
      || (!e.shiftKey && document.activeElement === last);
    if (leaving) { e.preventDefault(); close(); }
  };

  // Focus moved out some other way (a screen reader's jump, a script, a click on
  // a control elsewhere): the panel closes and focus stays where it went, as an
  // outside press does. Not for focus going to the trigger, into a popover or a
  // dialog opened from this one, or nowhere (a press on the page, handled above).
  const onPanelBlur = (e: ReactFocusEvent<HTMLDivElement>) => {
    const to = e.relatedTarget as HTMLElement | null;
    if (!to || panelRef.current?.contains(to) || rootRef.current?.contains(to)) return;
    if (to.closest(`[${POPOVER_LAYER}], [aria-modal="true"]`)) return;
    setOpen(false);
  };

  const triggerProps = {
    ref: triggerRef,
    variant,
    size,
    tone,
    disabled,
    icon,
    // An open trigger shows its open state from the kit Button itself
    // (`aria-expanded` fill).
    // An outlined trigger with a chevron reads as a select, so it takes the
    // select's focus edge — `control-focus`: the accent halo on its own border,
    // no outline 2 px outside it. The generic outline would draw a second frame
    // around the grey border, where a `Select` beside it draws one.
    className: `${chevron && variant === 'secondary' ? 'control-focus ' : ''}${triggerClassName}`.trim(),
    id: triggerId,
    'aria-haspopup': haspopup,
    'aria-expanded': open,
    'aria-controls': open ? panelId : undefined,
    onClick: () => setOpen((v) => !v),
  } as unknown as ButtonProps & { ref: typeof triggerRef };

  const opensOn = placed?.side ?? side;

  const closeSheet = useCallback(() => setOpen(false), [setOpen]);
  const sheetReturn = useCallback(() => (returnFocus?.() ?? null) || triggerRef.current, [returnFocus, triggerRef]);

  const panel = open && !asSheet ? (
    <div
      id={panelId}
      ref={panelGhostRef}
      {...{ [POPOVER_LAYER]: '' }}
      {...(isDialog ? {
        role: 'dialog',
        'aria-label': title ?? ariaLabel,
        'aria-labelledby': title ?? ariaLabel ? undefined : triggerId,
        // Focus lands on the panel itself when it holds no control.
        tabIndex: -1,
      } : {})}
      onKeyDown={onPanelKeyDown}
      onBlur={onPanelBlur}
      // The one overlay surface: the raised plane, one shadow, one radius.
      // Invisible for the one frame before it is measured. z-[110]: above a
      // Modal (z-50), since a popover can be opened from inside one.
      style={placed?.style ?? { position: 'fixed', left: 0, top: 0, visibility: 'hidden' }}
      data-side={opensOn}
      // Level 1 of the elevation scale; it grows from its trigger once it is placed and seen
      // (a rail menu slides out of the rail), and leaves as a ghost (`motion.ts`).
      data-elevation="float"
      data-motion={shown ? (placed?.fly ? 'fly' : 'pop') : undefined}
      className={`z-[110] s-corner-surface border border-edge bg-raised focus:outline-none ${panelClassName}`}
    >
      <PanelShownContext.Provider value={!!placed && placed.style.visibility !== 'hidden'}>
        <TriggerIdContext.Provider value={triggerId}>
          {/* A hand-built menu (`haspopup="menu"`, its own role="menu" groups) gets the same keys. */}
          {rest.haspopup === 'menu' && !menuOwn ? <MenuList role="none">{children(close)}</MenuList> : children(close)}
        </TriggerIdContext.Provider>
      </PanelShownContext.Provider>
    </div>
  ) : null;

  return (
    <div ref={rootRef} className={block ? 'relative flex w-full flex-col' : 'relative inline-block'}>
      {trigger ? trigger({
        ref: triggerRef,
        id: triggerId,
        'aria-haspopup': haspopup,
        'aria-expanded': open,
        'aria-controls': open ? panelId : undefined,
        onClick: () => setOpen((v) => !v),
        open,
      }) : (
        <Button {...triggerProps} aria-label={ariaLabel as string}>
          {label}
          {chevron && (
            <ChevronDown
              // A small caret in the label's own colour ("More ▾"):
              // `text-ink-faint` read as a grey glyph on the primary's fill.
              className={`-ml-0.5 w-3 h-3 shrink-0 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`}
              aria-hidden
            />
          )}
        </Button>
      )}
      {panel && typeof document !== 'undefined' ? createPortal(panel, document.body) : null}
      {asSheet && (
        <Sheet open={open} title={sheetTitle ?? title ?? ariaLabel ?? label} onClose={closeSheet} returnFocus={sheetReturn}>
          <div id={panelId}><TriggerIdContext.Provider value={triggerId}>{open ? children(closeSheet) : null}</TriggerIdContext.Provider></div>
        </Sheet>
      )}
    </div>
  );
}

/** A menu's minimum width for each `w-*` a caller may pass, written out whole so Tailwind's content scan generates it. */
const MENU_MIN_WIDTH: Readonly<Record<string, string>> = {
  32: 'min-w-32', 40: 'min-w-40', 44: 'min-w-44', 48: 'min-w-48', 52: 'min-w-52',
  56: 'min-w-56', 60: 'min-w-60', 64: 'min-w-64', 72: 'min-w-72', 80: 'min-w-80',
};

/**
 * A menu's width is its content's, up to a maximum, and a caller's fixed
 * `w-*` is the *minimum*, so a long item is not truncated with room to spare.
 */
export function menuPanelClass(panelClassName: string): string {
  const widened = panelClassName.replace(/(^|\s)w-(\d+)(?=\s|$)/g, (_, space: string, n: string) => space + (MENU_MIN_WIDTH[n] ?? `min-w-${n}`));
  return `w-max max-w-[min(22rem,calc(100vw-1rem))] ${widened}`;
}

/**
 * A `Popover` whose content is a menu of actions.
 *
 * The only differences from `Popover` are `aria-haspopup="menu"`, the `menu` /
 * `menuitem` roles supplied by `MenuItem`, and a chevron by default — a menu
 * button says that it is one.
 *
 * @deprecated Since 0.2.0: use `Menu`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function MenuButton(props: PopoverOwnProps) {
  const { children, chevron = true, panelClassName = 'w-56', ...rest } = props;
  return (
    <Popover {...rest} chevron={chevron} panelClassName={menuPanelClass(panelClassName)} haspopup="menu" menuOwn>
      {(close) => <MenuList>{children(close)}</MenuList>}
    </Popover>
  );
}

const MENU_ITEMS = ['menuitem', 'menuitemradio', 'menuitemcheckbox']
  .map((role) => `[role="${role}"]:not([disabled]):not([aria-disabled="true"])`).join(',');
/** The arrow order also holds items that cannot be chosen (`aria-disabled`), so their reason is
 *  read (WAI-ARIA menu pattern: disabled items stay focusable; activation stays blocked). `[disabled]` stays out. */
const MENU_NAV = ['menuitem', 'menuitemradio', 'menuitemcheckbox']
  .map((role) => `[role="${role}"]:not([disabled])`).join(',');

/**
 * The menu's keyboard contract (WAI-ARIA menu button). On open,
 * focus moves to the first enabled item — rows that arrive a moment later (an
 * `ActionMenu`'s portalled rows) are waited for; ArrowDown/ArrowUp move and
 * wrap, Home/End jump to the ends, passing through rows that cannot be chosen
 * (`aria-disabled`, read with their reason). Escape and a pick return focus to the
 * trigger through the popover's own close. A phone sheet keeps the sheet's
 * focus order.
 */
export function MenuList({ children, role = 'menu', label, takeFocus = true }: {
  children: ReactNode; role?: 'menu' | 'none'; /** The menu's name. Without it, a menu in a popover is named by its trigger. */ label?: string;
  /** Focus its first row once shown (the default). Off for a submenu the pointer opened: focus stays where it is until a key asks. */
  takeFocus?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inSheet = useContext(SheetContext);
  // Only once the panel is placed and visible; a focus() before
  // that is a no-op, so success is "the item is the active element", and until
  // then the menu keeps watching (rows that arrive late, or become enabled).
  const shown = useContext(PanelShownContext);
  const triggerId = useContext(TriggerIdContext);
  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu || inSheet || !shown || !takeFocus) return undefined;
    let done = false;
    // A menu whose rows are all unavailable still takes focus, on its first row, so its reason
    // is read and the arrows work. That is provisional: an enabled row arriving later ("Reading…" replaced by
    // the list) takes focus if the person has not moved it.
    let provisional: HTMLElement | null = null;
    const focusFirst = () => {
      if (done) return true;
      const active = document.activeElement;
      // Unless the person already moved focus somewhere inside the menu.
      if (menu.contains(active) && active !== provisional) { done = true; return true; }
      // Or focus left the menu while its provisional row is still there: stop watching, never pull it back.
      if (provisional?.isConnected && active !== provisional) { done = true; return true; }
      const first = menu.querySelector<HTMLElement>(MENU_ITEMS);
      if (!first) {
        const row = menu.querySelector<HTMLElement>(MENU_NAV);
        if (row && (provisional === null || active !== provisional)) {
          row.focus();
          if (document.activeElement === row) provisional = row;
        }
        return false;
      }
      first.focus();
      done = document.activeElement === first;
      return done;
    };
    if (focusFirst()) return undefined;
    const watch = new MutationObserver(() => { if (focusFirst()) watch.disconnect(); });
    watch.observe(menu, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'aria-disabled', 'role', 'style', 'class'] });
    // A frame later as well: a panel shown by a style change has no mutation inside the menu.
    const frame = requestAnimationFrame(() => { if (focusFirst()) watch.disconnect(); });
    return () => { watch.disconnect(); cancelAnimationFrame(frame); };
  }, [inSheet, shown, takeFocus]);
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented) return; // a caller's own menu keys already moved focus
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>(MENU_NAV) ?? []);
    if (!items.length) return;
    e.preventDefault();
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'Home' ? 0
      : e.key === 'End' ? items.length - 1
      : e.key === 'ArrowDown' ? (at + 1) % items.length
      : (at <= 0 ? items.length : at) - 1;
    items[next].focus();
  };
  // `data-menu-list` lets a group nested in the panel (a radio group) leave the arrows to it.
  // The panel's 4 px inset keeps each row's rounded fill, a danger fill and the separator inside its edge.
  return role === 'menu'
    ? <div ref={ref} role="menu" aria-label={label} aria-labelledby={label ? undefined : triggerId} className={inSheet ? 'py-1' : 'p-1'} data-menu-list onKeyDown={onKeyDown}>{children}</div>
    : <div ref={ref} role="none" data-menu-list onKeyDown={onKeyDown}>{children}</div>;
}

/**
 * A rule between groups of a menu — before its destructive items, so a
 * Delete is never one slip below Edit.
 */
export function MenuSeparator() {
  return <div role="separator" data-menu-separator className="my-1 border-t border-edge" />;
}

/**
 * One row of a `Menu`. A destructive item passes `tone="danger"`; it is
 * medium weight, so the red reads at the strength of a danger button's label.
 */
export function MenuItem({
  onSelect, icon, tone, disabled, reason, shortcut, children,
}: {
  onSelect: () => void;
  icon?: ReactNode;
  tone?: 'danger';
  disabled?: boolean;
  /** Why a disabled item is off: a muted line under its label, on screen. */
  reason?: string;
  /**
   * A key that also does this, in `Kbd`'s form (`mod+d`, or the editor's
   * `Mod-d`): drawn at the row's end for the viewer's platform (⌘D, Ctrl+D)
   * and announced as `aria-keyshortcuts`, not as part of the item's name.
   */
  shortcut?: string;
  children: ReactNode;
}) {
  const reasonId = useId();
  const labelId = useId();
  // Inside a phone Sheet the row is the touch row: 44 px, body text, the
  // sheet's 16 px gutter.
  const inSheet = useContext(SheetContext);
  const platform = usePlatform();
  if (disabled && reason) {
    return (
      // Focusable and read with its reason (aria-disabled), never activated: no click handler,
      // so Enter, Space and a press do nothing; the arrows reach it (MENU_NAV).
      <button
        type="button"
        role="menuitem"
        aria-disabled="true"
        // The name is the label alone and the reason is the description, read once each.
        aria-labelledby={labelId}
        aria-describedby={reasonId}
        className={`flex w-full cursor-not-allowed flex-col items-start gap-0.5 text-left focus:outline-none focus-visible:bg-sunken ${inSheet ? 'min-h-11 px-4 py-2 text-sm' : 's-corner-control px-2 py-1.5 text-small'}`}
      >
        <span className="flex min-w-0 items-center gap-2 text-ink-muted opacity-[0.45]">{icon}<span id={labelId} className="min-w-0 truncate">{children}</span></span>
        <span id={reasonId} data-menu-reason className="whitespace-normal text-xs text-ink-muted">{reason}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      aria-keyshortcuts={shortcut ? ariaKeyshortcuts(shortcut, platform) : undefined}
      onClick={onSelect}
      // The fill is the focus mark (no ring outside the panel); forced colours draw an inset outline (strata.css).
      className={`w-full flex items-center gap-2 text-left transition-colors focus:outline-none ${inSheet ? 'h-11 px-4 text-sm' : 's-corner-control px-2 h-8 text-small'}
        disabled:text-ink-faint disabled:cursor-not-allowed ${
        tone === 'danger'
          ? 'font-medium text-danger hover:bg-danger-bg focus-visible:bg-danger-bg'
          : 'text-ink hover:bg-sunken focus-visible:bg-sunken'
      }`}
    >
      {icon}
      {/* Truncates only at the panel's maximum width; the panel sizes to
          its labels below that (menuPanelClass). */}
      <span className="min-w-0 truncate">{children}</span>
      {shortcut && <Kbd keys={shortcut} platform={platform} decorative />}
    </button>
  );
}
