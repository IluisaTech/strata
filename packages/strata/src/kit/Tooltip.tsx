/**
 * `Tooltip`: a short text beside a control, shown on pointer hover **and on
 * keyboard focus**, dismissed with Escape. A `title=` attribute does none of the three
 * for a keyboard user, and on a touch screen it never appears at all.
 *
 * - The child stays the control; this wraps it and listens.
 * - `describe` (default) wires `aria-describedby` to the bubble. Pass
 *   `describe={false}` when the bubble repeats the child's own accessible name
 *   — a truncated crumb's link text is already the full name, and reading it
 *   twice is noise.
 * - `whenTruncated` shows the bubble only while the child's text is clipped,
 *   so a crumb that fits does not grow a tooltip that says the same thing.
 * - `shortcut` draws the control's key after the text as a `Kbd` (⌘B on a
 *   Mac, Ctrl+B elsewhere) and gives the child `aria-keyshortcuts`. The key is
 *   drawn only: it is never part of the child's name or of the tip's text as a
 *   description, so a screen reader hears it once, as the shortcut.
 */
import { cloneElement, isValidElement, useId, useRef, useState, type ReactElement } from 'react';
import { Kbd, ariaKeyshortcuts, usePlatform } from './Kbd';

type TipChild = ReactElement<{ 'aria-describedby'?: string; 'aria-keyshortcuts'?: string }>;

export function Tooltip({
  content, children, describe = true, whenTruncated = false, side = 'bottom', align = 'start', shortcut,
}: {
  /** The tip's text. Keep it short; it shows on hover and on keyboard focus and closes on Escape. */
  content: string;
  /** The one element the tip belongs to. It stays the control; the tooltip wraps it and listens. */
  children: TipChild;
  /**
   * Adds the tip to the child's `aria-describedby` while it shows, merged with
   * any id the child already has. Pass `false` when the tip repeats the child's
   * own accessible name. Defaults to `true`.
   */
  describe?: boolean;
  /** Shows the tip only while the child's text is clipped, so a label that fits gets no tip. Defaults to `false`. */
  whenTruncated?: boolean;
  /** Opens the tip below (`bottom`, the default) or above (`top`) the control. */
  side?: 'bottom' | 'top';
  /**
   * `end` lines the tip up with the control's right edge, for a control at the
   * right of its container such as a right-aligned table header. Defaults to `start`.
   */
  align?: 'start' | 'end';
  /**
   * The control's keyboard shortcut, in `Kbd`'s form (`mod+b`, or the
   * editor's `Mod-b`). Drawn after the text, for the viewer's platform; the
   * child gets `aria-keyshortcuts` unless it sets its own.
   */
  shortcut?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);

  function show() {
    if (whenTruncated) {
      const el = wrap.current?.firstElementChild as HTMLElement | null;
      if (!el || el.scrollWidth <= el.clientWidth) return;
    }
    setOpen(true);
  }

  const platform = usePlatform();
  const own = isValidElement(children) ? (children as TipChild).props : undefined;
  const child = isValidElement(children) && (describe || shortcut)
    ? cloneElement(children as TipChild, {
      // Merge, never replace — a child
      // already described by an on-screen reason (`Button reasonShown`) keeps
      // that link, and gains the tip's id only while the tip shows.
      ...(describe ? { 'aria-describedby': [own?.['aria-describedby'], open ? id : undefined].filter(Boolean).join(' ') || undefined } : {}),
      ...(shortcut ? { 'aria-keyshortcuts': own?.['aria-keyshortcuts'] ?? ariaKeyshortcuts(shortcut, platform) } : {}),
    })
    : children;

  return (
    <span
      ref={wrap}
      className="relative inline-flex min-w-0"
      onMouseEnter={show}
      onMouseLeave={() => setOpen(false)}
      onFocus={show}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); } }}
    >
      {child}
      {open && (
        <span
          id={id}
          role="tooltip"
          // Level 1 of the elevation scale; a short fade with a two-pixel lift, and gone at once on leave.
          data-elevation="float"
          data-motion="hint"
          className={`pointer-events-none absolute ${align === 'end' ? 'right-0' : 'left-0'} z-50 w-max max-w-xs rounded-md border border-edge bg-raised px-2 py-1 text-xs text-ink ${side === 'top' ? 'bottom-full mb-1' : 'top-full mt-1'}`}
        >
          {shortcut ? <span className="inline-flex items-center gap-2">{content}<Kbd keys={shortcut} platform={platform} decorative /></span> : content}
        </span>
      )}
    </span>
  );
}
