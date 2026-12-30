/**
 * `PersonFilter`: a filter chip for one person ("From: anyone ▾"), beside the
 * other chips of a search or list filter (Has, Date, Status). It opens a
 * small people search; picking a person narrows the list, "Anyone" clears it.
 *
 *   <PersonFilter label="From" value={from} onChange={setFrom} search={(q, signal) => api.people(q, { signal })} />
 *
 * Slack's and Teams' search draw "From" this way, as a chip in the row of
 * filters, not a full-width field. The chip reads its state ("From: Lee
 * Wong"); a chosen chip takes the selected fill and its own clear button, a
 * sibling of the chip. The search is a combobox over a listbox in a
 * non-modal panel: arrows move, Enter picks, Escape closes back onto the
 * chip. `search` is asked on each change of the text with an `AbortSignal`
 * aborted by the next; an empty text asks for suggestions (recent people).
 *
 * The styles are plain CSS (`PersonFilter.css`, classes `strata-person-filter*`).
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Avatar, type AvatarPerson } from './Avatar';
import { Popover } from './Popover';

export interface PersonFilterPerson extends AvatarPerson {
  /** A second, quieter fact: an email, a team. */
  sublabel?: string;
}

export interface PersonFilterProps {
  /** The filter's name, before the colon: "From", "Assignee", "Author". */
  label: string;
  /** The chosen person, or `null` for anyone. Controlled. */
  value: PersonFilterPerson | null;
  /** Called with the picked person, or `null` when cleared. */
  onChange: (person: PersonFilterPerson | null) => void;
  /** People for this text. `''` asks for suggestions. Sync or async; honour `signal`. */
  search: (query: string, signal: AbortSignal) => PersonFilterPerson[] | Promise<PersonFilterPerson[]>;
  /** The word for no filter. Default "anyone". */
  anyLabel?: string;
  /** The search field's placeholder. Default "Search people". */
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function PersonFilter({
  label, value, onChange, search, anyLabel = 'anyone', placeholder = 'Search people', disabled = false, className = '',
}: PersonFilterProps) {
  const [open, setOpen] = useState(false);
  const chosen = value != null;
  return (
    <span className={`strata-person-filter ${className}`.trim()} data-chosen={chosen ? '' : undefined}>
      <Popover
        open={open}
        onOpenChange={setOpen}
        disabled={disabled}
        panelClassName="strata-person-filter__panel"
        trigger={(t) => (
          <button
            ref={t.ref}
            id={t.id}
            type="button"
            className="strata-person-filter__chip"
            aria-haspopup={t['aria-haspopup']}
            aria-expanded={t['aria-expanded']}
            aria-controls={t['aria-controls']}
            onClick={t.onClick}
            disabled={disabled}
          >
            {value && <Avatar person={value} size="xs" />}
            <span className="strata-person-filter__label">{label}:</span>
            <span className="strata-person-filter__value">{value ? value.name : anyLabel}</span>
            <ChevronDown className="strata-person-filter__chevron" aria-hidden="true" focusable="false" />
          </button>
        )}
      >
        {(close) => (
          <PeopleSearch
            label={label}
            anyLabel={anyLabel}
            placeholder={placeholder}
            value={value}
            search={search}
            onPick={(p) => { close(); onChange(p); }}
          />
        )}
      </Popover>
      {chosen && !disabled && (
        <button type="button" className="strata-person-filter__clear" aria-label={`Clear ${label}`} onClick={() => onChange(null)}>
          <X aria-hidden="true" focusable="false" />
        </button>
      )}
    </span>
  );
}

const ANYONE = '\u0000anyone';

function PeopleSearch({ label, anyLabel, placeholder, value, search, onPick }: {
  label: string;
  anyLabel: string;
  placeholder: string;
  value: PersonFilterPerson | null;
  search: PersonFilterProps['search'];
  onPick: (p: PersonFilterPerson | null) => void;
}) {
  const base = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<PersonFilterPerson[]>([]);
  const [state, setState] = useState<'loading' | 'done' | 'error'>('loading');
  const [active, setActive] = useState<string>(value?.id ?? ANYONE);
  const searchRef = useRef(search);
  searchRef.current = search;

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    const ctl = new AbortController();
    setState('loading');
    let res: PersonFilterPerson[] | Promise<PersonFilterPerson[]>;
    try { res = searchRef.current(query, ctl.signal); } catch { res = Promise.reject(new Error('search failed')); }
    Promise.resolve(res).then(
      (p) => { if (!ctl.signal.aborted) { setPeople(p); setState('done'); } },
      () => { if (!ctl.signal.aborted) { setPeople([]); setState('error'); } },
    );
    return () => ctl.abort();
  }, [query]);

  // "Anyone" heads the list while the box is empty; a typed text lists only people.
  const rows: { id: string; person: PersonFilterPerson | null }[] = [
    ...(query ? [] : [{ id: ANYONE, person: null }]),
    ...people.map((p) => ({ id: p.id, person: p })),
  ];
  useEffect(() => {
    setActive((a) => (rows.some((r) => r.id === a) ? a : rows[0]?.id ?? ANYONE));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people, query]);

  const optionId = (id: string) => `${base}-o-${rows.findIndex((r) => r.id === id)}`;
  const listId = `${base}-list`;

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const at = rows.findIndex((r) => r.id === active);
    const go = (i: number) => { e.preventDefault(); if (rows.length) setActive(rows[(i + rows.length) % rows.length].id); };
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at < 0 ? rows.length - 1 : at - 1);
    else if (e.key === 'Enter') {
      e.preventDefault();
      const row = rows.find((r) => r.id === active);
      if (row) onPick(row.person);
    }
  }

  const status = state === 'loading' ? 'Searching…' : state === 'error' ? 'People could not be searched.' : people.length === 0 && query ? 'No people found' : '';
  return (
    <div className="strata-person-filter__search">
      <input
        ref={input}
        type="text"
        role="combobox"
        className="strata-person-filter__input"
        aria-label={`${label}: ${placeholder}`}
        aria-expanded={rows.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={rows.some((r) => r.id === active) ? optionId(active) : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <div id={listId} role="listbox" aria-label={label} className="strata-person-filter__list">
        {rows.map((r) => {
          const isCurrent = r.person ? value?.id === r.person.id : value == null;
          return (
            <div
              key={r.id}
              id={optionId(r.id)}
              role="option"
              aria-selected={r.id === active}
              aria-current={isCurrent ? 'true' : undefined}
              className="strata-person-filter__option"
              onMouseMove={() => { if (r.id !== active) setActive(r.id); }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onPick(r.person)}
            >
              {r.person ? <Avatar person={r.person} size="sm" /> : <span className="strata-person-filter__any" aria-hidden="true" />}
              <span className="strata-person-filter__names">
                <span className="strata-person-filter__name">{r.person ? r.person.name : `${anyLabel.charAt(0).toUpperCase()}${anyLabel.slice(1)}`}</span>
                {r.person?.sublabel && <span className="strata-person-filter__sub">{r.person.sublabel}</span>}
              </span>
            </div>
          );
        })}
      </div>
      <div role="status" aria-live="polite" className="strata-person-filter__status">{status}</div>
    </div>
  );
}
