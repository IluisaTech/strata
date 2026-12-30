/**
 * SearchSelect. A select with a search field. Drawn with the kit's shapes, not only its tokens:
 *  - the closed control wears `Input`'s border, not a ring;
 *  - the popover is the one overlay surface (`bg-raised`, `shadow-raised`)
 *    at the one radius, instead of a second shadow scale;
 *  - a selected chip is a fill, not a fill **and** a ring.
 *
 * The open list is portalled to `<body>` and placed with `position: fixed`, as
 * `Popover`'s panel is, so a dialog body or any other scroller cannot clip it.
 */
import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Loader2, X } from 'lucide-react';
import { useFieldIds } from './Field';
import { usePopupLayer } from './useDialogFocus';
import { announce } from './announce';
import { POPOVER_LAYER, clipBounds, placeFixed } from './Popover';

export interface PickerOption {
  value: string;
  /** Human name shown in the row and in the closed control. */
  label: string;
  /** Secondary line — typically the mono id, so the raw id stays visible. */
  sublabel?: string;
  /**
   * Shorter text for the closed control once chosen, in place of `label` and
   * `sublabel` there; the list row keeps both. For a label that only reads
   * well in the list ("Madrid (GMT+1), your zone" with its id under it).
   */
  chosenLabel?: string;
}

/**
 * Set by `MultiSearchSelect`: the id of a hidden line that says what is
 * already chosen ("2 chosen: Lee Wong, Ana Ruiz."), read between the picker's
 * label and its text, so the picker's name carries the choice.
 */
const ChosenContext = createContext<string | undefined>(undefined);

/** The list before it is measured: laid out unseen, yet able to take focus (`visibility: hidden` cannot). */
const UNPLACED: CSSProperties = { position: 'fixed', left: 0, top: 0, opacity: 0 };

function filterOptions(options: PickerOption[], q: string): PickerOption[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return options;
  return options.filter((o) =>
    o.label.toLowerCase().includes(needle)
    || o.value.toLowerCase().includes(needle)
    || (o.sublabel || '').toLowerCase().includes(needle));
}

/**
 * Searchable single-select — the standard control wherever a form needs an
 * entity reference (principal, secret, product, cluster, resource). Never ask
 * users to paste a raw id: feed this options from the relevant list/search
 * API. `onSearch` lets callers drive server-side search (debounce inside the
 * caller if needed); otherwise options are filtered client-side.
 * `allowCustom` keeps a power-user escape hatch: the typed text can be used
 * verbatim as the value.
 */
