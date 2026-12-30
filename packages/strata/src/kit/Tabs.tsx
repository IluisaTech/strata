/**
 * Tabs — one indicator, one height, one keyboard contract.
 *
 * A tab is not a `Button`: it is a choice of view and needs a persistent
 * selected appearance. This is one row: an underline indicator (the selection
 * is a line under the label, not a box around it, so a tab row adds one line
 * to a page instead of n boxes), one height, `role="tablist"` / `role="tab"` /
 * `aria-selected`, and a **roving tabindex** — Tab enters the row once and
 * lands on the current tab, arrow keys move between tabs, Home/End jump to
 * the ends.
 *
 * `TabPanel` is optional: many tab rows switch a whole screen rather than a
 * panel inside one, and a `role="tabpanel"` that is not adjacent to its tab
 * list is worse than none. Use it when the panel is on the same screen.
 *
 * ## The row scrolls, and it never draws a scrollbar
 *
 * `overflow-x: auto` forces the other axis from `visible` to `auto`, so a
 * horizontally scrolling row is a scroll container in both directions, and
 * one pixel of vertical overflow is enough to draw a full-height vertical bar
 * (classic scrollbars take layout space; headless Chromium's overlay ones
 * hide this). Two measures keep it out:
 *
 *  - **The box.** The hairline is an inset `box-shadow` on the wrapper
 *    (`.tab-row-rule`), not a `border-b` that a child overlaps with a
 *    negative margin. A shadow paints without occupying a box, so the tabs
 *    sit flush, the accent indicator lands on the same pixel row as the rule,
 *    and `scrollHeight === clientHeight` on the row and its wrapper.
 *  - **The advertisement.** `overflow-y` is declared `hidden`, and the
 *    scroller is `scrollbar-none` (`@iluisa/strata/css`), so a row that
 *    overflows horizontally scrolls by wheel, trackpad and keyboard without
 *    painting a bar. Tabs past the end stay reachable from the keyboard: the
 *    roving tabindex and the arrow keys do not depend on visibility, and the
 *    browser scrolls a focused tab into view.
 *
 * `rule={false}` is for a row that sits directly under a header that already
 * draws the boundary; a `className="border-b-0"` cannot cancel a shadow.
 *
 * The row is not collapsed into icons. `overflow="menu"` folds it to its
 * container instead of scrolling (`collapse.ts`, README "A row folds by its container"):
 * tabs that do not fit go into a "More" menu after the row, lowest
 * `priority` first (later first between equals), and the selected tab never
 * folds; choosing one from the menu brings it into the row.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

/** The scroller's edge fade, in px: `.tab-scroller` masks 2.5rem. */
const TAB_FADE_PX = 40;
import { Select } from './Field';
import { MenuButton, MenuItem } from './Popover';
import { useFold } from './collapse';
import { useIndicator } from './motion';

export interface TabItem<T extends string = string> {
  value: T;
  label: ReactNode;
  /** Leading glyph. Decorative — the label is the name. */
  icon?: ReactNode;
  /** A number beside the label (open pull requests, failing checks). */
  count?: number;
  disabled?: boolean;
  /** With `overflow="menu"`: how long the tab stays in the row when room is short. Higher stays longer (default 0). */
  priority?: number;
}

/** A tab's words for a menu or a select: its label when that is text, else its value. */
const tabText = (t?: { value: string; label: ReactNode }) => (t ? (typeof t.label === 'string' ? t.label : t.value) : '');

/**
 * The row.
 *
 * `label` is the tab list's accessible name and is required: a page with two
 * tab rows on it (a repository's tabs and a pull request's tabs) is otherwise
 * two unnamed lists of the same thing.
 */
