/**
 * A list of actions on a trigger.
 *
 * One menu for `MenuButton`, `ActionMenu`, the page's ⋯ menu and the local
 * right-click menus. The keyboard contract is the WAI-ARIA menu
 * button's: focus moves to the first item on open, ↑ ↓ Home End move, Escape
 * and a pick close it and return focus to the trigger.
 *
 *  - `trigger="button"` (default): a button opens it. Items come as data
 *    (`items`) or as `MenuItem` / `MenuSeparator` children; a pick closes it.
 *  - `trigger="context"`: a right-click (or Shift+F10, or the context-menu
 *    key) on the children opens it where the pointer is. Items come as data.
 *  - `ContextMenu`: the same panel, opened in code at a point (`at`), for a
 *    surface that reads its own right-clicks (an editor, a canvas, a webview).
 *
 * A row with `items` opens a submenu (one level): → , Enter or Space open it
 * with focus on its first row, ← and Escape close it back onto the row. The
 * pointer resting on the row opens it too, and leaving for another row closes
 * it (macOS, Google Docs); focus stays put until a key moves it in. A row
 * with `checked` is a `menuitemcheckbox` (a setting that is on or off); with
 * `keepOpen` a pick on it leaves the menu open, for picking several.
 *
 * An item that cannot be chosen keeps its place and says why (`reason`).
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronRight } from 'lucide-react';
import { MenuButton, MenuItem, MenuList, MenuSeparator, menuPanelClass, type PopoverAlign } from './Popover';
import type { ButtonSize, ButtonVariant } from './Button';
import { usePopupLayer } from './useDialogFocus';
import { Kbd, ariaKeyshortcuts, usePlatform } from './Kbd';
import { layoutBox, originAt, useExitGhost } from './motion';

export interface MenuAction {
  label: string;
  onSelect: () => void;
  icon?: ReactNode;
  /** A destructive action: red, after a separator. */
  tone?: 'danger';
  disabled?: boolean;
  /** Why a disabled item is off (drawn under its label, and read). */
  reason?: string;
  /** A key that also does this, in `Kbd`'s form (`mod+d`, or the editor's `Mod-d`), drawn for the viewer's platform. */
  shortcut?: string;
  /** A submenu (one level): the row opens these instead of running `onSelect`. */
  items?: MenuEntry[];
  /** On or off (a `menuitemcheckbox`, with a check when on): a header row, the current style. */
  checked?: boolean;
  /**
   * With `checked`: drawn as a checkbox (an empty box when off, a ticked one when on), for a setting that is
   * switched rather than one of a set of choices.
   */
  box?: boolean;
  /** One quiet line under the label: what the setting means ("Audio stays on this device"). */
  detail?: string;
  /**
   * With `checked`: a pick toggles the row and the menu stays open, with focus on the row, so several
   * can be switched in one visit (a board's filters, a task's labels). Escape or a press outside closes it.
   */
  keepOpen?: boolean;
}

/** A row of a menu as data: an action, or `'separator'`. */
export type MenuEntry = MenuAction | 'separator';

export interface MenuProps {
  /**
   * `button` (default): a button opens the menu. `context`: a right-click,
   * Shift+F10 or the context-menu key on `children` opens it at the pointer;
   * items must then come as `items`.
   */
  trigger?: 'button' | 'context';
  /** The actions, as data. */
  items?: MenuEntry[];
  /**
   * `trigger="button"`: the items, as `MenuItem` and `MenuSeparator`
   * elements. `trigger="context"`: the region a right-click opens it on.
   */
  children?: ReactNode;
  /** `trigger="button"`: the trigger's label. Omit with `size="icon"` and an `aria-label`. */
  label?: ReactNode;
  /** `trigger="button"`: the trigger's glyph. Decorative; the trigger still needs `label` or `aria-label`. */
  icon?: ReactNode;
  /** `trigger="button"`: the trigger's `Button` variant. Defaults to `secondary`. */
  variant?: ButtonVariant;
  /**
   * `trigger="button"`: the trigger's `Button` size. Defaults to `md`. The
   * icon sizes drop the chevron and need an `aria-label`.
   */
  size?: ButtonSize;
  /** `trigger="button"`: disables the trigger, so the menu cannot open. */
  disabled?: boolean;
  /** Which edge of the trigger the panel lines up with: `start` (default) or `end`. */
  align?: PopoverAlign;
  /** Which way the panel opens from the trigger. Defaults to `bottom`. */
  side?: 'bottom' | 'top' | 'right';
  /** The trigger's name (an icon trigger), or the context menu's. */
  'aria-label'?: string;
  /** The panel's minimum width. */
  panelClassName?: string;
}

