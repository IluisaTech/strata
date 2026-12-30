/**
 * `LogView` — one log reader for every surface (run logs, CI logs, an app's
 * logs), in place of a `<pre>` per surface:
 *
 *  - **two modes.** `live` follows the tail (an SSE stream the caller holds),
 *    with "Jump to latest" when the reader scrolls
 *    up; otherwise it is a range (the last hour, a chosen window) the caller
 *    has read. `modes` draws the caller's choice of modes as one control.
 *  - **the first error, pinned** above the lines, with Show to scroll to it.
 *  - **filters:** a level (All levels · Errors · Warnings), a search box that
 *    takes text, `/regex/` or `key:value` for a facet, and facet chips (a
 *    replica, a container) when the lines carry facets.
 *
 * It is a drawing: the caller owns the reading (seed, stream, range query)
 * and hands in `LogLine`s; `parseLogText` turns a stream's text into them. Lines sit on the terminal surface (dark in both themes).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, Search } from 'lucide-react';
import { Button } from './Button';
import { Input } from './Field';
import { SegmentedControl, type Segment } from './SegmentedControl';
import { ToggleChips } from './ToggleChips';
import { StatusTag } from './StatusTag';
import { ErrorState } from './ErrorState';
import {
  filterLogLines, firstErrorLine, levelOf, parseLogQuery, type LevelFilter, type LogLine,
} from './logModel';

export interface LogFacet {
  /** The key lines carry in `facets` and the search box takes: `replica`. */
  key: string;
  /** "Replica". */
  label: string;
  values: { value: string; label: string }[];
}

const LEVELS: Segment<LevelFilter>[] = [
  { value: 'all', label: 'All levels' },
  { value: 'error', label: 'Errors' },
  { value: 'warn', label: 'Warnings' },
];

/** The least time between two live-mode summaries a screen reader hears. */
export const ANNOUNCE_EVERY_MS = 5000;

function clock(ms: number): string {
  const d = new Date(ms);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
}

// A tint and a glyph in the gutter, not a colour on the text: the terminal surface is dark in both
// themes, and the tone inks are tuned for the page, not for it.
/** The pinned line, lifted a step off the terminal surface. */
const PINNED_LINE = { background: 'color-mix(in srgb, var(--fg-console) 10%, transparent)' };

const LINE_LOOK: Record<string, string> = {
  error: "relative bg-[color-mix(in_srgb,var(--tone-danger-fg)_22%,transparent)] before:absolute before:left-1 before:font-bold before:content-['E']",
  warn: "relative bg-[color-mix(in_srgb,var(--tone-warning-fg)_18%,transparent)] before:absolute before:left-1 before:font-bold before:content-['W']",
  info: '',
};