export function Tabs<T extends string = string>({
  value, onChange, tabs, label, className = '', idPrefix, rule = true, collapse = false, bleed = false, size = 'md', overflow = 'scroll',
}: {
  /** The selected tab's `value`. The row is always controlled. */
  value: T;
  /** Called with the chosen tab's `value` on click, and as the arrow keys and Home/End move along the row. */
  onChange: (next: T) => void;
  /** The tabs, in order. A `disabled` tab is skipped by the keyboard and left out of the collapsed menu. */
  tabs: TabItem<T>[];
  /** The tab list's accessible name. Required, so two tab rows on one page can be told apart. */
  label: string;
  className?: string;
  /** Set when `TabPanel` is used, so tab and panel can reference each other. */
  idPrefix?: string;
  /**
   * The hairline under the row. `false` where the surrounding chrome already
   * draws the boundary: one surface, one hairline.
   */
  rule?: boolean;
  /**
   * Runs the rule edge to edge across the pane (through the gutter), level
   * with a full-bleed table under it. Only with `rule`. Automatic for a tab
   * row that is a direct child of `.page-content` / `.repo-tab-content`.
   */
  bleed?: boolean;
  /**
   * Folds the row into one control naming the current tab. `true`: below
   * `md` the row becomes a `Select`, for a row of more tabs than a phone can
   * show; at `md` and up it is unchanged. `'always'`: at every width the row
   * is a ghost menu button, for a row you know is squeezed (beside a side
   * panel, say). Default `false`.
   */
  collapse?: boolean | 'always';
  /**
   * What a row too long for its container does. `scroll` (default): it
   * scrolls sideways under an edge fade. `menu`: the tabs that do not fit go
   * into a "More" menu after the row (the collapse rule, README
   * "A row folds by its container"); the selected tab stays in the row.
   */
  overflow?: 'scroll' | 'menu';
  /**
   * `md` (the default) or `sm`, a view filter inside a page's toolbar
   * (Open / Closed / All under a set of tabs): 32 px, the small type, the
   * same underline. Use `sm` with `rule={false}`, so it never reads as a
   * second tab bar.
   */
  size?: 'md' | 'sm';
}) {
  const ref = useRef<HTMLDivElement>(null);
  // The underline sweeps to the new tab, one picked from More included (`useIndicator`, `motion.ts`). SP lane: the indicator only.
  useIndicator(ref, '[role="tab"][aria-selected="true"]', value, 'underline');
  const folding = overflow === 'menu' && collapse !== 'always';
  const fold = useFold<HTMLDivElement>(
    tabs.map((t) => ({ key: t.value, priority: t.priority, pinned: t.value === value })),
    { enabled: folding, more: 72 },
  );
  const out = new Set(folding ? fold.folded : []);
  const inRow = tabs.filter((t) => !out.has(t.value));
  const menuTabs = tabs.filter((t) => out.has(t.value) && !t.disabled);
  // Which ends of
  // the scroller have more tabs past them — each such edge fades, so a
  // clipped label reads as "scrolls", not as a broken word.
  const [edges, setEdges] = useState<'' | 'start' | 'end' | 'both'>('');
  const readEdges = () => {
    const el = ref.current;
    if (!el) return;
    const start = el.scrollLeft > 1;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setEdges(start && end ? 'both' : start ? 'start' : end ? 'end' : '');
  };
  // The selected tab is always wholly in view: scrolled to only as far as it
  // takes, and the first tab brings the row back to its start.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const all = Array.from(el.querySelectorAll<HTMLElement>('[role="tab"]'));
    const i = inRow.findIndex((t) => t.value === value);
    const tab = all[i];
    if (tab && el.scrollWidth > el.clientWidth) {
      const box = el.getBoundingClientRect();
      const r = tab.getBoundingClientRect();
      // "In view" means clear of the edge fade (2.5rem, strata.css
      // `.tab-scroller`), not merely inside the box.
      const fade = TAB_FADE_PX;
      // One rule for every tab, the last one included: scroll only as far as
      // it takes to bring the active tab clear of the fade, clamped to the
      // row. At either end the clamp drops that end's mask.
      const max = el.scrollWidth - el.clientWidth;
      let next = el.scrollLeft;
      if (i === 0) next = 0;
      else if (r.left < box.left + fade) next -= box.left + fade - r.left;
      else if (r.right > box.right - fade) next += r.right - box.right + fade;
      el.scrollLeft = Math.min(Math.max(0, next), max);
    }
    readEdges();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, tabs.length]);
  // A fold changes what the scroller holds, so its fades are read again.
  const foldedKey = fold.folded.join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(readEdges, [foldedKey, fold.measured]);
  // A tab chosen from the More menu takes focus once it is back in the row.
  const focusChosen = useRef(false);
  useEffect(() => {
    if (!focusChosen.current) return undefined;
    focusChosen.current = false;
    // One frame: the menu hands focus back to its trigger as it closes.
    const id = requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus());
    return () => cancelAnimationFrame(id);
  }, [value]);

  function move(delta: number, from: number) {
    const n = tabs.length;
    for (let i = 1; i <= n; i += 1) {
      const probe = (from + delta * i + n * i) % n;
      if (!tabs[probe]?.disabled && !out.has(tabs[probe].value)) {
        onChange(tabs[probe].value);
        // Focus follows selection, which is the ARIA "automatic activation"
        // pattern and the one that matches what a pointer does here.
        ref.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[inRow.indexOf(tabs[probe])]?.focus();
        return;
      }
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (e.key === 'ArrowRight') { e.preventDefault(); move(1, index); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1, index); }
    else if (e.key === 'Home') { e.preventDefault(); move(1, tabs.length - 1); }
    else if (e.key === 'End') { e.preventDefault(); move(-1, 0); }
  }

  return (
    // The hairline lives here, not on the scroller: a `border-b` on a box with
    // `overflow-x: auto` is a box whose children can overflow it vertically by
    // the width of that border. The rule is a shadow, so it adds no box and
    // nothing has to overlap it with a negative margin.
    // `min-w-0` so that, as a flex item (a header's `nav`), the wrapper may
    // shrink and hand the overflow to the scroller inside it rather than
    // pushing the header's actions off the end. **A tab row never shrinks
    // below one tab** below `md`: the floor keeps at least the current tab
    // visible and the rest scrolls, and a header that wraps gives the row its
    // own line.
    <>
    {/* A squeezed bar is navigation, so it is a menu button naming the
        current section ("Actions ▾"), not a bordered form field. Disabled tabs are left out. */}
    {collapse === 'always' && (
      <div className={className} data-tabs-menu>
        <MenuButton variant="ghost" size="sm" align="start" aria-label={`${label}: ${tabText(tabs.find((t) => t.value === value)) || value}`}
          label={tabText(tabs.find((t) => t.value === value)) || value}>
          {(close) => <>{tabs.filter((t) => !t.disabled).map((t) => (
            <MenuItem key={t.value} onSelect={() => { close(); if (t.value !== value) onChange(t.value); }}>
              <span aria-current={t.value === value ? 'page' : undefined} className={t.value === value ? 'font-medium' : ''}>{tabText(t)}{t.count !== undefined ? ` · ${t.count}` : ''}</span>
            </MenuItem>
          ))}</>}
        </MenuButton>
      </div>
    )}
    {collapse === true && (
      <div className={`md:hidden w-full ${className}`}>
        <Select
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
        >
          {tabs.map((t) => (
            <option key={t.value} value={t.value} disabled={t.disabled}>
              {typeof t.label === 'string' ? t.label : t.value}{t.count !== undefined ? ` · ${t.count}` : ''}
            </option>
          ))}
        </Select>
      </div>
    )}
    <div ref={fold.ref} data-folded={folding ? menuTabs.length : undefined} className={`min-w-0 max-md:min-w-[min(100%,12rem)] ${folding ? 'flex items-center' : ''} ${collapse === 'always' ? 'hidden' : collapse ? 'max-md:hidden' : ''} ${rule ? 'tab-row-rule' : ''} ${rule && bleed ? 'tab-row-bleed' : ''} ${className}`}>
    <div
      ref={ref}
      role="tablist"
      aria-label={label}
      // `overflow-y` is declared, not inferred: `overflow-x: auto` forces the
      // other axis from `visible` to `auto`, and an `auto` nobody wrote turns
      // one pixel of overflow into a full-height vertical scrollbar.
      className={`tab-scroller flex items-center gap-1 overflow-x-auto overflow-y-hidden scrollbar-none ${folding ? 'min-w-0' : ''}`}
      data-overflow={edges || undefined}
      data-tabs-size={size === 'sm' ? 'sm' : undefined}
      onScroll={readEdges}
    >
      {inRow.map((t) => {
        const i = tabs.indexOf(t);
        const selected = t.value === value;
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            id={idPrefix ? `${idPrefix}-tab-${t.value}` : undefined}
            data-fold-key={folding ? t.value : undefined}
            // Only the selected tab's panel is mounted (`TabPanel`), so only that tab points at one:
            // an `aria-controls` naming an id that is not in the page is a broken reference.
            aria-controls={idPrefix && selected ? `${idPrefix}-panel-${t.value}` : undefined}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            disabled={t.disabled}
            onClick={() => onChange(t.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            // The indicator is a 2px bottom border that lands on the row's
            // rule (the wrapper's inset shadow), so selecting a tab does not
            // move the row by a pixel — see the hairline note above.
            // The first label starts on the title's x — no leading space on
            // the first tab; its underline runs under its text. The space
            // between tabs is margin, not padding, so every underline is
            // exactly its label's width. No trailing space after the last
            // tab: that margin would be scrollable overflow, so a row that
            // only just fits would scroll and cut the first tab.
            className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-0 first:ml-0 last:mr-0 ${size === 'sm' ? 'mx-2 h-8 text-small' : 'mx-2.5 sm:mx-3 h-9 text-sm'}
              transition-[color] disabled:text-ink-faint disabled:cursor-not-allowed ${
              selected
                ? 'border-accent text-ink font-medium'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            {t.icon}
            {/* The name is "Pull requests 3", as GitHub's counters read: label and count are two
                flex items, so a browser reads them apart. A hidden comma between them read as
                "Pull requests , 3". */}
            <span>{t.label}</span>
            {t.count !== undefined && <span className="tabular-nums text-xs text-ink-faint">{t.count}</span>}
          </button>
        );
      })}
    </div>
    {/* The folded tabs: a menu after the row, outside the tablist (a tablist holds tabs only). */}
    {menuTabs.length > 0 && (
      <span data-fold-more className="inline-flex shrink-0">
        <MenuButton variant="ghost" size="sm" align="end" label="More" aria-label={`${label}: ${menuTabs.length} more ${menuTabs.length === 1 ? 'tab' : 'tabs'}`}>
          {(close) => <>{menuTabs.map((t) => (
            <MenuItem key={t.value} onSelect={() => { close(); focusChosen.current = true; onChange(t.value); }}>
              {tabText(t)}{t.count !== undefined ? ` · ${t.count}` : ''}
            </MenuItem>
          ))}</>}
        </MenuButton>
      </span>
    )}
    </div>
    </>
  );
}

/** The content of the selected tab. Renders nothing when its tab is not it. */
export function TabPanel<T extends string = string>({
  value, active, idPrefix, className = '', children,
}: {
  /** The tab this panel belongs to. */
  value: T;
  /** The selected tab's value, the same one passed to `Tabs`. The panel renders only when it equals `value`. */
  active: T;
  /** The same `idPrefix` passed to `Tabs`, so the panel and its tab reference each other. */
  idPrefix: string;
  className?: string;
  /** The panel's content. Not mounted while another tab is selected. */
  children: ReactNode;
}) {
  if (value !== active) return null;
  return (
    <div
      role="tabpanel"
      id={`${idPrefix}-panel-${value}`}
      aria-labelledby={`${idPrefix}-tab-${value}`}
      // A tab panel whose content is not itself focusable is unreachable from
      // the tab that names it, so the panel is a tab stop.
      tabIndex={0}
      className={className}
    >
      {children}
    </div>
  );
}
