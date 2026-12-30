/**
 * The one form footer and a heading's actions, in a module apart from
 * `Layout.tsx` so that neither ships with the first paint: the kit
 * barrel is imported by the entry, and `package.json` marks this file free of
 * side effects, so it lands only in the chunks that render a form.
 */
import { MoreHorizontal } from 'lucide-react';
import { Button, FormNoteContext, FormNoteIdContext, FormReasonSlotContext } from './Button';
import { createContext, Fragment, useContext, useId, useRef, useState, type ReactNode } from 'react';
import { MenuButton, MenuItem, MenuSeparator } from './Popover';
import { FOLD_HYSTERESIS, slotWidth, useFold } from './collapse';

/**
 * The room a heading gives its action slot (set by `PageHeading`): `beside`
 * the title, or the `full` row the actions drop to when not even the primary
 * and the ⋯ fit beside it. `watch` is the element whose resizing re-plans.
 */
export const PageActionsSlotContext = createContext<{ beside: () => number; full: () => number; watch: () => Element | null } | null>(null);

/**
 * The one form footer. Secondary actions first, the primary last and on the
 * right — the common order in web consoles, and the order a keyboard reaches
 * them in. `sticky` pins it to the bottom of a scrolling page.
 */
export function FormActions({
  primary, cancel, secondary, destructive, sticky = false, className = '', note,
}: {
  /** The submit, as a `Button` (variant primary). Rendered last. */
  primary: ReactNode;
  /** Usually `<Button onClick={onCancel}>Cancel</Button>`. Rendered before the primary. */
  cancel?: ReactNode;
  /** Anything else (Test, Save draft). Between Cancel and the primary. */
  secondary?: ReactNode;
  /**
   * A destructive action (Delete …), as an outlined `variant="danger"` button.
   * It sits on the far left, away from the primary, so the two are never
   * reached by the same reflex.
   */
  destructive?: ReactNode;
  /** One line on the left: why the primary is disabled, or what happens next. */
  note?: ReactNode;
  /**
   * Pins the footer to the bottom of a scrolling page, with a top rule and a
   * translucent backdrop. Off by default.
   */
  sticky?: boolean;
  className?: string;
}) {
  const [slot, setSlot] = useState<HTMLParagraphElement | null>(null);
  const noteId = useId();
  return (
    <div
      data-form-actions
      className={`flex flex-wrap items-center gap-2 ${
        sticky ? 'sticky bottom-0 z-10 -mx-1 border-t border-edge bg-canvas/95 px-1 py-3 backdrop-blur' : ''
      } ${className}`}
    >
      {destructive && <div className="flex items-center gap-2">{destructive}</div>}
      {note && <p id={noteId} className="mr-auto min-w-0 text-small text-ink-muted">{note}</p>}
      {/* A disabled button's reason lands here, on the left with the note. */}
      <p ref={setSlot} data-form-reason className="mr-auto min-w-0 text-small text-ink-muted empty:hidden" />
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {/* A disabled primary whose reason is this note does not repeat it. */}
        <FormNoteContext.Provider value={typeof note === 'string' ? note : null}>
        <FormNoteIdContext.Provider value={note ? noteId : undefined}>
          <FormReasonSlotContext.Provider value={slot}>
            {cancel}
            {secondary}
            {primary}
          </FormReasonSlotContext.Provider>
        </FormNoteIdContext.Provider>
        </FormNoteContext.Provider>
      </div>
    </div>
  );
}

export interface PageAction {
  label: string;
  onSelect: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  /**
   * Why it is disabled: beside the button from `md` up, under the item in the ⋯ menu.
   */
  disabledReason?: string;
  tone?: 'danger';
  /** How long it stays a button when room is short. Higher stays longer (default 0). */
  priority?: number;
}

