/**
 * The map's search: a field at the top left of the frame with its results
 * under it, inside the map (Google Maps, Apple Maps, flightradar24). A
 * combobox: the field owns focus, ArrowUp/ArrowDown move the active result
 * (`aria-activedescendant`), Enter picks it, Escape closes the list, then
 * clears the text, then goes back to the map. On a map too small for the
 * field it is a search button that opens it (a container query swaps them;
 * the hidden one is out of the accessibility tree).
 */
import { useEffect, useId, useRef, useState, type MutableRefObject } from 'react';

export interface MapFindOption {
  value: string;
  label: string;
  sublabel?: string;
}

export interface MapFindProps {
  /** The field's name ("Find in Flights"). */
  label: string;
  options: readonly MapFindOption[];
  query: string;
  onQuery: (q: string) => void;
  onPick: (value: string) => void;
  /** A search is running for this text (says "Searching…" while there are no results yet). */
  loading?: boolean;
  /** A line under the results: what was searched, or why the list is short. */
  note?: string;
  /** Filled with a function that opens and focuses the field (the "/" shortcut). */
  focusRef?: MutableRefObject<(() => void) | null>;
  /** Escape on an empty field: focus goes back to the map. */
  onLeave?: () => void;
}

/**
 * "/" goes to the search from anywhere in the map, as on Google Maps and GitHub, but never while the person is
 * typing in a field (a card's own input keeps its slash) or holding a modifier.
 */
export function isFindShortcut(e: { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }, target: Element | null): boolean {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return false;
  return !target?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
}

const Magnifier = () => (
  <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16">
    <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M10.25 10.25L13.5 13.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export function MapFind({ label, options, query, onQuery, onPick, loading = false, note, focusRef, onLeave }: MapFindProps) {
  const id = useId();
  const listId = `${id}-list`;
  const field = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  // Opened from the search button on a small map; folds back when it is left empty.
  const [expanded, setExpanded] = useState(false);
  // Escape closed the list; typing opens it again.
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(0);
  const typed = query.trim() !== '';
  const open = focused && typed && !dismissed;

  useEffect(() => { setActive(0); }, [options]);
  const openField = () => { setExpanded(true); requestAnimationFrame(() => field.current?.focus({ preventScroll: true })); };
  useEffect(() => {
    if (!focusRef) return undefined;
    focusRef.current = openField;
    return () => { focusRef.current = null; };
  });

  const pick = (o: MapFindOption | undefined) => {
    if (!o) return;
    onQuery('');
    setDismissed(false);
    onPick(o.value);
  };
  const optionId = (i: number) => `${id}-o${i}`;
  const words = !open ? '' : loading && !options.length ? 'Searching…'
    : `${options.length ? `${options.length} ${options.length === 1 ? 'result' : 'results'}` : 'No matches'}.${note ? ` ${note}.` : ''}`;

  return (
    <div data-geomap-part="find" role="search" aria-label={label} data-geomap-find-open={expanded || typed ? '' : undefined}>
      <button type="button" data-geomap-part="find-open" aria-label={label} title="Search" onClick={openField}>
        <Magnifier />
      </button>
      <div data-geomap-part="find-field">
        <Magnifier />
        <input
          ref={field}
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && options[active] ? optionId(active) : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Search"
          value={query}
          onChange={(e) => { setDismissed(false); onQuery(e.target.value); }}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); if (!typed) setExpanded(false); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              if (!open) { setDismissed(false); return; }
              setActive((i) => Math.max(0, Math.min(options.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
            } else if (e.key === 'Enter') {
              if (open && options[active]) { e.preventDefault(); pick(options[active]); }
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              if (open) setDismissed(true);
              else if (typed) onQuery('');
              else { setExpanded(false); onLeave?.(); }
            }
          }}
        />
        {typed && (
          <button type="button" data-geomap-part="find-clear" aria-label="Clear search" title="Clear" onMouseDown={(e) => e.preventDefault()} onClick={() => { onQuery(''); field.current?.focus(); }}>
            <svg aria-hidden="true" focusable="false" width="12" height="12" viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" /></svg>
          </button>
        )}
      </div>
      <div data-geomap-part="find-results" hidden={!open}>
        <ul id={listId} role="listbox" aria-label={`${label}: results`}>
          {open && options.map((o, i) => (
            <li
              key={o.value}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              data-active={i === active ? '' : undefined}
              onMouseDown={(e) => e.preventDefault()}
              onMouseMove={() => setActive(i)}
              onClick={() => pick(o)}
            >
              <span data-geomap-find="label">{o.label}</span>
              {o.sublabel && <span data-geomap-find="sublabel">{o.sublabel}</span>}
            </li>
          ))}
        </ul>
        {open && loading && !options.length && <p data-geomap-find="state">Searching…</p>}
        {open && !loading && !options.length && <p data-geomap-find="state">No matches.</p>}
        {open && note && <p data-geomap-find="note">{note}</p>}
      </div>
      {open && <span role="status" data-geomap-part="hidden">{words}</span>}
    </div>
  );
}
