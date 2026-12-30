/**
 * A row of actions with an overflow.
 *
 * For a page's actions and the toolbars above tables and editors. The
 * first `visible` actions are buttons (the one `primary` drawn as the primary
 * fill, last in the row, as in `FormActions`); the rest go into one ⋯ menu
 * (`overflow="menu"`) or wrap onto the next line (`overflow="wrap"`). A disabled action keeps its place and says
 * why (`disabledReason`).
 *
 * The row folds to its container (`collapse.ts`, README "A row folds by its container"):
 * when the actions do not fit beside `children`, they go into the ⋯ menu
 * lowest `priority` first (later first between equals); the primary never
 * folds. `visible` still caps how many are buttons when there is room.
 *
 * `role="toolbar"`, the APG toolbar pattern: the row is one Tab stop (roving
 * tabindex). Tab enters at the control used last (else the first), ← → move
 * between its controls and Home and End jump to the ends. A text field or a
 * select in `children` keeps its own Tab stop, since its arrows move the caret
 * or the choice.
 */
import { MoreHorizontal } from 'lucide-react';
import { useEffect, useRef, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Button } from './Button';
import { Menu, type MenuEntry } from './Menu';
import { FOLD_GAP, FOLD_HYSTERESIS, naturalWidth, slotWidth, useFold } from './collapse';

export interface ToolbarAction {
  label: string;
  onSelect: () => void;
  icon?: ReactNode;
  /** The one primary action of the row: always a button, drawn last, at the row's trailing end. It never folds. */
  primary?: boolean;
  /**
   * How long it stays a button when the row is short of room: higher stays
   * longer (default 0). Lowest folds into ⋯ first; between equals, the later one.
   */
  priority?: number;
  /** `danger`: a destructive action, drawn as the outlined danger button. */
  tone?: 'danger';
  disabled?: boolean;
  /** Why it is off, read and shown on hover and focus. */
  disabledReason?: string;
}

export interface ToolbarProps {
  /** Names the toolbar for assistive technology: "Table actions". */
  label: string;
  /**
   * The actions, in order. The first `visible` are buttons (one may be
   * `primary`, which counts toward `visible` and is drawn last); with
   * `overflow="menu"` the rest go into a ⋯ menu.
   */
  actions: ToolbarAction[];
  /**
   * `menu` (default): the rest go into one ⋯ menu, and the row folds to fit
   * its container. `wrap`: every action is a button, wrapping.
   */
  overflow?: 'menu' | 'wrap';
  /** At most how many actions are buttons before the ⋯ menu (the highest `priority` first); fewer when the container is narrow. */
  visible?: number;
  /** `start`, `end` (default) or `between` (the children on the left, the actions on the right). */
  align?: 'start' | 'end' | 'between';
  /** The buttons' size: `sm` (default) or `md`. */
  size?: 'sm' | 'md';
  /** Content before the actions (a search field, a filter); with `align="between"` it takes the left. */
  children?: ReactNode;
  className?: string;
  /** The toolbar's id, for an element that points at it. */
  id?: string;
  /** The region the toolbar acts on: an editor's text. */
  'aria-controls'?: string;
}

/** The controls the arrows move between: buttons (an `aria-disabled` one included, as APG asks) and links. */
const CONTROLS = 'button:not([disabled]),a[href],[data-toolbar-item]';
/** Fields keep their own Tab stop and their own arrows. */
const FIELDS = 'input, select, textarea, [role="combobox"], [contenteditable="true"]';