export function LogView<M extends string = string>({
  lines, label = 'Logs', live = false, streaming, modes, mode, onModeChange, facets = [], initialFacets,
  pinned, actions, loading = false, error, onRetry, empty, limit = 2000, className = '', picked, onPickLine, announce = 'summary',
}: {
  /** Every line held so far, oldest first. The view filters them and draws at most the last `limit`. */
  lines: LogLine[];
  /** The region's name: "Logs for replica 2". */
  label?: string;
  /** Follow the tail: new lines scroll into view while the reader is at the bottom. */
  live?: boolean;
  /**
   * What a screen reader hears as lines arrive in live mode. `summary`
   * (default): a polite note at most every 5 seconds ("3 new lines, 1 error.
   * Latest: …"), so a busy stream does not drown out everything else. `lines`:
   * every appended line is read (the region is `aria-live="polite"`), for a
   * quiet stream. `off`: nothing is announced. A range (not live) announces
   * nothing.
   */
  announce?: 'summary' | 'lines' | 'off';
  /** In live mode, whether the stream is open (Live) or being reopened (Reconnecting). */
  streaming?: boolean;
  /** The caller's modes: Live · Last hour · Range…. */
  modes?: Segment<M>[];
  /** The selected mode, controlled. The mode control shows only with `modes`, `mode` and `onModeChange` all set. */
  mode?: M;
  /** Called with the mode the reader picks; the caller switches what it streams or reads. */
  onModeChange?: (m: M) => void;
  /** Facet chips: a replica, a container. Lines carry the values in `facets`. */
  facets?: LogFacet[];
  /**
   * Chips on at first render: `{ replica: 'web-2' }` when the view opens from
   * one replica. Read once; the reader changes them after that.
   */
  initialFacets?: Record<string, string>;
  /** The pinned line. Default: the first error. `null` pins nothing. */
  pinned?: LogLine | null;
  /** After the lines: Open in Logs, Download. */
  actions?: ReactNode;
  /** The first read is in flight: the region says "Loading…" in place of the lines. Default `false`. */
  loading?: boolean;
  /** The read failed: the thrown value (error contract). */
  error?: unknown;
  /** Called by the Retry button shown with `error`. */
  onRetry?: () => void;
  /** What to say when there are no lines yet. */
  empty?: ReactNode;
  /** Draw at most the last this-many matching lines. */
  limit?: number;
  className?: string;
  /**
   * The id of the line the reader picked (or a link opened at). It is
   * highlighted and scrolled into view once, when it first appears.
   */
  picked?: string | null;
  /**
   * Makes lines pickable: each line's time becomes a button that calls this
   * with the line. The caller acts on the pick (copy a link, ask about it)
   * and passes the id back as `picked`.
   */
  onPickLine?: (line: LogLine) => void;
}) {
  const [q, setQ] = useState('');
  const [level, setLevel] = useState<LevelFilter>('all');
  const [chips, setChips] = useState<Record<string, string[]>>(
    () => Object.fromEntries(Object.entries(initialFacets ?? {}).map(([k, v]) => [k, [v]])),
  );
  const [atBottom, setAtBottom] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);

  const keys = useMemo(() => facets.map((f) => f.key), [facets]);
  const query = useMemo(() => parseLogQuery(q, keys), [q, keys]);
  const matched = useMemo(
    () => (query.invalid ? lines : filterLogLines(lines, { level, query, chips })),
    [lines, level, query, chips],
  );
  const shown = matched.length > limit ? matched.slice(matched.length - limit) : matched;
  const pin = pinned === undefined ? firstErrorLine(lines) : pinned ?? undefined;
  const hasTs = useMemo(() => lines.some((l) => l.ts != null), [lines]);

  // Follow the tail while live and the reader has not scrolled up.
  useEffect(() => {
    const el = scroller.current;
    if (live && atBottom && el) el.scrollTop = el.scrollHeight;
  }, [shown.length, live, atBottom]);

  // Live mode, `announce="summary"`: a polite note of what arrived, at most once per interval.
  const [note, setNote] = useState('');
  const heard = useRef({ count: lines.length, at: 0, timer: 0 as ReturnType<typeof setTimeout> | 0 });
  const latest = useRef(lines);
  latest.current = lines;
  useEffect(() => {
    const h = heard.current;
    if (!live || announce !== 'summary') { h.count = lines.length; return; }
    if (lines.length < h.count) h.count = lines.length; // a new read replaced the lines
    if (lines.length === h.count || h.timer) return;
    const say = () => {
      h.timer = 0;
      const all = latest.current;
      const fresh = all.slice(h.count);
      h.count = all.length;
      h.at = Date.now();
      if (!fresh.length) return;
      const errors = fresh.filter((l) => levelOf(l) === 'error').length;
      const last = fresh[fresh.length - 1].text.slice(0, 160);
      setNote(`${fresh.length} new ${fresh.length === 1 ? 'line' : 'lines'}${errors ? `, ${errors} ${errors === 1 ? 'error' : 'errors'}` : ''}. Latest: ${last}`);
    };
    const wait = h.at + ANNOUNCE_EVERY_MS - Date.now();
    if (wait <= 0) say(); else h.timer = setTimeout(say, wait);
  }, [lines.length, live, announce]);
  useEffect(() => () => { if (heard.current.timer) clearTimeout(heard.current.timer); }, []);

  // Scroll a picked line into view once, when it first arrives (a line link opens here).
  const scrolledTo = useRef<string | null>(null);
  const pickedShown = !!picked && shown.some((l) => l.id === picked);
  useEffect(() => {
    if (!picked || !pickedShown || scrolledTo.current === picked) return;
    scrolledTo.current = picked;
    // No CSS.escape in every runtime (jsdom): match the attribute by value instead.
    const el = Array.from(scroller.current?.querySelectorAll<HTMLElement>('[data-line-id]') ?? []).find((n) => n.dataset.lineId === picked);
    el?.scrollIntoView?.({ block: 'center' });
    setAtBottom(false);
  }, [picked, pickedShown]);

  const toLatest = () => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
    setAtBottom(true);
  };
  const showPinned = () => {
    if (!pin) return;
    setQ('');
    setLevel('all');
    setChips({});
    requestAnimationFrame(() => {
      const el = scroller.current?.querySelector<HTMLElement>(`[data-line-id="${CSS.escape(pin.id)}"]`);
      el?.scrollIntoView({ block: 'center' });
      setAtBottom(false);
    });
  };

  const filtered = matched.length !== lines.length;
  const count = `${filtered ? `${matched.length.toLocaleString()} of ` : ''}${lines.length.toLocaleString()} ${lines.length === 1 ? 'line' : 'lines'}`;

  return (
    <div data-log-view className={`grid min-w-0 gap-2 ${className}`}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {modes && mode !== undefined && onModeChange && (
          <SegmentedControl label="Log mode" value={mode} onChange={onModeChange} segments={modes} />
        )}
        <div className="min-w-0 flex-[1_1_14rem] sm:max-w-sm">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search the logs"
            aria-invalid={query.invalid ? true : undefined}
            placeholder={keys[0] ? `Search text, /regex/ or ${keys[0]}:…` : 'Search text or /regex/'}
            prefix={<Search className="h-3.5 w-3.5" />}
            spellCheck={false}
          />
        </div>
        <SegmentedControl label="Level" value={level} onChange={setLevel} segments={LEVELS} />
        {live && streaming !== undefined && (
          streaming
            ? <StatusTag state="running" label="Live" spinning />
            : <StatusTag state="pending" label="Reconnecting" />
        )}
      </div>
      {query.invalid && <p role="alert" className="text-xs text-danger">{query.invalid}</p>}
      {facets.map((f) => (
        <ToggleChips
          key={f.key}
          label={f.label}
          options={f.values}
          value={chips[f.key] ?? []}
          onChange={(v) => setChips((c) => ({ ...c, [f.key]: v }))}
        />
      ))}

      {pin && (
        <div data-log-pinned className="flex min-w-0 items-start gap-2 rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-xs text-danger">
          <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <span className="font-medium">First error</span>
            {pin.ts != null && <span className="tabular-nums"> · {clock(pin.ts)}</span>}
            {pin.facets && Object.values(pin.facets).length > 0 && <span> · {Object.entries(pin.facets).map(([k, v]) => `${k} ${v}`).join(' · ')}</span>}
            <span className="mt-0.5 block font-mono text-ink">{pin.text}</span>
          </p>
          <Button variant="ghost" size="sm" onClick={showPinned}>Show</Button>
        </div>
      )}

      {error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : (
        <div className="relative min-w-0">
          <div
            ref={scroller}
            role="log"
            aria-label={label}
            // A log region is polite by default; a busy one is summarised instead (`announce`).
            aria-live={live && announce === 'lines' ? 'polite' : 'off'}
            aria-busy={loading || undefined}
            tabIndex={0}
            onScroll={(e) => {
              const el = e.currentTarget;
              setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 16);
            }}
            data-log-body
            className="max-h-[28rem] min-w-0 overflow-auto rounded-md bg-console py-2 font-mono text-xs leading-relaxed text-console-fg focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            {shown.length === 0 ? (
              <p className="px-3 py-3 font-sans text-console-dim">
                {loading ? 'Loading…' : lines.length > 0 ? 'No lines match these filters.' : empty ?? (live ? 'Waiting for output.' : 'No lines in this range.')}
              </p>
            ) : (
              <ol className="m-0 list-none p-0">
                {matched.length > shown.length && (
                  <li className="px-3 pb-1 font-sans text-console-dim">Showing the last {shown.length.toLocaleString()} of {matched.length.toLocaleString()} matching lines.</li>
                )}
                {shown.map((ln) => {
                  const lv = levelOf(ln);
                  return (
                    <li key={ln.id} data-line-id={ln.id} data-level={lv} data-picked={picked === ln.id || undefined} className={`flex gap-3 px-3 ${LINE_LOOK[lv]}`} style={pin?.id === ln.id || picked === ln.id ? PINNED_LINE : undefined}>
                      {hasTs && (onPickLine && ln.ts != null
                        ? <button type="button" onClick={() => onPickLine(ln)} aria-pressed={picked === ln.id} aria-label={`Pick the line at ${clock(ln.ts)}`} className="w-16 shrink-0 select-none text-left tabular-nums text-console-dim underline-offset-2 hover:text-console-fg hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">{clock(ln.ts)}</button>
                        : <span className="w-16 shrink-0 select-none tabular-nums text-console-dim">{ln.ts != null ? clock(ln.ts) : ''}</span>)}
                      <span className={`min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]`}>
                        {lv !== 'info' && <span className="sr-only">{lv === 'error' ? 'Error: ' : 'Warning: '}</span>}
                        {ln.text || ' '}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
          {live && !atBottom && shown.length > 0 && (
            <Button size="sm" onClick={toLatest} icon={<ArrowDown className="h-3.5 w-3.5" aria-hidden />} className="absolute bottom-2 right-3">
              Jump to latest
            </Button>
          )}
        </div>
      )}

      {live && announce === 'summary' && <p role="status" className="sr-only" data-log-announce>{note}</p>}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span className="text-xs tabular-nums text-ink-muted">{live ? `Following · ${count}` : count}</span>
        {actions && <span className="flex flex-wrap items-center gap-2">{actions}</span>}
      </div>
    </div>
  );
}
