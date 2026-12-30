/**
 * `CommandPalette`: one box to go anywhere or do anything, opened from the
 * keyboard. This is the shell: the app gives it sources.
 *
 *   const [open, setOpen] = useState(false);
 *   useCommandPaletteShortcut('mod+k', () => setOpen(true));
 *   <CommandPalette
 *     open={open}
 *     onOpenChange={setOpen}
 *     sources={[
 *       { id: 'pages', heading: 'Pages', search: (q) => filterItems(PAGES, q) },
 *       { id: 'repos', heading: 'Repositories', search: (q, signal) => api.repos(q, { signal }) },
 *     ]}
 *     onRun={(item, { newTab }) => go(item.id, newTab)}
 *   />
 *
 * A modal dialog on the kit's layer stack (`useDialogFocus`): focus moves to
 * the box on open and back to where it was on close, Tab stays inside, and the
 * page behind is inert. The box is a combobox over a grouped listbox; the
 * active row is `aria-activedescendant`, so focus never leaves the box.
 *
 * Keys: ↑ ↓ move (and wrap), Home and End jump to the first and last row,
 * Enter runs the active row, Mod+Enter runs it in a new tab, Escape clears the
 * box and a second Escape closes. A key pressed while an input method is
 * composing belongs to the input method.
 *
 * Every source is asked on each change of the text, with an `AbortSignal`
 * that is aborted when the text changes again. Results stream in per group;
 * the active row stays the same row while they do. A polite status says
 * "Searching…" and then how many results there are. A row that cannot run
 * stays in the list and says why.
 *
 * The styles are plain CSS (`CommandPalette.css`, classes `strata-palette*`).
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Lock } from 'lucide-react';
import { Kbd, matchesKeys, usePlatform } from './Kbd';
import { useDialogFocus } from './useDialogFocus';
import { useExitGhost } from './motion';

export interface CommandItem {
  /** Unique within its source. */
  id: string;
  label: string;
  /** A second, quieter line: a path, an owner, a kind. */
  sublabel?: string;
  /** A decorative glyph. */
  icon?: ReactNode;
  /** More words it is found by (`filterItems`). */
  keywords?: string[];
  /** A key that runs it from anywhere, drawn at the row's end (`Kbd` notation: `g a`, `mod+shift+p`). */
  shortcut?: string;
  /** Why it cannot run now. The row stays, is skipped by Enter, and reads the reason. */
  disabledReason?: string;
}

export interface CommandSource {
  id: string;
  /** The group's heading ("Pages", "Repositories"). */
  heading: string;
  /** The rows for this text. Sync or async; honour `signal` (a newer text aborts it). */
  search: (query: string, signal: AbortSignal) => CommandItem[] | Promise<CommandItem[]>;
}

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sources: CommandSource[];
  /** Runs the row. `newTab` when it was chosen with Mod+Enter or a middle click. */
  onRun: (item: CommandItem, how: { newTab: boolean; source: string }) => void;
  /** The box's placeholder. Default "Search or jump to…". */
  placeholder?: string;
  /** The dialog's name. Default "Command palette". */
  label?: string;
  /** Text the box opens with. */
  initialQuery?: string;
}

/** Rows whose label, sublabel or keywords contain every word of `query` (case and accents ignored), best first. */
export function filterItems(items: CommandItem[], query: string): CommandItem[] {
  const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  const scored: { item: CommandItem; score: number; at: number }[] = [];
  items.forEach((item, at) => {
    const label = fold(item.label);
    const hay = `${label} ${fold(item.sublabel ?? '')} ${(item.keywords ?? []).map(fold).join(' ')}`;
    if (!words.every((w) => hay.includes(w))) return;
    const score = label.startsWith(words[0]) ? 0 : label.includes(words[0]) ? 1 : 2;
    scored.push({ item, score, at });
  });
  return scored.sort((a, b) => a.score - b.score || a.at - b.at).map((s) => s.item);
}

/** Opens the palette on a shortcut (default `mod+k`) from anywhere on the page, including from a text field. */
export function useCommandPaletteShortcut(keys: string, onOpen: () => void): void {
  const platform = usePlatform();
  const ref = useRef(onOpen);
  ref.current = onOpen;
  useEffect(() => {
    const on = (e: globalThis.KeyboardEvent) => {
      if (e.isComposing || e.defaultPrevented) return;
      if (matchesKeys(e, keys, platform)) { e.preventDefault(); ref.current(); }
    };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
  }, [keys, platform]);
}

type GroupState = { status: 'loading' | 'done' | 'error'; items: CommandItem[] };

export function CommandPalette(props: CommandPaletteProps) {
  if (!props.open || typeof document === 'undefined') return null;
  return createPortal(<Palette {...props} />, document.body);
}

export interface QuickPickProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What is being picked, as the dialog's name and the list's ("Assignee", "Board"). */
  label: string;
  /** The choices: a list (filtered as you type, `filterItems`) or a search of your own (sync or async, honour `signal`). */
  items: CommandItem[] | ((query: string, signal: AbortSignal) => CommandItem[] | Promise<CommandItem[]>);
  /** The current value's id: marked "Current" and active when the box opens. */
  value?: string;
  /** A row was chosen. The dialog closes first. */
  onPick: (item: CommandItem) => void;
  /** The box's placeholder. Default "Find…". */
  placeholder?: string;
}