export function SearchSelect({
  value, onChange, options, placeholder = 'Search…', loading = false,
  allowCustom = false, disabled = false, onSearch, emptyText = 'No matches.', ariaLabel, searchPlaceholder, describedBy,
}: {
  /** The chosen option's `value`, or `''` for none. Controlled. A value with no matching option is shown as the raw text. */
  value: string;
  /** The id of the line that says why the picker is off (or what it does); the rails want a disabled control's reason tied to it. */
  describedBy?: string;
  /**
   * The open list's search field text. Defaults to `placeholder`. Use it when
   * the trigger says what to do and the field should say what it searches.
   */
  searchPlaceholder?: string;
  /** Called with the picked option's `value`, or with `''` when the person clears the choice (the ✕ button, or Delete or Backspace on the control). */
  onChange: (v: string) => void;
  /** The choices. Without `onSearch` they are filtered in the browser by label, value and sublabel as the person types. */
  options: PickerOption[];
  /** The closed control's text while nothing is chosen. Defaults to "Search…". */
  placeholder?: string;
  /** Shows a spinner in the control, and "Searching…" in place of `emptyText` while the list is empty. */
  loading?: boolean;
  /** Offers the typed text as a choice ("Use …") when it matches no option, so a value outside the list can be entered. */
  allowCustom?: boolean;
  /** Stops the list from opening and hides the clear button. */
  disabled?: boolean;
  /**
   * Called with the search text on every keystroke, and with `''` after a pick.
   * When set, the kit does not filter `options`: pass the server's results back
   * as `options`. Debounce in the caller if needed.
   */
  onSearch?: (query: string) => void;
  /** The text in the open list when nothing matches. Defaults to "No matches.". */
  emptyText?: string;
  /** The control's name, when no `Field` label names it; read before the chosen value. Also names the list and its search field. */
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelStyle, setPanelStyle] = useState<CSSProperties>(UNPLACED);
  const field = useFieldIds();
  const chosenId = useContext(ChosenContext);
  const valueId = `${listId}-value`;
  const ownLabelId = `${listId}-label`;
  // The trigger is named by its label and its value together ("Cluster, eu-west-1"):
  // the enclosing Field's label, else `ariaLabel` as visually hidden text.
  const labelId = field?.labelId ?? (ariaLabel ? ownLabelId : undefined);
  const clearWordId = `${listId}-clear`;
  const clearable = !!value && !disabled;

  // A layer over a modal it sits in: Escape closes the list, and the modal stays.
  usePopupLayer(open, (t) => !!(rootRef.current?.contains(t) || panelRef.current?.contains(t)));

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !panelRef.current?.contains(t)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  // Placed before paint: under the trigger, or over it when there is no room
  // below, as wide as the trigger. It follows the trigger through any scroller.
  useLayoutEffect(() => {
    if (!open) return undefined;
    // The side taken is kept while the list fits there, so typing does not flip it.
    let side: 'bottom' | 'top' = 'bottom';
    const place = () => {
      const trigger = triggerRef.current;
      const panel = panelRef.current;
      if (!trigger || !panel) return;
      const t = trigger.getBoundingClientRect();
      // Set before measuring: the rows' height depends on the width.
      panel.style.width = `${t.width}px`;
      const prevMax = panel.style.maxHeight;
      panel.style.maxHeight = '';
      const height = panel.offsetHeight;
      panel.style.maxHeight = prevMax;
      const at = placeFixed(t, { width: t.width, height }, side, 'start');
      side = at.side;
      // The trigger scrolled out of its own scroller: the list is not drawn, and keeps focus.
      const view = clipBounds(trigger);
      const out = t.height > 0 && (t.bottom <= view.top || t.top >= view.bottom);
      setPanelStyle({
        position: 'fixed', left: at.left, top: at.top, width: t.width, maxHeight: at.maxHeight,
        ...(out ? { opacity: 0, pointerEvents: 'none' } : null),
      });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
    if (ro && panelRef.current) ro.observe(panelRef.current);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      ro?.disconnect();
      setPanelStyle(UNPLACED);
    };
  }, [open]);

  const filtered = useMemo(
    () => (onSearch ? options : filterOptions(options, query)),
    [options, query, onSearch],
  );
  // With `onSearch` the options can be a filtered page; keep the last label seen for the value.
  const seen = useRef(new Map<string, (typeof options)[number]>());
  for (const o of options) seen.current.set(o.value, o);
  const selected = options.find((o) => o.value === value) ?? (value ? seen.current.get(value) : undefined);
  const showCustom = allowCustom && query.trim() && !filtered.some((o) => o.value === query.trim());

  // Clearing takes the value out of the control's name, which a screen reader does not re-read on
  // its own, so it is said: "Repository cleared".
  function clear() {
    onChange('');
    const name = (labelId ? document.getElementById(labelId)?.textContent : '')?.replace(/\s+/g, ' ').trim();
    announce(name ? `${name} cleared` : 'Choice cleared');
  }

  function pick(v: string) {
    onChange(v);
    setOpen(false);
    setQuery('');
    setActive(0);
    onSearch?.('');
    triggerRef.current?.focus();
  }

  return (
    <div ref={rootRef} className="relative">
      {labelId === ownLabelId && <span id={ownLabelId} className="sr-only">{ariaLabel}</span>}
      <button
        ref={triggerRef}
        type="button"
        id={field?.controlId}
        disabled={disabled}
        data-search-select-trigger
        aria-labelledby={labelId || chosenId ? [labelId, chosenId, valueId].filter(Boolean).join(' ') : undefined}
        aria-describedby={describedBy ?? field?.describedBy}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((o) => !o)}
        // Delete or Backspace on the closed control clears it, as on a native select's empty option.
        onKeyDown={(e) => {
          if ((e.key === 'Delete' || e.key === 'Backspace') && clearable) { e.preventDefault(); clear(); }
        }}
        className="w-full flex items-center gap-2 rounded-md border border-edge-control bg-panel px-3 py-2 text-sm text-left control-focus transition-colors disabled:opacity-60"
      >
        {selected?.chosenLabel ? (
          <span id={valueId} className="min-w-0 flex-1 truncate text-ink">{selected.chosenLabel}</span>
        ) : selected ? (
          <span id={valueId} className="min-w-0 flex-1 truncate text-ink">
            {selected.label}
            {/* The space keeps the label and the sublabel two words in the name. */}
            {selected.sublabel && <>{' '}<span className="ml-1 tabular-nums text-xs text-ink-muted">{selected.sublabel}</span></>}
          </span>
        ) : value ? (
          <span id={valueId} className="min-w-0 flex-1 truncate tabular-nums text-xs text-ink-muted">{value}</span>
        ) : (
          <span id={valueId} className="min-w-0 flex-1 truncate text-ink-muted">{placeholder}</span>
        )}
        {/* Room for the clear button, which sits over this spot as a sibling: a button inside a button is not reachable. */}
        {clearable && <span className="w-6 shrink-0" aria-hidden />}
        {loading
          ? <Loader2 className="w-3.5 h-3.5 shrink-0 text-ink-faint animate-spin" />
          : <ChevronDown className="w-3.5 h-3.5 shrink-0 text-ink-faint" />}
      </button>
      {clearable && (
        <>
          <span id={clearWordId} hidden>Clear</span>
          <button
            type="button"
            aria-labelledby={labelId ? `${clearWordId} ${labelId}` : undefined}
            aria-label={labelId ? undefined : 'Clear the choice'}
            onClick={() => { setOpen(false); setQuery(''); clear(); triggerRef.current?.focus(); }}
            className="absolute right-[2.125rem] top-1/2 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded-sm text-ink-faint hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            data-search-select-clear
          >
            <X aria-hidden className="w-3.5 h-3.5" />
          </button>
        </>
      )}

      {open && typeof document !== 'undefined' && createPortal(
        // `POPOVER_LAYER`: a dialog under it treats focus and presses here as its own.
        <div
          ref={panelRef}
          {...{ [POPOVER_LAYER]: '' }}
          style={panelStyle}
          className="z-[110] flex flex-col rounded-lg border border-edge bg-raised shadow-raised overflow-hidden"
        >
          <input
            autoFocus
            // Focused on open, never a Tab stop: Tab leaves the open list from its trigger (below).
            tabIndex={-1}
            role="combobox"
            aria-label={ariaLabel ? `Search ${ariaLabel.toLowerCase()}` : field ? undefined : placeholder}
            aria-labelledby={ariaLabel || !field ? undefined : field.labelId}
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={filtered[active] ? `${listId}-${active}` : undefined}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); onSearch?.(e.target.value); }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); triggerRef.current?.focus(); }
              // Tab leaves the list closed behind it and moves on from the trigger: focus goes back to the
              // trigger first, so a dialog's trap (or the browser) steps from the field, not from a removed input.
              if (e.key === 'Tab') { triggerRef.current?.focus(); setOpen(false); }
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const next = Math.max(0, Math.min(filtered.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)));
                setActive(next);
                // The list scrolls inside itself (and is shorter near a window edge): the arrowed row is kept in it.
                document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' });
              }
              if (e.key === 'Enter') {
                e.preventDefault();
                if (filtered[active]) pick(filtered[active].value);
                else if (showCustom) pick(query.trim());
              }
            }}
            placeholder={searchPlaceholder ?? placeholder}
            className="w-full shrink-0 px-3 py-2 text-sm bg-transparent text-ink placeholder:text-ink-faint border-b border-edge focus:outline-none"
          />
          {/* A listbox holds options only: with no rows left it is a plain box, and the custom row and the empty message sit after it. */}
          <div id={listId} role={filtered.length ? 'listbox' : undefined} aria-labelledby={filtered.length ? labelId : undefined} aria-label={filtered.length && !labelId ? 'Options' : undefined} tabIndex={-1} className={`max-h-56 min-h-0 overflow-y-auto ${filtered.length ? 'py-1' : ''}`}>
            {filtered.map((o, i) => (
              <button
                key={o.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={o.value === value}
                type="button"
                // Focus stays in the search field (aria-activedescendant); an option is not a Tab stop.
                tabIndex={-1}
                onClick={() => pick(o.value)}
                // The active row is tinted; the chosen one is set in medium weight, so the two read apart while you arrow.
                className={`w-full text-left px-3 py-1.5 hover:bg-neutral-bg ${i === active ? 'bg-neutral-bg' : ''}`}
              >
                <span className={`block text-sm text-ink truncate ${o.value === value ? 'font-medium' : ''}`}>{o.label}</span>
                {o.sublabel && <span className="block tabular-nums text-xs text-ink-muted truncate">{o.sublabel}</span>}
              </button>
            ))}
          </div>
          <div className={filtered.length === 0 ? 'py-1' : showCustom ? 'pb-1' : 'hidden'}>
            {showCustom && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => pick(query.trim())}
                className="w-full text-left px-3 py-1.5 hover:bg-neutral-bg text-sm text-ink-muted"
              >
                Use “<span className="tabular-nums">{query.trim()}</span>”
              </button>
            )}
            {filtered.length === 0 && !showCustom && (
              <div className="px-3 py-2 text-xs text-ink-muted">
                {loading ? 'Searching…' : emptyText}
              </div>
            )}
          </div>
          {/* How many rows the search left, said once the person has typed. */}
          <span role="status" className="sr-only">
            {!query.trim() || loading ? '' : filtered.length === 0 ? emptyText : `${filtered.length} ${filtered.length === 1 ? 'match' : 'matches'}`}
          </span>
        </div>,
        document.body,
      )}
    </div>
  );
}

