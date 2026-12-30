/**
 * The dialog — and the policy that decides when it is the right container.
 *
 * `role="dialog"` + `aria-modal`, labelled by its own title, Escape to close,
 * focus moved in on open and returned to the trigger on close, Tab cycled
 * inside, the page behind frozen, and the focus contract shared with
 * `SidePanel` through `useDialogFocus` so the two cannot drift.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useDialogFocus, useDialogTitleId } from './useDialogFocus';
import { useExitGhost } from './motion';

/**
 * Modal dialog.
 *
 * `role="dialog"` + `aria-modal`, labelled by its own title, Escape to close,
 * focus moved in on open and returned to the trigger on close, Tab cycled
 * inside, and the page behind it frozen. The backdrop closes on click
 * unless `closeOnScrim` says no (a form with unsaved input). The focus contract is
 * `useDialogFocus`, shared with `SidePanel`.
 *
 * **When to use this rather than a panel or a page:** a dialog is one decision
 * that interrupts nothing — a confirm, a single-field rename, a secret shown
 * once, a two-field create. Three to six fields, or a picker that wants the
 * list behind it visible, is a `SidePanel`. Anything with steps, a catalogue
 * or a matrix is a page.
 *
 * @deprecated Since 0.2.0: use `Dialog kind="form"`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function Modal({
  open,
  title,
  onClose,
  children,
  size = 'md',
  describedBy,
  footer,
  closeOnScrim = true,
}: {
  /** Shows the dialog; it renders nothing while `false`. */
  open: boolean;
  /** The dialog's title, which also names it for assistive technology. */
  title: string;
  /** Called on Escape or a click on the backdrop; the caller closes it. */
  onClose: () => void;
  /** The body: the form or the message. */
  children: ReactNode;
  /**
   * The panel's maximum width. `md` (default, `max-w-md`) for a short form;
   * `lg` (`max-w-2xl`) for a catalogue or a described form; `xl`
   * (`max-w-4xl`) for two columns of content side by side; `full`
   * (`max-w-5xl`) for comparing two records side by side. The panel scrolls
   * inside itself when its content is taller than the screen.
   */
  size?: 'md' | 'lg' | 'xl' | 'full';
  /** The id of the text that says what the dialog is about (a confirm's body), read with its name. */
  describedBy?: string;
  /**
   * Pinned under the scrolling body, never scrolled away: `Dialog`'s actions
   * row (and its error). A rule draws above it only while the body scrolls.
   */
  footer?: ReactNode;
  /** A click on the scrim closes the dialog. `false` (a form with unsaved input) ignores it; Escape still closes. */
  closeOnScrim?: boolean | (() => boolean);
}) {
  // Hooks first, unconditionally: this component returns null when closed, and
  // a hook below that early return is React error #310.
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useDialogTitleId('modal-title');
  // The scrim and panel leave together as one picture (`motion.ts`): the scrim fades, the panel sinks back.
  const overlayRef = useExitGhost<HTMLDivElement>('dialog');

  useDialogFocus({ open, panelRef, onClose });

  // The rule over a pinned footer: only while the body is taller than its box, so a short form reads as one sheet.
  const bodyRef = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  const hasFooter = footer != null && footer !== false;
  useEffect(() => {
    const el = bodyRef.current;
    if (!open || !hasFooter || !el) return undefined;
    const measure = () => setScrolls(el.scrollHeight > el.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [open, hasFooter]);

  if (!open) return null;

  return (
    <div
      ref={overlayRef}
      data-motion="scrim"
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim px-4"
      // Rendered where it is called, so a parent's spacing (`space-y-*` in a popover panel) would push the
      // scrim down and leave a strip of the page undimmed.
      style={{ margin: 0 }}
      onClick={() => {
        if (typeof closeOnScrim === 'function' ? closeOnScrim() : closeOnScrim) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        tabIndex={-1}
        // Level 3 of the elevation scale; it rises a few pixels as the scrim fades in.
        data-elevation="raised"
        data-motion="dialog"
        className={`flex max-h-[88vh] w-full flex-col s-corner-surface border border-edge bg-panel focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
          size === 'full' ? 'max-w-5xl'
            : size === 'xl' ? 'max-w-4xl'
              : size === 'lg' ? 'max-w-2xl'
                : 'max-w-md'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* **A panel is as tall as its content, and no taller than the
            window**, at every size: without the cap a long dialog grows past
            the viewport and takes its own submit button with it — a dialog
            you could read and not complete.

            So the dialog is a column: the title holds still, the body scrolls,
            and the `footer` (Dialog's actions) is pinned under the scroller,
            so Save stays on screen however long the form is.
            Short dialogs are unaffected — `max-h` is a cap, not a height. */}
        <h2 id={titleId} className="shrink-0 px-6 pt-6 pb-5 text-lg font-semibold text-ink tracking-tight">
          {title}
        </h2>
        {/* The bottom air is a spacer, not the scroller's padding. A browser
            insets `position: sticky` by its scroller's padding, so a caller's
            `sticky bottom-0` footer would float 24 px up with the form
            scrolling visibly beneath it. */}
        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-6" data-dialog-body>
          {children}
          <div aria-hidden data-dialog-end className={hasFooter ? 'h-5' : 'h-6'} />
        </div>
        {/* The actions hold still under a tall form: a footer inside the
            scroller left Save below the fold until the last field. */}
        {hasFooter && (
          <div
            data-dialog-footer
            data-scrolls={scrolls ? '' : undefined}
            className={`shrink-0 px-6 pb-6 ${scrolls ? 'border-t border-edge pt-4' : ''}`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
