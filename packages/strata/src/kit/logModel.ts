/**
 * The pure half of `LogView`: parsing a log's text into
 * lines, the level of a line, the search box's little language and the
 * filter. No React, so every rule here is unit-tested on its own.
 */

export type LogLevel = 'error' | 'warn' | 'info';

export interface LogLine {
  /** Stable within one log: an index or the server's cursor. */
  id: string;
  /** Milliseconds since the epoch, when the line carries a time. */
  ts?: number | null;
  /** The line without its time stamp. */
  text: string;
  /** The server's level when it sends one; otherwise read from the text. */
  level?: LogLevel;
  /** What the line can be filtered by: `{ replica: '2', container: 'api' }`. */
  facets?: Record<string, string>;
}

/** An ISO-8601 instant at the head of a line (a service's log, a CI job's). */
export const LOG_LINE_TS = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\s+(.*)$/;

const ERROR_WORDS = /\b(error|err|fatal|fail(?:ed|ure)?|panic|exception|traceback|oomkilled)\b/i;
const WARN_WORDS = /\b(warn(?:ing)?)\b/i;

/**
 * Raw log text (as a log stream delivers it) as lines: the leading ISO
 * time is lifted into `ts`; a line without one keeps its text whole. A
 * trailing newline makes no empty last line.
 */
export function parseLogText(text: string, facetsOf?: (line: string) => Record<string, string> | undefined): LogLine[] {
  if (!text) return [];
  const raw = text.endsWith('\n') ? text.slice(0, -1) : text;
  return raw.split('\n').map((line, i) => {
    const m = LOG_LINE_TS.exec(line);
    const ms = m ? Date.parse(m[1]) : NaN;
    const body = m && Number.isFinite(ms) ? m[2] : line;
    return { id: String(i), ts: Number.isFinite(ms) ? ms : null, text: body, facets: facetsOf?.(body) };
  });
}

/** The line's level: the server's, else read from the words in it. */
export function levelOf(line: Pick<LogLine, 'level' | 'text'>): LogLevel {
  if (line.level) return line.level;
  if (ERROR_WORDS.test(line.text)) return 'error';
  if (WARN_WORDS.test(line.text)) return 'warn';
  return 'info';
}

export interface LogQuery {
  /** Plain words, matched case-insensitively. */
  text: string;
  /** From `/pattern/flags`. */
  regex?: RegExp;
  /** From `key:value` words whose key is a known facet. */
  facets: Record<string, string>;
  /** Why the pattern could not be read, in a sentence. */
  invalid?: string;
}

/**
 * The search box: `/regex/flags` is a pattern, `key:value` (for a known facet
 * key) narrows by a facet, anything else is text.
 */
export function parseLogQuery(q: string, facetKeys: string[] = []): LogQuery {
  const s = q.trim();
  const out: LogQuery = { text: '', facets: {} };
  if (!s) return out;
  const re = /^\/(.+)\/([a-z]*)$/.exec(s);
  if (re) {
    try {
      // Stateful flags (g, y) would make `test` skip lines; case is ignored as in plain text.
      const flags = re[2].replace(/[gy]/g, '');
      out.regex = new RegExp(re[1], flags.includes('i') ? flags : `${flags}i`);
    } catch {
      out.invalid = 'That pattern is not a valid regular expression.';
    }
    return out;
  }
  const words: string[] = [];
  for (const w of s.split(/\s+/)) {
    const m = /^([a-z][\w-]*):(.+)$/i.exec(w);
    if (m && facetKeys.includes(m[1].toLowerCase())) out.facets[m[1].toLowerCase()] = m[2];
    else words.push(w);
  }
  out.text = words.join(' ');
  return out;
}

export type LevelFilter = 'all' | 'error' | 'warn';

/**
 * The lines that pass: the level (`warn` keeps errors too), the query, and
 * the facet chips (any of the chosen values per facet; none chosen = all).
 */
export function filterLogLines(
  lines: LogLine[],
  { level = 'all', query, chips = {} }: { level?: LevelFilter; query?: LogQuery; chips?: Record<string, string[]> },
): LogLine[] {
  const text = query?.text.toLowerCase() ?? '';
  const qFacets = Object.entries(query?.facets ?? {});
  const chipFacets = Object.entries(chips).filter(([, v]) => v.length > 0);
  if (level === 'all' && !text && !query?.regex && !qFacets.length && !chipFacets.length) return lines;
  return lines.filter((ln) => {
    const lv = levelOf(ln);
    if (level === 'error' && lv !== 'error') return false;
    if (level === 'warn' && lv === 'info') return false;
    if (text && !ln.text.toLowerCase().includes(text)) return false;
    if (query?.regex && !query.regex.test(ln.text)) return false;
    for (const [k, v] of qFacets) if (ln.facets?.[k] !== v) return false;
    for (const [k, vs] of chipFacets) if (!vs.includes(ln.facets?.[k] ?? '')) return false;
    return true;
  });
}

/** The first error in the log: the line `LogView` pins above the rest. */
export function firstErrorLine(lines: LogLine[]): LogLine | undefined {
  return lines.find((l) => levelOf(l) === 'error');
}