/**
 * A page heading's action slot, responsive by contract.
 *
 * The secondaries fold to the room the slot has (the collapse rule,
 * `collapse.ts`, README "A row folds by its container"): those that do not fit go into one
 * ⋯ menu, lowest `priority` first, later first between equals. The primary
 * stays a button, last. Until the row has been measured (no layout yet, a
 * test DOM) the 0.2 rule holds: buttons from `md` up, the ⋯ below it.
 *
 * @deprecated Since 0.2.0: use `Toolbar`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function PageActions({
  primary, secondary = [], menuLabel = 'More actions', compact = false,
}: {
  /** The main action, usually a primary `Button`. Always a button, rendered last. */
  primary?: ReactNode;
  /**
   * The other actions. Buttons from `md` up; below `md` (or always, with
   * `compact`) they fold into one ⋯ menu. A `danger` action is outlined and
   * gets a separator before it in the menu.
   */
  secondary?: PageAction[];
  /** The accessible name of the ⋯ menu button. Defaults to "More actions". */
  menuLabel?: string;
  /** Keep occasional actions in a menu at every viewport. */
  compact?: boolean;
}) {
  const heading = useContext(PageActionsSlotContext);
  const besideRef = useRef(true);
  // The primary and anything else that is not a secondary: its width is taken off the slot.
  const reserve = (root: HTMLElement) => Array.from(root.children)
    .filter((c) => !(c as HTMLElement).matches('[data-fold-key], [data-fold-more], [data-legacy]'))
    .reduce((w, c) => w + c.getBoundingClientRect().width + 8, 0);
  const fold = useFold<HTMLDivElement>(secondary.map((a) => ({ key: a.label, priority: a.priority })), {
    enabled: !compact && secondary.length > 0,
    gap: 8,
    more: 32,
    reserve,
    // Beside the title while that leaves room for ⋯, else the full row; the
    // switch back waits for FOLD_HYSTERESIS more, as a fold does.
    slot: heading ? (root) => {
      besideRef.current = heading.beside() - reserve(root) >= (besideRef.current ? 32 : 32 + FOLD_HYSTERESIS);
      return besideRef.current ? heading.beside() : heading.full();
    } : slotWidth,
    watch: heading ? () => heading.watch() : undefined,
  });
  const out = new Set(fold.folded);
  const shown = secondary.filter((a) => !out.has(a.label));
  const rest = secondary.filter((a) => out.has(a.label));
  const menu = (items: PageAction[]) => (
    <MenuButton
      variant="secondary"
      size="icon"
      chevron={false}
      aria-label={menuLabel}
      icon={<MoreHorizontal aria-hidden className="h-4 w-4" />}
      align="end"
    >
      {(close) => {
        // A rule before the
        // first destructive item, so Delete is not one slip below Edit.
        const firstDanger = items.findIndex((a) => a.tone === 'danger');
        return items.map((a, i) => (
          <Fragment key={a.label}>
            {i === firstDanger && i > 0 && <MenuSeparator />}
            <MenuItem icon={a.icon} tone={a.tone} disabled={a.disabled} reason={a.disabled ? a.disabledReason : undefined} onSelect={() => { close(); a.onSelect(); }}>
              {a.label}
            </MenuItem>
          </Fragment>
        ));
      }}
    </MenuButton>
  );
  const button = (a: PageAction) => (
    // A heading's secondary is outlined even when destructive: a solid
    // red fill belongs to the confirm in the dialog that follows,
    // not to the page.
    <Button key={a.label} data-fold-key={a.label} onClick={a.onSelect} disabled={a.disabled} disabledReason={a.disabledReason} variant={a.tone === 'danger' ? 'danger' : 'secondary'}>
      {a.icon}{a.label}
    </Button>
  );
  if (fold.measured && !compact) {
    return (
      <div ref={fold.ref} className="flex min-w-0 items-center gap-2" data-page-actions data-folded={rest.length}>
        {shown.map(button)}
        {rest.length > 0 && <span data-fold-more className="inline-flex shrink-0">{menu(rest)}</span>}
        {primary}
      </div>
    );
  }
  return (
    <div ref={fold.ref} className="flex items-center gap-2" data-page-actions>
      {secondary.length > 0 && (
        <>
          <div data-legacy className={compact ? 'hidden' : 'hidden md:flex items-center gap-2'}>
            {secondary.map(button)}
          </div>
          <div data-legacy className={compact ? '' : 'md:hidden'}>
            {menu(secondary)}
          </div>
        </>
      )}
      {primary}
    </div>
  );
}