function rows(items: MenuEntry[], close: () => void): ReactNode {
  return items.map((it, i) => {
    if (it === 'separator') return <MenuSeparator key={`sep-${i}`} />;
    const key = `${it.label}-${i}`;
    if (it.items && !(it.disabled && it.reason)) return <SubmenuRow key={key} item={it} close={close} />;
    if (it.checked !== undefined && !(it.disabled && it.reason)) return <CheckRow key={key} item={it} close={close} />;
    return (
      <MenuItem
        key={key}
        icon={it.icon}
        tone={it.tone}
        disabled={it.disabled}
        reason={it.reason}
        shortcut={it.shortcut}
        onSelect={() => { close(); it.onSelect(); }}
      >
        {it.label}
      </MenuItem>
    );
  });
}

// A row drawn as `MenuItem` draws its plain rows (Popover.tsx), for the two row kinds it does not have.
const ROW = 'w-full flex items-center gap-2 text-left transition-colors focus:outline-none s-corner-control px-2 h-8 text-small disabled:text-ink-faint disabled:cursor-not-allowed text-ink hover:bg-sunken focus-visible:bg-sunken';

function CheckRow({ item, close }: { item: MenuAction; close: () => void }) {
  const platform = usePlatform();
  const detailId = useId();
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={!!item.checked}
      aria-labelledby={item.detail ? `${detailId}-l` : undefined}
      aria-describedby={item.detail ? `${detailId}-d` : undefined}
      disabled={item.disabled}
      aria-keyshortcuts={item.shortcut ? ariaKeyshortcuts(item.shortcut, platform) : undefined}
      onClick={() => { if (!item.keepOpen) close(); item.onSelect(); }}
      data-keep-open={item.keepOpen ? '' : undefined}
      className={item.detail ? `${ROW.replace(' h-8 ', ' min-h-8 py-1.5 ')} items-start` : ROW}
    >
      {item.box
        ? (
          <span
            className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border ${item.checked ? 'border-ink bg-ink text-canvas' : 'border-edge-control bg-canvas'}`}
            aria-hidden
          >
            {item.checked && <Check className="size-3" strokeWidth={3} />}
          </span>
        )
        : <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden>{item.checked && <Check className="size-4" />}</span>}
      {item.detail
        ? (
          <span className="flex min-w-0 flex-col">
            <span id={`${detailId}-l`} className="truncate">{item.label}</span>
            <span id={`${detailId}-d`} className="truncate text-ink-muted">{item.detail}</span>
          </span>
        )
        : <span className="min-w-0 truncate">{item.label}</span>}
      {item.shortcut && <Kbd keys={item.shortcut} platform={platform} decorative />}
    </button>
  );
}

/**
 * A row that opens a submenu beside it (APG menu: → , Enter or Space open it on its first row; ← and Escape
 * close it back onto the row). The submenu sits inside the menu's panel in the page, so a press in it is a
 * press in the menu, and a pick in it closes the whole menu.
 */
/** The pointer rests this long on a submenu row before it opens, and may be away this long (crossing to it) before it closes. */
const SUBMENU_OPEN_MS = 120;
const SUBMENU_CLOSE_MS = 300;

function SubmenuRow({ item, close }: { item: MenuAction; close: () => void }) {
  const [open, setOpen] = useState(false);
  // Opened by the pointer resting on the row: the submenu shows without taking focus (a key moves focus in).
  const [byPointer, setByPointer] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const clearTimer = () => { if (timer.current !== undefined) { window.clearTimeout(timer.current); timer.current = undefined; } };
  useEffect(() => clearTimer, []);
  const [place, setPlace] = useState<{ left: number; top: number; origin: string } | null>(null);
  const row = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelGhost = useExitGhost<HTMLDivElement>('pop', panel);
  const id = useId();
  useLayoutEffect(() => {
    if (!open || !row.current || !panel.current) return;
    const r = row.current.getBoundingClientRect();
    const p = layoutBox(panel.current);
    // Beside the row, on the side with room; never off the viewport.
    const right = r.right + 2;
    const left = right + p.width <= window.innerWidth - 8 ? right : Math.max(8, r.left - p.width - 2);
    const top = Math.max(8, Math.min(r.top - 4, window.innerHeight - p.height - 8));
    // It grows out of its row's edge, on the side it opened.
    setPlace({ left, top, origin: originAt(r, { left, top, width: p.width, height: p.height }) });
  }, [open]);
  const shut = () => { clearTimer(); setOpen(false); setByPointer(false); setPlace(null); row.current?.focus(); };
  // A key (→ Enter Space) opens it with focus on its first row; on a submenu the pointer already opened, it moves focus in.
  const openByKey = () => { clearTimer(); setByPointer(false); setOpen(true); };
  const onRowKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (item.disabled) return;
    if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openByKey(); }
  };
  // Mouse only: a touch has no hover, and its tap is the click below.
  const onEnter = (e: ReactPointerEvent<HTMLElement>) => {
    if (item.disabled || e.pointerType !== 'mouse') return;
    clearTimer();
    if (!open) timer.current = window.setTimeout(() => { timer.current = undefined; setByPointer(true); setOpen(true); }, SUBMENU_OPEN_MS);
  };
  const onLeave = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    clearTimer();
    // Leaving for another row closes it; crossing the gap into the submenu (or back) keeps it.
    if (open) timer.current = window.setTimeout(() => { timer.current = undefined; setOpen(false); setByPointer(false); setPlace(null); }, SUBMENU_CLOSE_MS);
  };
  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    // The submenu's own keys: its rows' arrows are its list's; ← and Escape close it alone, not the whole menu.
    if (e.key === 'ArrowLeft' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); return; }
    // Up and down stay in the submenu (its list moved focus already): the menu around it does not move too.
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) e.preventDefault();
  };
  return (
    <div
      role="none"
      // Focus moving to another row of the menu closes the submenu.
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null) && e.relatedTarget) { clearTimer(); setOpen(false); setByPointer(false); setPlace(null); } }}
      // The submenu panel is this element's child in the page, so the pointer in it is still "here".
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
    >
      <button
        ref={row}
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={item.disabled}
        // A click on a submenu the pointer opened keeps it open (the hover got there first); otherwise it toggles.
        onClick={() => { if (open && byPointer) { clearTimer(); return; } if (open) shut(); else { clearTimer(); setByPointer(false); setOpen(true); } }}
        onKeyDown={onRowKey}
        className={ROW}
      >
        {item.icon}
        <span className="min-w-0 truncate">{item.label}</span>
        <ChevronRight aria-hidden className="ml-auto size-4 shrink-0 pl-0 text-ink-faint" />
      </button>
      {open && (
        <div
          ref={panelGhost}
          id={id}
          data-submenu=""
          data-elevation="float"
          data-motion={place ? 'pop' : undefined}
          style={{ position: 'fixed', left: place?.left ?? 0, top: place?.top ?? 0, visibility: place ? 'visible' : 'hidden', ...(place ? { ['--strata-origin' as string]: place.origin } : {}) }}
          className={`z-[111] s-corner-surface border border-edge bg-raised ${menuPanelClass('w-48')}`}
          onKeyDown={onMenuKey}
        >
          <MenuList label={item.label} takeFocus={!byPointer}>{rows(item.items ?? [], close)}</MenuList>
        </div>
      )}
    </div>
  );
}

const PICKABLE = '[role="menuitem"]:not([disabled]):not([aria-disabled="true"])';

export interface ContextMenuProps {
  /** Where the menu opens, in viewport pixels (a pointer's `clientX`/`clientY`), or `null` when it is closed. */
  at: { x: number; y: number } | null;
  /** The actions, as data. */
  items: MenuEntry[];
  /**
   * Closes it: a pick (before the item runs), Escape, a press outside, a scroll or a resize. The caller sets
   * `at` to `null` and puts focus back where the menu was opened from.
   */
  onClose: () => void;
  /** The menu's name ("Text options"). */
  'aria-label'?: string;
  /**
   * A line drawn over the rows ("3 here"), for a menu whose rows need a word of context on screen. It is not
   * a row and takes no focus; the menu is still named by `aria-label` (or by the heading, without one).
   */
  heading?: string;
  /** The panel's minimum width. Defaults to `w-56`. */
  panelClassName?: string;
}

/**
 * The context menu's panel, opened in code at a point: for a surface that reads its own right-clicks (an
 * editor that decides what is under the pointer, a canvas, a webview's `context-menu` event). Focus moves to
 * its first row; ↑ ↓ Home End move; a pick, Escape, a press outside, a scroll or a resize call `onClose`.
 */
export function ContextMenu({ at, items, onClose, 'aria-label': label, heading, panelClassName = 'w-56' }: ContextMenuProps) {
  const panel = useRef<HTMLDivElement>(null);
  const panelGhost = useExitGhost<HTMLDivElement>('pop', panel);
  const [place, setPlace] = useState<{ left: number; top: number; origin: string } | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const close = () => { setPlace(null); closeRef.current(); };

  useLayoutEffect(() => {
    if (!at || !panel.current) { setPlace(null); return; }
    const r = layoutBox(panel.current);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.max(8, Math.min(at.x, vw - r.width - 8));
    const top = Math.max(8, Math.min(at.y, vh - r.height - 8));
    // It grows from the point it was opened at.
    setPlace({ left, top, origin: originAt({ left: at.x, top: at.y, width: 0, height: 0 }, { left, top, width: r.width, height: r.height }) });
  }, [at?.x, at?.y, !!at]);

  // A layer over a modal it sits in: Escape in the menu closes the menu, not the modal.
  const isTop = usePopupLayer(!!at, (t) => !!panel.current?.contains(t));

  useEffect(() => {
    if (!at) return undefined;
    const down = (e: PointerEvent) => { if (!panel.current?.contains(e.target as Node)) close(); };
    // Only the innermost layer closes on Escape: a dialog or a popup opened over the menu owns the key.
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape' && isTop()) { e.preventDefault(); close(); } };
    // A scroll inside the menu (a long list, or a row scrolled into view) is not a scroll away from it.
    const away = (e: Event) => { if (!(e.target instanceof Node && panel.current?.contains(e.target))) close(); };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('keydown', key);
    window.addEventListener('resize', away);
    window.addEventListener('scroll', away, true);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('keydown', key);
      window.removeEventListener('resize', away);
      window.removeEventListener('scroll', away, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!at]);

  if (!at || typeof document === 'undefined') return null;
  return createPortal(
    <div
      ref={panelGhost}
      data-context-menu
      // A popover layer like every other menu panel, so a dialog it opens from treats it as its own.
      data-popover-layer=""
      data-elevation="float"
      data-motion={place ? 'pop' : undefined}
      style={{ position: 'fixed', left: place?.left ?? at.x, top: place?.top ?? at.y, visibility: place ? 'visible' : 'hidden', ...(place ? { ['--strata-origin' as string]: place.origin } : {}) }}
      className={`z-[110] s-corner-surface border border-edge bg-raised ${menuPanelClass(panelClassName)}`}
    >
      {heading && <p className="px-3 pt-2 pb-1 text-xs text-ink-muted" aria-hidden data-context-menu-heading>{heading}</p>}
      <MenuList label={label ?? heading}>{rows(items, close)}</MenuList>
    </div>,
    document.body,
  );
}

function ContextRegion({ items, children, label, panelClassName }: { items: MenuEntry[]; children?: ReactNode; label?: string; panelClassName: string }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const target = useRef<HTMLDivElement>(null);
  const close = () => { setAt(null); target.current?.focus({ preventScroll: true }); };

  // A close can land while the menu is still moving focus to its first row (a scroll right after opening);
  // once the panel is gone, focus left on the page body goes back to the target.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (at) { wasOpen.current = true; return; }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    if (!document.activeElement || document.activeElement === document.body) target.current?.focus({ preventScroll: true });
  }, [at]);

  const onContextMenu = (e: MouseEvent<HTMLDivElement>) => { e.preventDefault(); setAt({ x: e.clientX, y: e.clientY }); };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      e.preventDefault();
      const r = e.currentTarget.getBoundingClientRect();
      setAt({ x: r.left + 8, y: r.top + 8 });
    }
  };
  return (
    <>
      {/* The target keeps its own meaning: a named group around the caller's content, with the keys that open
          its menu announced (WAI-ARIA has no "opens a context menu" state for a region, so no aria-expanded here). */}
      <div ref={target} tabIndex={0} data-context-menu-target role={label ? 'group' : undefined} aria-label={label}
        aria-keyshortcuts="Shift+F10 ContextMenu" onContextMenu={onContextMenu} onKeyDown={onKeyDown}>
        {children}
      </div>
      <ContextMenu at={at} items={items} onClose={close} aria-label={label} panelClassName={panelClassName} />
    </>
  );
}

export function Menu({
  trigger = 'button', items, children, label, icon, variant = 'secondary', size = 'md', disabled, align = 'start', side = 'bottom',
  'aria-label': ariaLabel, panelClassName = 'w-56',
}: MenuProps) {
  if (trigger === 'context') {
    return <ContextRegion items={items ?? []} label={ariaLabel} panelClassName={panelClassName}>{children}</ContextRegion>;
  }
  return (
    <MenuButton
      label={label} icon={icon} variant={variant} size={size} disabled={disabled} align={align} side={side}
      aria-label={ariaLabel} panelClassName={panelClassName} chevron={size !== 'icon' && size !== 'icon-sm'}
    >
      {(close) => (items
        ? rows(items, close)
        : (
          <div
            role="none"
            onClickCapture={(e) => { if ((e.target as HTMLElement).closest(PICKABLE)) setTimeout(close, 0); }}
          >
            {children}
          </div>
        ))}
    </MenuButton>
  );
}
