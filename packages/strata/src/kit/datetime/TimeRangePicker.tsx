/**
 * `TimeRangePicker`: the time window of logs, metrics, traces or analytics.
 *
 * Closed, it is one button that says the window and the zone ("Last 1 hour",
 * "Europe/Madrid"), with optional step buttons (Earlier, Later: half the span;
 * Zoom out: twice the span) and auto-refresh. Open, it is the kit's non-modal
 * `Popover` "Time range": quick ranges (a filtered `listbox`), From and To as
 * text (`now-6h`, `now/d`, `15m`, `yesterday`, a date and time) with the
 * instant each resolves to, two minute-level `DateInput`s and a one-month
 * calendar for exact times, recent ranges, the zone, and Apply. Enter in From
 * or To applies; Escape closes without applying.
 *
 * Values stay as typed: relative ends (`now-1h`) are kept relative, so a range
 * in a URL is read again each time; call `resolveRange` at fetch time for the
 * instants. Refresh pauses while the panel is open and while the tab is hidden.
 * The kit binds no global shortcuts; an app that wants `t` keys binds them.
 *
 * `variant="windows"` is the compact form for small views: a fixed set of
 * windows (`'1h'`, `'24h'`, `'7d'`), a `SegmentedControl` for four or fewer
 * and a `Listbox` above that.
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight, Clock, RefreshCw, ZoomOut } from 'lucide-react';
import { toCalendarDateTime, type ZonedDateTime } from '@internationalized/date';
import { Button } from '../Button';
import { Listbox } from '../Listbox';
import { Menu } from '../Menu';
import { Popover } from '../Popover';
import { SegmentedControl } from '../SegmentedControl';
import { Tooltip } from '../Tooltip';
import { DateInput } from './DateInput';
import { RangeCalendar } from './RangeCalendar';
import { TimeZoneSelect } from './TimeZoneSelect';
import { toIsoDate, toIsoZoned, viewerZone } from './iso';
import {
  OBSERVABILITY_RANGES, formatInstant, isRelative, normalizeTimeInput, rangeProblem, resolveRange, resolveTime, shiftRange,
  unitWords, windowWords, zoneOf, zoomOut, type QuickRange, type TimeRange, type TimeZoneChoice, type TimeUnit,
} from './timeRange';

export interface TimeRangeRefresh {
  /** The interval (`'30s'`, `'1m'`, `'5m'`), or `'off'`. */
  value: string;
  /** The intervals offered besides Off. Defaults to 5s, 10s, 30s, 1m, 5m, 15m, 1h. */
  options?: string[];
  /** Called with the interval picked, or `'off'`. */
  onChange: (value: string) => void;
  /** Called on every interval tick (not while the panel is open or the tab is hidden), and by "Refresh now". */
  onRefreshNow?: () => void;
}

export interface TimeRangePickerProps {
  /** `'full'` (the default) is the trigger with quick ranges, From and To; `variant="windows"` is the compact fixed set of windows. */
  variant?: 'full';
  /** The range: each end is relative grammar (`now-1h`, `now/d`) or an ISO instant; kept as given. */
  value: TimeRange;
  /** Called with the applied range. Relative ends stay relative. */
  onChange: (range: TimeRange) => void;
  /** Where times are read and shown: `'browser'` (the viewer's zone, the default), `'UTC'`, or an IANA id. */
  zone?: TimeZoneChoice;
  /** Called with the zone applied from the panel. Without it the panel has no zone choice. */
  onZoneChange?: (zone: TimeZoneChoice) => void;
  /** The quick ranges: `'observability'` (Last 5 minutes … This month so far) or your own list. */
  quickRanges?: 'observability' | QuickRange[];
  /** Auto-refresh: an interval menu and a "Refresh now" button. */
  refresh?: TimeRangeRefresh;
  /** Shows Earlier and Later (half the span) and Zoom out (twice the span). */
  step?: boolean;
  /** The longest range allowed (`{ days: 30 }`); longer quick ranges are disabled with the reason. */
  maxSpan?: { days: number };
  /** The oldest start allowed, as relative grammar (`'now-90d'`): what the backend keeps. */
  minFrom?: string;
  /** An exact range may end in the future (schedules, forecasts). Off by default. */
  allowFuture?: boolean;
  /** A BCP 47 locale for the times shown. Defaults to the page's. */
  locale?: string;
  disabled?: boolean;
  className?: string;
}

