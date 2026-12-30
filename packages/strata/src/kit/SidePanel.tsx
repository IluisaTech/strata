/**
 * Side panel — the middle term between a confirm dialog and a page.
 *
 * A dialog is for a single decision that interrupts nothing (confirm,
 * one-field rename, a secret shown once), a page is for a workflow, and
 * everything in between — a three-to-six-field create, an edit, an add-member
 * picker — belongs here.
 *
 * What it buys over a modal:
 *   - the list it opens from stays on screen and stays scrollable, so a
 *     picker can be checked against the thing it is filtering;
 *   - the panel is as tall as the viewport, so a six-field form does not put
 *     its own submit button below a fold;
 *   - the URL can carry it, so a half-filled panel survives a reload and a
 *     colleague can be sent the thing you are looking at.
 *
 * What it keeps from the modal: the whole focus contract (`useDialogFocus`),
 * `role="dialog"`, `aria-modal` and a labelled title. It is a dialog to
 * assistive technology because it behaves like one — the page behind it is
 * visible but inert.
 *
 * `lockScroll` is false by default and that is the point: the page behind stays
 * scrollable. Pass `lockScroll` when the panel is genuinely modal over a
 * document that would otherwise scroll under a trackpad gesture.
 *
 * The panel is a **viewport drawer**: `fixed`, right-aligned, from the top
 * edge to the bottom, over the app bar and over the launcher rail, with the
 * scrim over all of it. A panel inset below the page heading reads as a column
 * inside the page, not a drawer over it. The page's own primary action is
 * *visibly* unavailable under the scrim, which is the honest rendering of a
 * control that `aria-modal` has made inert.
 *
 * The toast region sits at `z-index: 70`, above this, deliberately: a failure
 * raised by the form inside the drawer has to be readable without closing it.
 */
import { createPortal } from 'react-dom';
import { useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useDialogFocus, useDialogTitleId } from './useDialogFocus';
import { Button } from './Button';
import { useAbout } from './Surfaces';

/**
 * @deprecated Since 0.2.0: use `Drawer`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function SidePanel({
  open,
  title,
  description,
  explain,
  onClose,
  footer,
  width = 'md',
  lockScroll = false,
  pinFooter = false,
  focusTitle = false,
  side = 'right',
  children,
}: {
  open: boolean;
  title: string;
  /**
   * One line under the title. It sits behind the "?" unless it is a fact, a
   * status or a consequence (see `explainsInline`).
   */
  description?: ReactNode;
  explain?: 'toggle' | 'inline';
  onClose: () => void;
  /** Pinned to the bottom of the panel, so a submit is never below a fold. */
  footer?: ReactNode;
  /**
   * The panel's maximum width: `md` (the default), `lg`, or `xl` for a form
   * with a side column, such as controls beside their summary.
   */
  width?: 'md' | 'lg' | 'xl';
  lockScroll?: boolean;
  /**
   * The footer sits on the panel's bottom edge whatever the body holds (the
   * default follows the last field). For a form whose body changes height
   * with a mode switch, so Cancel and Start do not jump up and down.
   */
  pinFooter?: boolean;
  /**
   * Focus lands on the title on open, not the first field: for a form whose
   * first control is a choice already made (a pressed segment would show a
   * focus ring before anyone touched the keyboard).
   */
  focusTitle?: boolean;
  /**
   * The edge the panel slides in from: `right` (the default) or `left`.
   */
  side?: 'left' | 'right';
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useDialogTitleId('side-panel-title');
  const descId = `${titleId}-desc`;
  const about = useAbout(description, explain, 'About this panel', descId);

  useDialogFocus({ open, panelRef, onClose, lockScroll });

  if (!open || typeof document === 'undefined') return null;

  // On `body`: inside a stacking context the drawer's header paints under the app's top bar.
  return createPortal((
    // `z-40`, one plane below `Modal`'s `z-50`, and that ordering is
    // load-bearing: a drawer can raise a confirm (disable this service
    // account, take this role away) and the confirm has to be *above* the
    // drawer that raised it. With equal z-indexes DOM order decides, and a
    // drawer rendered inside a section rather than at the app root would
    // paint its scrim over the dialog: the confirm button seen but not
    // pressable.
    // `margin: 0`: a parent's spacing (`space-y-*`) would otherwise push the layer down from the top.
    <div className={`fixed inset-0 z-40 flex ${side === 'left' ? 'justify-start' : 'justify-end'}`} style={{ margin: 0 }} data-side-panel={width} data-side={side === 'left' ? 'left' : undefined}>
      {/* Scrim. Lighter than the modal's, because the page behind is meant to
          be readable — that is the reason to use this instead of a modal. */}
      <div
        className="absolute inset-0 bg-scrim animate-fadeIn"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={`side-panel relative h-full w-full ${
          width === 'xl' ? 'max-w-5xl' : width === 'lg' ? 'max-w-2xl' : 'max-w-md'
        } flex flex-col bg-panel ${side === 'left' ? 'border-r strata-slide-in-left max-sm:border-r-0' : 'border-l animate-slideInRight max-sm:border-l-0'} border-edge shadow-raised max-sm:shadow-none focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent`}
      >
        {/* The Close button is **last** in the DOM and placed in the
            header's corner, so the Tab cycle reaches the fields first and
            focus on open lands on the first field, never on Close — a typed
            space cannot close the panel. */}
        <header className="shrink-0 flex items-start gap-3 pl-5 pr-12 py-4 border-b border-edge">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1">
              <h2
                id={titleId}
                {...(focusTitle ? { tabIndex: -1, 'data-autofocus': true } : {})}
                className="text-lg font-semibold tracking-tight text-ink truncate focus:outline-none"
              >
                {title}
              </h2>
              {about.button}
            </div>
            {about.paragraph('mt-1 text-small leading-relaxed text-ink-muted')}
          </div>
        </header>

        {/* **The footer follows the last field until the content would
            scroll.** A body that grew to the full viewport height would leave
            a short form mostly blank, with its submit button far enough below
            the last input that people miss it.

            The body takes its content's height and the spacer below takes
            the rest; when the content is taller than the panel the spacer
            collapses first and the body scrolls (`min-h-0` is what lets it).
            The panel surface stays full height, because a drawer that ends
            half way down the window reads as a rendering fault. */}
        <div className={`min-h-0 overflow-y-auto px-5 py-4 ${pinFooter ? 'flex-1' : ''}`} data-dialog-body>{children}</div>

        {footer && (
          <footer className="shrink-0 px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-edge bg-panel/80 flex items-center justify-end gap-2">
            {footer}
          </footer>
        )}

        {!pinFooter && <div className="flex-1" aria-hidden />}

        <span className="absolute right-3.5 top-3.5" data-dialog-close>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close panel">
            <X className="w-4 h-4" />
          </Button>
        </span>
      </div>
    </div>
  ), document.body);
}

export default SidePanel;