/**
 * `QuickPick`: pick one value from one typed list, in a modal box: a card's
 * assignee, a task's board, a branch. The command palette's engine (keys,
 * streaming, the layer stack) with one source, no group heading, and the
 * current value marked "Current" and active on open, as VS Code's quick pick
 * and Linear's property menus do.
 *
 *   <QuickPick open={open} onOpenChange={setOpen} label="Assignee" items={people} value={card.assignee}
 *     onPick={(p) => assign(card.id, p.id)} />
 */
export function QuickPick({ open, onOpenChange, label, items, value, onPick, placeholder = 'Find…' }: QuickPickProps) {
  const sources = useMemo<CommandSource[]>(() => [{
    id: 'pick',
    heading: label,
    search: typeof items === 'function' ? items : (q) => filterItems(items, q),
  }], [items, label]);
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <Palette open onOpenChange={onOpenChange} sources={sources} label={label} placeholder={placeholder} current={value} single onRun={(item) => onPick(item)} />,
    document.body,
  );
}

const rowKey = (source: string, id: string) => `${source}\u0000${id}`;

/** The engine's own settings, for `QuickPick`: one source, its current value marked, no group heading, no new tab. */
interface PaletteProps extends CommandPaletteProps {
  /** The current value's id: marked "Current", and the active row while the box is empty. */
  current?: string;
  /** One source: no group heading, and Mod+Enter is plain Enter. */
  single?: boolean;
}