export interface TimeWindowPickerProps {
  /** The compact form: a fixed set of windows ending now, for small views. */
  variant: 'windows';
  /** The window: `'15m'`, `'1h'`, `'24h'`, `'7d'`. */
  value: string;
  /** The windows offered, in order. Four or fewer are a segmented control, more a list. */
  options: string[];
  onChange: (value: string) => void;
  /** The control's name. Defaults to "Time window". */
  label?: string;
  className?: string;
}

const REFRESH_OPTIONS = ['5s', '10s', '30s', '1m', '5m', '15m', '1h'];
const RECENT_MAX = 4;

/** `TimeRangePicker`, or its compact `variant="windows"`. */
export function TimeRangePicker(props: TimeRangePickerProps | TimeWindowPickerProps) {
  return props.variant === 'windows' ? <TimeWindows {...props} /> : <FullPicker {...props} />;
}

/** The zone as people read it: "Browser time (Europe/Madrid)", "UTC", "Asia/Tokyo". */
export function zoneWords(choice: TimeZoneChoice | undefined): string {
  if (!choice || choice === 'browser') return `Browser time (${viewerZone()})`;
  return zoneOf(choice);
}

function intervalMs(v: string): number {
  const m = /^(\d+)([smh])$/.exec(v);
  return m ? Number(m[1]) * { s: 1000, m: 60_000, h: 3_600_000 }[m[2] as 's' | 'm' | 'h'] : 0;
}
const refreshWords = (v: string) => (v === 'off' ? 'off' : `every ${v}`);