/**
 * Multi-select variant — selected entries render as removable chips above the
 * picker. Same option/search semantics as SearchSelect.
 *
 * The chips are a list named by the field's label. Removing one moves focus to
 * the next chip's remove button, else the previous one's, else the picker, so
 * focus never drops to the page. The picker's name says what is chosen
 * ("Reviewers 2 chosen: Lee Wong, Ana Ruiz. Add a reviewer…"), and each add or
 * removal is said once in a polite status.
 */
export function MultiSearchSelect({
  values, onChange, options, placeholder = 'Search…', loading = false,
  allowCustom = false, onSearch, ariaLabel,
}: {
  /** The chosen options' values, drawn as removable chips in this order. Controlled. */
  values: string[];
  /** Called with the whole new list: a pick appends to it and a chip's ✕ removes from it. */
  onChange: (v: string[]) => void;
  /** The choices. Options already in `values` are left out of the list. */
  options: PickerOption[];
  /** The picker's text. Defaults to "Search…". */
  placeholder?: string;
  /** Shows a spinner in the picker while options load. */
  loading?: boolean;
  /** Offers the typed text as a choice when it matches no option. */
  allowCustom?: boolean;
  /** Called with the search text as the person types. When set, pass the server's results back as `options`; the kit does not filter them. */
  onSearch?: (query: string) => void;
  /** The picker's accessible name, when no `Field` label names it. */
  ariaLabel?: string;
}) {
  const byValue = new Map(options.map((o) => [o.value, o]));
  const nameOf = (v: string) => byValue.get(v)?.label || v;
  const field = useFieldIds();
  const rootRef = useRef<HTMLDivElement>(null);
  const chosenId = useId();
  const [said, setSaid] = useState('');
  // The index of the chip just removed: once `values` comes back without it,
  // focus goes to the chip now there, else the one before, else the picker.
  const refocus = useRef<number | null>(null);
  useLayoutEffect(() => {
    const at = refocus.current;
    refocus.current = null;
    const root = rootRef.current;
    if (at === null || !root) return;
    const active = document.activeElement;
    if (active && active !== document.body && root.contains(active)) return;
    const removes = root.querySelectorAll<HTMLButtonElement>('[data-chip-remove]');
    (removes[Math.min(at, removes.length - 1)] ?? root.querySelector<HTMLButtonElement>('[data-search-select-trigger]'))?.focus();
  }, [values]);
  const names = values.map(nameOf);
  const chosen = names.length === 0 ? ''
    : `${names.length} chosen: ${names.length > 5 ? `${names.slice(0, 5).join(', ')} and ${names.length - 5} more` : names.join(', ')}.`;
  return (
    <div ref={rootRef} className="relative space-y-1.5">
      <span id={chosenId} hidden>{chosen}</span>
      {values.length > 0 && (
        <ul
          aria-labelledby={field?.labelId}
          aria-label={field?.labelId ? undefined : ariaLabel ?? 'Chosen'}
          className="flex flex-wrap gap-1.5"
          data-chips
        >
          {values.map((v, i) => (
            <li key={v} className="inline-flex items-center rounded-sm pl-1.5 text-xs text-ink bg-neutral-bg">
              <span className="truncate max-w-xs">{byValue.get(v)?.label || <span className="tabular-nums">{v}</span>}</span>
              <button
                type="button"
                onClick={() => { refocus.current = i; setSaid(`Removed ${nameOf(v)}`); onChange(values.filter((x) => x !== v)); }}
                // 24 by 24: the smallest target a pointer should have to hit.
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-ink-faint hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                aria-label={`Remove ${nameOf(v)}`}
                data-chip-remove
              >
                <X aria-hidden className="w-3 h-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ChosenContext.Provider value={values.length > 0 ? chosenId : undefined}>
        <SearchSelect
          value=""
          onChange={(v) => { if (v && !values.includes(v)) { setSaid(`Added ${nameOf(v)}`); onChange([...values, v]); } }}
          options={options.filter((o) => !values.includes(o.value))}
          placeholder={placeholder}
          loading={loading}
          allowCustom={allowCustom}
          onSearch={onSearch}
          ariaLabel={ariaLabel}
        />
      </ChosenContext.Provider>
      <span role="status" className="sr-only">{said}</span>
    </div>
  );
}