function Palette({ onOpenChange, sources, onRun, placeholder = 'Search or jump to…', label = 'Command palette', initialQuery = '', current, single = false }: PaletteProps) {
  const platform = usePlatform();
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const base = useId();
  const [query, setQuery] = useState(initialQuery);
  const queryRef = useRef(query);
  queryRef.current = query;
  const [groups, setGroups] = useState<Record<string, GroupState>>({});
  const [active, setActive] = useState<string | null>(null);
  // The scrim and panel leave together as one picture (`motion.ts`).
  const overlay = useExitGhost<HTMLDivElement>('dialog');

  // Escape: a first press clears the box, a second closes.
  const close = useCallback(() => {
    if (input.current && input.current.value !== '') { setQuery(''); return; }
    onOpenChange(false);
  }, [onOpenChange]);
  useDialogFocus({ open: true, panelRef: panel, onClose: close });

  // Ask every source on each text; a newer text aborts the older asks.
  const sourcesRef = useRef(sources);
  sourcesRef.current = sources;
  useEffect(() => {
    const ctl = new AbortController();
    const now = sourcesRef.current;
    setGroups((g) => Object.fromEntries(now.map((s) => [s.id, { status: 'loading' as const, items: g[s.id]?.items ?? [] }])));
    for (const s of now) {
      let res: CommandItem[] | Promise<CommandItem[]>;
      try { res = s.search(query, ctl.signal); } catch { res = Promise.reject(new Error('search failed')); }
      Promise.resolve(res).then(
        (items) => { if (!ctl.signal.aborted) setGroups((g) => ({ ...g, [s.id]: { status: 'done', items } })); },
        () => { if (!ctl.signal.aborted) setGroups((g) => ({ ...g, [s.id]: { status: 'error', items: [] } })); },
      );
    }
    return () => ctl.abort();
  }, [query]);

  // The first results arrive in order (groups 24 ms apart); after that a result changes in place.
  // The mark is on from the very render the first rows draw in (a frame later, they would paint, vanish and
  // fade back), and off for good once the stagger has run.
  const [staggered, setStaggered] = useState(false);
  const hasRows = Object.values(groups).some((g) => g.items.length > 0);
  useEffect(() => {
    if (!hasRows || staggered) return undefined;
    const t = window.setTimeout(() => setStaggered(true), 480);
    return () => window.clearTimeout(t);
  }, [hasRows, staggered]);
  const stagger = hasRows && !staggered;

  // The rows in order, as the list draws them.
  const rows = useMemo(() => sources.flatMap((s) => (groups[s.id]?.items ?? []).map((item) => ({ source: s.id, item, key: rowKey(s.id, item.id) }))), [sources, groups]);
  const optionId = (key: string) => `${base}-o-${rows.findIndex((r) => r.key === key)}`;
  const searching = sources.some((s) => groups[s.id]?.status === 'loading');

  // The active row stays the same row while results stream in; when it is gone, the first row.
  useEffect(() => {
    const mine = current != null && !queryRef.current ? rows.find((r) => r.item.id === current)?.key : undefined;
    setActive((a) => (a && rows.some((r) => r.key === a) ? a : mine ?? rows[0]?.key ?? null));
  }, [rows, current]);
  // A new text starts at the top.
  useEffect(() => { setActive(null); }, [query]);

  useEffect(() => {
    if (!active) return;
    const el = [...(list.current?.querySelectorAll<HTMLElement>('[data-key]') ?? [])].find((n) => n.dataset.key === active);
    el?.scrollIntoView?.({ block: 'nearest' });
  }, [active]);

  function run(key: string | null, newTab: boolean) {
    const row = rows.find((r) => r.key === key);
    if (!row || row.item.disabledReason) return;
    onOpenChange(false);
    onRun(row.item, { newTab: single ? false : newTab, source: row.source });
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const at = rows.findIndex((r) => r.key === active);
    const go = (i: number) => { e.preventDefault(); if (rows.length) setActive(rows[(i + rows.length) % rows.length].key); };
    switch (e.key) {
      case 'ArrowDown': go(at < 0 ? 0 : at + 1); break;
      case 'ArrowUp': go(at < 0 ? rows.length - 1 : at - 1); break;
      case 'Home': if (rows.length && (e.ctrlKey || !query)) go(0); break;
      case 'End': if (rows.length && (e.ctrlKey || !query)) go(rows.length - 1); break;
      case 'Enter': e.preventDefault(); run(active, platform === 'mac' ? e.metaKey : e.ctrlKey); break;
      default: break;
    }
  }

  const total = rows.length;
  const status = searching ? 'Searching…' : total === 0 ? (query ? 'No results' : 'Type to search') : `${total} ${total === 1 ? 'result' : 'results'}`;
  const listId = `${base}-list`;
  const titleId = `${base}-title`;

  return (
    <div ref={overlay} data-motion="scrim" className="strata-palette" onMouseDown={(e) => { if (e.target === e.currentTarget) onOpenChange(false); }}>
      <div ref={panel} data-motion="palette" className="strata-palette__panel" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <h2 id={titleId} className="strata-palette__title">{label}</h2>
        <div className="strata-palette__field">
          <svg className="strata-palette__glyph" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
            <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10.5 10.5 14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            ref={input}
            className="strata-palette__input"
            type="text"
            role="combobox"
            aria-label={label}
            aria-expanded={total > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active && rows.some((r) => r.key === active) ? optionId(active) : undefined}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <Kbd keys="esc" decorative className="strata-palette__esc" />
        </div>
        <div ref={list} id={listId} role="listbox" aria-label={label} className="strata-palette__list" data-motion-stagger={stagger ? '' : undefined}>
          {sources.map((s) => {
            const g = groups[s.id];
            if (!g || (!g.items.length && g.status !== 'error')) return null;
            const headId = `${base}-h-${s.id}`;
            return (
              <div key={s.id} role="group" aria-labelledby={single ? undefined : headId} aria-label={single ? s.heading : undefined} className="strata-palette__group">
                {!single && <div id={headId} role="presentation" className="strata-palette__heading">{s.heading}</div>}
                {g.status === 'error' && <div role="presentation" className="strata-palette__note">{s.heading} could not be searched.</div>}
                {g.items.map((item) => {
                  const key = rowKey(s.id, item.id);
                  const oid = optionId(key);
                  const reasonId = `${oid}-why`;
                  const keyId = `${oid}-key`;
                  const isCurrent = current != null && item.id === current;
                  const currentId = `${oid}-current`;
                  const described = [isCurrent ? currentId : '', item.disabledReason ? reasonId : '', item.shortcut ? keyId : ''].filter(Boolean).join(' ') || undefined;
                  return (
                    <div
                      key={key}
                      id={oid}
                      data-key={key}
                      role="option"
                      aria-selected={key === active}
                      aria-current={isCurrent ? 'true' : undefined}
                      aria-disabled={item.disabledReason ? true : undefined}
                      aria-labelledby={`${oid}-label${item.sublabel ? ` ${oid}-sub` : ''}`}
                      aria-describedby={described}
                      className="strata-palette__option"
                      onMouseMove={() => { if (key !== active) setActive(key); }}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => run(key, e.metaKey || e.ctrlKey)}
                      onAuxClick={(e) => { if (e.button === 1) run(key, true); }}
                    >
                      {item.icon && <span className="strata-palette__icon" aria-hidden="true">{item.icon}</span>}
                      <span className="strata-palette__labels">
                        <span id={`${oid}-label`} className="strata-palette__label">{item.label}</span>
                        {item.sublabel && <span id={`${oid}-sub`} className="strata-palette__sublabel">{item.sublabel}</span>}
                        {item.disabledReason && (
                          <span id={reasonId} className="strata-palette__reason">
                            <Lock className="strata-palette__reason-glyph" aria-hidden="true" focusable="false" />
                            {item.disabledReason}
                          </span>
                        )}
                      </span>
                      {isCurrent && (
                        <span id={currentId} className="strata-palette__current">
                          <Check className="strata-palette__current-glyph" aria-hidden="true" focusable="false" />
                          Current
                        </span>
                      )}
                      {item.shortcut && <span id={keyId} className="strata-palette__shortcut"><Kbd keys={item.shortcut} /></span>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <div role="status" aria-live="polite" className="strata-palette__status">{status}</div>
      </div>
    </div>
  );
}