function FullPicker({
  value, onChange, zone = 'browser', onZoneChange, quickRanges = 'observability', refresh, step, maxSpan, minFrom, allowFuture,
  locale, disabled, className = '',
}: TimeRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<TimeRange[]>([]);
  const quick = quickRanges === 'observability' ? OBSERVABILITY_RANGES : quickRanges;
  const resolved = resolveRange(value, { zone, locale, quickRanges: quick });
  const words = resolved?.words ?? 'Invalid range';
  const zoneId = zoneOf(zone);
  const zoneShown = zone === 'browser' ? zoneId : zoneWords(zone);
  // Label in name: the name starts with the words the button shows; "Time range" is its description.
  const triggerName = `${words} ${zoneShown}${zone === 'browser' ? ', browser time' : ''}`;
  const aboutId = useId();

  // Auto-refresh, paused while the panel is open and while the tab is hidden.
  const refreshNow = useRef(refresh?.onRefreshNow);
  refreshNow.current = refresh?.onRefreshNow;
  const every = refresh ? intervalMs(refresh.value) : 0;
  useEffect(() => {
    if (!every || open) return undefined;
    const id = setInterval(() => { if (!document.hidden) refreshNow.current?.(); }, every);
    return () => clearInterval(id);
  }, [every, open]);

  const limits = { maxSpan, minFrom, allowFuture };
  const apply = (r: TimeRange, z: TimeZoneChoice) => {
    if (r.from !== value.from || r.to !== value.to) onChange(r);
    if (z !== zone) onZoneChange?.(z);
    if (!quick.some((q) => q.from === r.from && q.to === r.to)) {
      setRecent((xs) => [r, ...xs.filter((x) => x.from !== r.from || x.to !== r.to)].slice(0, RECENT_MAX));
    }
  };
  const now = () => new Date();
  const later = shiftRange(value, 1, { zone, allowFuture });
  const atNow = !allowFuture && (value.to.trim() === 'now' || (later !== null && later.from === value.from));

  return (
    <div className={`s-date-trp ${className}`.trim()}>
      {step && (
        <>
          <Tooltip content="Earlier" describe={false}>
            <Button size="icon-sm" variant="ghost" aria-label="Earlier" disabled={disabled || !resolved} onClick={() => { const r = shiftRange(value, -1, { zone, now: now() }); if (r) onChange(r); }}>
              <ChevronLeft aria-hidden className="s-date-icon" />
            </Button>
          </Tooltip>
          <Tooltip content="Later" describe={false}>
            <Button size="icon-sm" variant="ghost" aria-label="Later" disabled={disabled || !resolved || atNow} onClick={() => { const r = shiftRange(value, 1, { zone, allowFuture, now: now() }); if (r) onChange(r); }}>
              <ChevronRight aria-hidden className="s-date-icon" />
            </Button>
          </Tooltip>
        </>
      )}
      <Popover
        open={open}
        onOpenChange={setOpen}
        title="Time range"
        align="end"
        panelClassName="s-date-popover s-date-trp-popover"
        trigger={(t) => (
          <button
            ref={t.ref}
            id={t.id}
            type="button"
            className="s-date-trp-trigger"
            aria-label={triggerName}
            aria-describedby={aboutId}
            aria-haspopup={t['aria-haspopup']}
            aria-expanded={t['aria-expanded']}
            aria-controls={t['aria-controls']}
            disabled={disabled}
            onClick={t.onClick}
          >
            <Clock aria-hidden className="s-date-icon" />
            <span className="s-date-trp-words">{words}</span>
            {/* A real space: axe and voice control read the spans' text run together without it. */}
            {' '}
            <span className="s-date-trp-zone">{zoneShown}</span>
            <span id={aboutId} className="s-date-trp-said" aria-hidden="true">Time range</span>
          </button>
        )}
      >
        {(close) => (
          <Panel
            value={value}
            zone={zone}
            zoneChoice={!!onZoneChange}
            quick={quick}
            recent={recent}
            limits={limits}
            locale={locale}
            onApply={(r, z) => { apply(r, z); close(); }}
          />
        )}
      </Popover>
      {step && (
        <Tooltip content="Zoom out" describe={false}>
          <Button size="icon-sm" variant="ghost" aria-label="Zoom out" disabled={disabled || !resolved} onClick={() => { const r = zoomOut(value, { zone, allowFuture, now: now() }); if (r) onChange(r); }}>
            <ZoomOut aria-hidden className="s-date-icon" />
          </Button>
        </Tooltip>
      )}
      {refresh?.onRefreshNow && (
        <Tooltip content="Refresh now" describe={false}>
          <Button size="icon-sm" variant="ghost" aria-label="Refresh now" disabled={disabled} onClick={() => refresh.onRefreshNow?.()}>
            <RefreshCw aria-hidden className="s-date-icon" />
          </Button>
        </Tooltip>
      )}
      {refresh && (
        <Menu
          label={refresh.value === 'off' ? 'Off' : refresh.value}
          aria-label={`Auto-refresh: ${refreshWords(refresh.value)}`}
          size="sm"
          variant="ghost"
          align="end"
          disabled={disabled}
          panelClassName="s-date-trp-menu"
          items={['off', ...(refresh.options ?? REFRESH_OPTIONS)].map((v) => ({
            label: v === 'off' ? 'Off' : `Every ${windowWords(v)}`,
            onSelect: () => refresh.onChange(v),
          }))}
        />
      )}
    </div>
  );
}

/** A stored end as the text in its field: grammar as written, an instant as a wall time in the zone. */
export function timeText(expr: string, zone: TimeZoneChoice): string {
  const t = expr.trim();
  if (!t || isRelative(t)) return t;
  const z = resolveTime(t, false, { zone });
  if (!z) return t;
  const w = toCalendarDateTime(z);
  const p = (n: number) => String(n).padStart(2, '0');
  const date = `${w.year}-${p(w.month)}-${p(w.day)}`;
  const startOfDay = w.hour === 0 && w.minute === 0 && w.second === 0 && w.millisecond === 0;
  const endOfDay = w.hour === 23 && w.minute === 59 && w.second === 59 && w.millisecond === 999;
  if (startOfDay || endOfDay) return date;
  return `${date} ${p(w.hour)}:${p(w.minute)}${w.second ? `:${p(w.second)}` : ''}`;
}