export function Toolbar({ label, actions, overflow = 'menu', visible = 3, align = 'end', size = 'sm', children, className = '', id, 'aria-controls': controls }: ToolbarProps) {
  // The primary is always a button and always last, at the row's trailing end, after the ⋯ menu: the order of
  // `FormActions` and of a dialog's footer (Primer, Geist, Polaris's page actions, the macOS default button).
  const primary = actions.find((a) => a.primary);
  const others = actions.filter((a) => a !== primary);
  const room = overflow === 'menu' ? Math.max(0, visible - (primary ? 1 : 0)) : others.length;
  // The `visible` cap keeps the highest priorities (row order between equals); the rest are always in ⋯.
  const ranked = others.map((a, i) => ({ a, i })).sort((x, y) => ((y.a.priority ?? 0) - (x.a.priority ?? 0)) || (x.i - y.i));
  const capped = ranked.slice(room).map(({ a }) => a.label);
  const childrenRef = useRef<HTMLDivElement>(null);
  const besideRef = useRef(true);
  const { ref, folded } = useFold<HTMLDivElement>(
    actions.map((a) => ({ key: a.label, priority: a.priority, pinned: a === primary })),
    {
      always: capped,
      enabled: overflow === 'menu',
      more: size === 'sm' ? 28 : 32,
      // The children keep their natural width on the row while the actions still have room for
      // the primary and ⋯ beside them; otherwise the actions take a line of their own.
      reserve: (root) => {
        const kids = childrenRef.current;
        if (!kids) return 0;
        const natural = naturalWidth(kids);
        // The same dead band as a fold: the children leave the actions' line under
        // 160 px of spare room and come back only at 160 + FOLD_HYSTERESIS.
        const spare = slotWidth(root) - natural - FOLD_GAP;
        besideRef.current = spare >= (besideRef.current ? 160 : 160 + FOLD_HYSTERESIS);
        return besideRef.current ? natural + FOLD_GAP : 0;
      },
    },
  );
  const out = new Set(folded);
  const shown = others.filter((a) => !out.has(a.label));
  const rest = others.filter((a) => out.has(a.label));
  // The control that holds the row's one Tab stop: the one used last.
  const stop = useRef<HTMLElement | null>(null);
  const items = () => Array.from(ref.current?.querySelectorAll<HTMLElement>(CONTROLS) ?? [])
    .filter((el) => !el.closest('[role="menu"]') && !el.matches(FIELDS));
  // Roving tabindex, set on the DOM after every render: the buttons come from
  // `actions`, the ⋯ trigger from `Menu` and the rest from `children`.
  useEffect(() => {
    const all = items();
    const keep = stop.current && all.includes(stop.current) ? stop.current : all[0];
    for (const el of all) el.tabIndex = el === keep ? 0 : -1;
  });
  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const all = items();
    const t = e.target as HTMLElement;
    if (!all.includes(t)) return;
    stop.current = t;
    for (const el of all) el.tabIndex = el === t ? 0 : -1;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const t = e.target as HTMLElement;
    if (t.matches(FIELDS)) return;
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (at < 0 || !all.length) return;
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1
      : e.key === 'ArrowRight' ? (at + 1) % all.length : (at - 1 + all.length) % all.length;
    all[next].focus();
  };
  const justify = align === 'start' ? 'justify-start' : align === 'between' ? 'justify-between' : 'justify-end';
  const menu: MenuEntry[] = rest.map((a) => ({
    label: a.label, onSelect: a.onSelect, icon: a.icon, tone: a.tone, disabled: a.disabled, reason: a.disabled ? a.disabledReason : undefined,
  }));
  const button = (a: ToolbarAction) => (
    <Button
      key={a.label}
      data-fold-key={a.label}
      size={size}
      // A danger action that is not the primary is the outlined danger
      // button (T-35), so a row never holds two filled buttons (T-34).
      variant={a.primary ? 'primary' : a.tone === 'danger' ? 'danger' : 'secondary'}
      tone={a.primary ? a.tone : undefined}
      icon={a.icon}
      onClick={a.onSelect}
      disabled={a.disabled}
      disabledReason={a.disabled ? a.disabledReason : undefined}
    >
      {a.label}
    </Button>
  );
  return (
    <div ref={ref} id={id} role="toolbar" aria-label={label} aria-controls={controls} data-toolbar data-folded={overflow === 'menu' ? rest.length : undefined} onKeyDown={onKeyDown} onFocus={onFocus} className={`flex flex-wrap items-center gap-2 ${justify} ${className}`}>
      {children && <div ref={childrenRef} className="flex min-w-0 flex-wrap items-center gap-2">{children}</div>}
      {/* Folding, the actions keep one line: what does not fit is in ⋯, never on a second row. */}
      <div data-toolbar-actions className={`flex items-center gap-2 ${overflow === 'wrap' ? 'flex-wrap' : 'min-w-0'}`}>
        {shown.map((a) => button(a))}
        {menu.length > 0 && (
          <span data-fold-more className="inline-flex"><Menu
            items={menu}
            size={size === 'sm' ? 'icon-sm' : 'icon'}
            variant="ghost"
            align="end"
            aria-label={`More actions: ${label}`}
            icon={<MoreHorizontal aria-hidden className="h-4 w-4" />}
          /></span>
        )}
        {primary && button(primary)}
      </div>
    </div>
  );
}