interface Limits { maxSpan?: { days: number }; minFrom?: string; allowFuture?: boolean }

/**
 * The open panel. It is mounted only while open, so its drafts start from the
 * applied value each time and Escape (which unmounts it) discards them.
 */
function Panel({ value, zone, zoneChoice, quick, recent, limits, locale, onApply }: {
  value: TimeRange; zone: TimeZoneChoice; zoneChoice: boolean; quick: QuickRange[]; recent: TimeRange[];
  limits: Limits; locale?: string; onApply: (r: TimeRange, z: TimeZoneChoice) => void;
}) {
  const id = useId();
  const [zoneDraft, setZoneDraft] = useState<TimeZoneChoice>(zone);
  const [fromText, setFromText] = useState(() => timeText(value.from, zone));
  const [toText, setToText] = useState(() => timeText(value.to, zone));
  const [filter, setFilter] = useState('');
  // "Now" moves while the panel is open, so relative ends re-evaluate; not while an exact time is being typed.
  const [now, setNow] = useState(() => new Date());
  const editing = useRef(false);
  useEffect(() => {
    const t = setInterval(() => { if (!editing.current) setNow(new Date()); }, 15_000);
    return () => clearInterval(t);
  }, []);

  const opts = { zone: zoneDraft, now, locale };
  // An end whose text is untouched keeps its stored form (an instant redrawn in another zone is the same instant).
  const from = fromText === timeText(value.from, zoneDraft) ? { value: value.from } : normalizeTimeInput(fromText, false, opts);
  const to = toText === timeText(value.to, zoneDraft) ? { value: value.to } : normalizeTimeInput(toText, true, opts);
  const draft: TimeRange | null = 'value' in from && 'value' in to ? { from: from.value, to: to.value } : null;
  const problem = 'error' in from ? `From: ${from.error}` : 'error' in to ? `To: ${to.error}` : rangeProblem(draft!, { ...opts, ...limits });
  const s = 'value' in from ? resolveTime(from.value, false, opts) : null;
  const e = 'value' in to ? resolveTime(to.value, true, opts) : null;
  const zid = zoneOf(zoneDraft);
  const crosses = !!(s && e && s.offset !== e.offset);
  const said = (z: ZonedDateTime | null, err: string | undefined) => (z ? `${formatInstant(z, locale, crosses)} ${zid}` : err ?? '');

  // The last instants that resolved, so the exact fields do not empty while a text is mid-edit.
  const lastStart = useRef('');
  const lastEnd = useRef('');
  if (s) lastStart.current = toIsoZoned(s);
  if (e) lastEnd.current = toIsoZoned(e);

  const setZone = (z: TimeZoneChoice) => {
    // Exact instants stay the same instants; their text is redrawn in the new zone.
    if ('value' in from && !isRelative(from.value)) setFromText(timeText(from.value, z));
    if ('value' in to && !isRelative(to.value)) setToText(timeText(to.value, z));
    setZoneDraft(z);
  };
  const applyDraft = () => { if (draft && !problem) onApply(draft, zoneDraft); };
  const onFieldKey = (ev: KeyboardEvent<HTMLInputElement>) => {
    if (ev.key === 'Enter') { ev.preventDefault(); applyDraft(); }
  };

  // Quick ranges, filtered; typing a window ("15m", "3 hours") offers it.
  const items = useMemo(() => {
    const f = filter.trim().toLowerCase();
    const list = f ? quick.filter((q) => q.label.toLowerCase().includes(f)) : quick;
    const typed = f ? normalizeTimeInput(filter, false) : null;
    const typedValue = typed && 'value' in typed ? typed.value : '';
    const m = /^now-(\d+)([smhdwMQy])$/.exec(typedValue);
    const extra = m && !list.some((q) => q.from === typedValue && q.to === 'now')
      ? [{ label: `Last ${unitWords(Number(m[1]), m[2] as TimeUnit)}`, from: m[0], to: 'now' }] : [];
    return [...extra, ...list].map((q) => ({ ...q, reason: rangeProblem(q, { ...opts, ...limits }), selected: q.from === value.from && q.to === value.to }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, quick, value.from, value.to, zoneDraft, now, limits.maxSpan?.days, limits.minFrom, limits.allowFuture]);
  const firstSelected = items.findIndex((x) => x.selected);
  const [active, setActive] = useState(firstSelected >= 0 ? firstSelected : 0);
  const at = Math.min(active, Math.max(items.length - 1, 0));
  const pick = (i: number) => { const q = items[i]; if (q && !q.reason) onApply({ from: q.from, to: q.to }, zoneDraft); };
  const onFilterKey = (ev: KeyboardEvent<HTMLInputElement>) => {
    const last = items.length - 1;
    const next = ev.key === 'ArrowDown' ? Math.min(at + 1, last) : ev.key === 'ArrowUp' ? Math.max(at - 1, 0) : null;
    if (next !== null) { ev.preventDefault(); setActive(next); return; }
    if (ev.key === 'Enter') { ev.preventDefault(); pick(at); }
  };

  const recentItems = recent.map((r) => ({ r, words: resolveRange(r, { ...opts, quickRanges: quick })?.words })).filter((x) => x.words);
  const calValue = { start: s ? toIsoDate(s) : '', end: e ? toIsoDate(e) : '' };
  const rounds = !!draft && /\//.test(`${draft.from}${draft.to}`);
  const zoneSeg = zoneDraft === 'browser' ? 'browser' : zoneDraft === 'UTC' ? 'UTC' : 'other';

  return (
    <div className="s-date-trp-panel">
      <div className="s-date-trp-quick">
        <input
          type="text"
          role="combobox"
          aria-label="Filter quick ranges"
          aria-expanded="true"
          aria-controls={`${id}-quick`}
          aria-autocomplete="list"
          aria-activedescendant={items.length ? `${id}-q${at}` : undefined}
          placeholder="Search, or type 15m"
          value={filter}
          onChange={(ev) => { setFilter(ev.target.value); setActive(0); }}
          onKeyDown={onFilterKey}
          data-autofocus=""
          className="s-date-trp-text s-date-trp-filter"
        />
        <ul id={`${id}-quick`} role="listbox" aria-label="Quick ranges" className="s-date-presets s-date-trp-list">
          {items.map((q, i) => (
            <li
              key={`${q.from}~${q.to}`}
              id={`${id}-q${i}`}
              role="option"
              aria-selected={q.selected}
              aria-disabled={q.reason ? true : undefined}
              aria-describedby={q.reason ? `${id}-q${i}-why` : undefined}
              data-active={i === at || undefined}
              className="s-date-preset"
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => { setActive(i); pick(i); }}
            >
              <span>{q.label}</span>
              {q.reason && <span id={`${id}-q${i}-why`} className="s-date-preset-why">{q.reason}</span>}
            </li>
          ))}
          {!items.length && <li role="presentation" className="s-date-trp-empty">No quick range matches</li>}
        </ul>
      </div>
      <div className="s-date-trp-exact">
        {(['from', 'to'] as const).map((side) => {
          const isFrom = side === 'from';
          const text = isFrom ? fromText : toText;
          const n = isFrom ? from : to;
          const z = isFrom ? s : e;
          const label = isFrom ? 'From' : 'To';
          return (
            <div key={side} className="s-date-trp-row">
              <label htmlFor={`${id}-${side}`} className="s-date-trp-label">{label}</label>
              <input
                id={`${id}-${side}`}
                type="text"
                value={text}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={'error' in n || undefined}
                aria-describedby={`${id}-hint ${id}-${side}-said`}
                onChange={(ev) => (isFrom ? setFromText : setToText)(ev.target.value)}
                onKeyDown={onFieldKey}
                className="s-date-trp-text"
              />
              <span id={`${id}-${side}-said`} aria-live="polite" className="s-date-trp-said">{`${label}: ${said(z, 'error' in n ? n.error : undefined)}`}</span>
              <div onFocus={() => { editing.current = true; }} onBlur={() => { editing.current = false; }}>
                <DateInput
                  aria-label={isFrom ? 'From, exact' : 'To, exact'}
                  granularity="minute"
                  timeZone={zid}
                  calendar={false}
                  locale={locale}
                  value={isFrom ? lastStart.current : lastEnd.current}
                  onChange={(iso) => { if (iso) (isFrom ? setFromText : setToText)(timeText(iso, zoneDraft)); }}
                />
              </div>
            </div>
          );
        })}
        <p id={`${id}-hint`} className="s-date-trp-hint">now-6h, now/d, 15m, yesterday, or <span className="s-date-trp-nowrap">YYYY-MM-DD HH:mm</span></p>
        {crosses && s && e && (
          <p className="s-date-note">{`The range crosses a clock change: ${offsetWords(s, locale)} to ${offsetWords(e, locale)}.`}</p>
        )}
        {zoneChoice && (
          <div className="s-date-trp-zones">
            <p id={`${id}-zone`} className="s-date-trp-label">Time zone</p>
            <SegmentedControl
              labelledBy={`${id}-zone`}
              value={zoneSeg}
              onChange={(v) => setZone(v === 'other' ? (zoneSeg === 'other' ? zoneDraft : viewerZone()) : v)}
              segments={[{ value: 'browser', label: 'Browser' }, { value: 'UTC', label: 'UTC' }, { value: 'other', label: 'Other' }]}
            />
            {zoneSeg === 'other' && <TimeZoneSelect aria-label="Time zone" value={zid} onChange={(z) => setZone(z)} />}
          </div>
        )}
        {rounds && <p className="s-date-note">{`Days, weeks and months start at midnight in ${zid}; another zone moves this range.`}</p>}
        <div className="s-date-trp-apply">
          {problem && <span id={`${id}-why`} className="s-date-trp-why">{problem}</span>}
          <Button variant="primary" size="sm" disabled={!!problem} aria-describedby={problem ? `${id}-why` : undefined} onClick={applyDraft}>
            Apply time range
          </Button>
        </div>
      </div>
      <div className="s-date-trp-side">
        <RangeCalendar
          label="Pick days"
          months={1}
          value={calValue}
          onChange={(r) => { setFromText(r.start); setToText(r.end); }}
          maxSpanDays={limits.maxSpan?.days}
          autoFocus={false}
        />
        {recentItems.length > 0 && (
          <div className="s-date-trp-recent">
            <p id={`${id}-recent`} className="s-date-trp-label">Recent</p>
            <ul aria-labelledby={`${id}-recent`} className="s-date-trp-recents">
              {recentItems.map(({ r, words }) => (
                <li key={`${r.from}~${r.to}`}>
                  <button type="button" className="s-date-trp-recentitem" onClick={() => onApply(r, zoneDraft)}>{words}</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

/** The offset as the range's words write it ("GMT+1", "GMT+10:30"). */
function offsetWords(z: ZonedDateTime, locale?: string): string {
  const part = new Intl.DateTimeFormat(locale, { timeZone: z.timeZone, timeZoneName: 'shortOffset' }).formatToParts(z.toDate()).find((p) => p.type === 'timeZoneName');
  return part?.value ?? '';
}

function TimeWindows({ value, options, onChange, label = 'Time window', className = '' }: TimeWindowPickerProps) {
  if (options.length <= 4) {
    return (
      <div className={`s-date-trp-windows ${className}`.trim()}>
        <SegmentedControl label={label} value={value} onChange={onChange} segments={options.map((w) => ({ value: w, label: windowWords(w) }))} />
      </div>
    );
  }
  return (
    <div className={`s-date-trp-windows ${className}`.trim()}>
      <Listbox ariaLabel={label} value={value} onChange={onChange} options={options.map((w) => ({ value: w, label: `Last ${windowWords(w)}` }))} />
    </div>
  );
}
