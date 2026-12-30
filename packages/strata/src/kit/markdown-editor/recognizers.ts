/**
 * Recognisers: patterns the editor notices in the words (a date, a time, an address, an incident number) and
 * marks with a dotted underline, never changing the text. A click, Alt+Enter or the menu key on one opens its
 * actions, "Turn into chip" (a stable Markdown form, `[7 Nov](iluisa:date/YYYY-MM-DD)`) and "Ignore".
 * Opt in with `recognizers={[recognizers.date, …]}`; an app adds its own (`{ id: 'incident', match: /\bINC-\d+\b/ }`).
 *
 * Nothing here reaches a server: what is found goes to `onEntities` (debounced) and a chosen action to
 * `onRecognizerAction`; the app decides what either does.
 */
import { formatDate } from '../dates';

/** What a recogniser is judged against: the moment "Friday" is counted from, and where. */
export interface RecognizerContext {
  now: Date;
  /** An IANA zone ("Europe/London"); the viewer's by default. */
  timeZone: string;
  /** For words and chip labels; the browser's by default. */
  locale?: string;
}

/** One find in a run of text: offsets into that text, and the value it stands for (an ISO day for a date). */
export interface RecognizedMatch { from: number; to: number; value: string }

/** Something recognised in the document, as `onEntities` and the actions see it. */
export interface RecognizedEntity {
  /** Stable while the words stay (edits before or around it, and other people's, keep it). */
  id: string;
  /** The recogniser's id (`date`, `incident`). */
  kind: string;
  /** What it stands for (an ISO day `YYYY-MM-DD`, `14:30`, `INC-1234`). */
  value: string;
  /** The words as written. */
  text: string;
  /** Where the words are in the text as read (the comment anchors' offsets: blocks joined by a line break). */
  from: number;
  to: number;
  /** Already a chip (a date mention, or a link the recogniser's words are in). */
  chip: boolean;
}

/** One action in a recognised span's menu: chosen, it goes to `onRecognizerAction(id, entity)`. */
export interface RecognizerAction { id: string; label: string; tone?: 'danger' }

export interface Recognizer {
  id: string;
  /** What it is, in words ("date"): the start of what a screen reader hears. */
  label: string;
  /** A pattern (its first group, or the whole match, is the value) or a function over a run of text. */
  match: RegExp | ((text: string, ctx: RecognizerContext) => RecognizedMatch[]);
  /** Its value in words ("Friday 7 November"); the words as written by default. */
  describe?: (e: { value: string; text: string }, ctx: RecognizerContext) => string;
  /** The actions in its menu. */
  actions?: (e: RecognizedEntity) => RecognizerAction[];
  /**
   * Its chip: the words and the address a chip stores (an `iluisa:` mention address becomes a mention, any other
   * a link). Without it, the menu has no "Turn into chip". (A chip is Markdown, so it is words and an address,
   * not a React node: the document has to read the same everywhere it is shown.)
   */
  chip?: (e: RecognizedEntity, ctx: RecognizerContext) => { label: string; href: string } | null;
  /** A mention kind whose chips are this recogniser's (a date mention is a recognised date already). */
  chipKind?: string;
}

const viewerZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };

/** The context with its defaults filled in. */
export function recognizerContext(p: Partial<RecognizerContext> = {}): RecognizerContext {
  return { now: p.now ?? new Date(), timeZone: p.timeZone ?? viewerZone(), locale: p.locale };
}

/** Runs one recogniser over a run of text. A pattern is run globally; empty finds are skipped. */
export function runRecognizer(r: Recognizer, text: string, ctx: RecognizerContext): RecognizedMatch[] {
  if (typeof r.match === 'function') {
    return r.match(text, ctx).filter((m) => m.to > m.from && m.from >= 0 && m.to <= text.length);
  }
  const flags = r.match.flags.includes('g') ? r.match.flags : `${r.match.flags}g`;
  const re = new RegExp(r.match.source, flags);
  const out: RecognizedMatch[] = [];
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (!m[0]) { re.lastIndex++; continue; }
    out.push({ from: m.index, to: m.index + m[0].length, value: m[1] ?? m[0] });
  }
  return out;
}

// ---- dates ------------------------------------------------------------------------------------------------

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
// Words, then the day forms; one pattern, so the longest form at a place wins ("next Friday" over "Friday").
const DATE_RE = new RegExp([
  String.raw`\b(\d{4})-(\d{2})-(\d{2})\b`,
  String.raw`\b(\d{1,2})(?:st|nd|rd|th)?\s+${MONTH}\.?(?:,?\s+(\d{4}))?\b`,
  String.raw`\b${MONTH}\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b`,
  String.raw`\b(?:(next|this)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b`,
  String.raw`\b(today|tomorrow|yesterday)\b`,
].join('|'), 'gi');

// Words that make a weekday a recurrence, just before it.
const RECUR_BEFORE = /\b(?:every|each)(?:\s+(?:other|second|third|fourth))?\s+$/i;

/** Today's calendar day where the viewer is. */
function todayIn(ctx: RecognizerContext): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: ctx.timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(ctx.now);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: n('year'), m: n('month'), d: n('day') };
}
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const iso = (t: Date) => t.toISOString().slice(0, 10);
const valid = (y: number, m: number, d: number) => { const t = utc(y, m, d); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
const monthOf = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1;
const addDays = (t: Date, n: number) => new Date(t.getTime() + n * 86_400_000);

/** A day and month with no year: this year's, unless that was more than half a year ago (then next year's). */
function nearestYear(m: number, d: number, today: Date): number {
  const y = today.getUTCFullYear();
  return utc(y, m, d).getTime() < today.getTime() - 183 * 86_400_000 ? y + 1 : y;
}

/**
 * Dates in a run of text, each resolved to its ISO day against `ctx.now` in `ctx.timeZone`: ISO days,
 * `7 Nov`, `November 7, 2026`, `today`, `tomorrow`, `Friday` (the next one, today included), `this Friday`
 * (the same), `next Friday` (the one in the week after this one; weeks start on Monday).
 */
export function findDates(text: string, ctx: RecognizerContext): RecognizedMatch[] {
  const t = todayIn(ctx);
  const today = utc(t.y, t.m, t.d);
  const out: RecognizedMatch[] = [];
  DATE_RE.lastIndex = 0;
  for (let g = DATE_RE.exec(text); g; g = DATE_RE.exec(text)) {
    let day: Date | null = null;
    if (g[1]) {
      const [y, m, d] = [Number(g[1]), Number(g[2]), Number(g[3])];
      day = valid(y, m, d) ? utc(y, m, d) : null;
    } else if (g[4]) {
      const [d, m] = [Number(g[4]), monthOf(g[5])];
      const y = g[6] ? Number(g[6]) : nearestYear(m, d, today);
      day = valid(y, m, d) ? utc(y, m, d) : null;
    } else if (g[7]) {
      const [m, d] = [monthOf(g[7]), Number(g[8])];
      const y = g[9] ? Number(g[9]) : nearestYear(m, d, today);
      day = valid(y, m, d) ? utc(y, m, d) : null;
    } else if (g[11]) {
      // A recurrence ("every Monday", "each other Friday") is not a day: it is left alone, not read as the next one.
      if (RECUR_BEFORE.test(text.slice(Math.max(0, g.index - 24), g.index))) continue;
      const want = DAYS.indexOf(g[11].toLowerCase());
      const dow = today.getUTCDay();
      if (g[10]?.toLowerCase() === 'next') {
        const isoDow = (n: number) => (n + 6) % 7; // Monday 0
        const nextMonday = addDays(today, 7 - isoDow(dow));
        day = addDays(nextMonday, isoDow(want));
      } else {
        day = addDays(today, (want - dow + 7) % 7);
      }
    } else if (g[12]) {
      const w = g[12].toLowerCase();
      day = addDays(today, w === 'today' ? 0 : w === 'tomorrow' ? 1 : -1);
    }
    if (day) out.push({ from: g.index, to: g.index + g[0].length, value: iso(day) });
  }
  return out;
}

/** A day in words for a screen reader ("Friday 7 November", with the year when it is not this one). */
export function dateWords(isoDay: string, ctx: RecognizerContext): string {
  const [y, m, d] = isoDay.split('-').map(Number);
  const opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' };
  if (y !== todayIn(ctx).y) opts.year = 'numeric';
  return new Intl.DateTimeFormat(ctx.locale, opts).format(utc(y, m, d));
}

// ---- times ------------------------------------------------------------------------------------------------

const TIME_RE = /\b(?:([01]?\d|2[0-3]):([0-5]\d)(?:\s?([ap])\.?m\.?)?|(1[0-2]|0?[1-9])\s?([ap])\.?m\.?)(?![\w:])/gi;

/** Times of day, as `HH:MM` (24-hour): `14:30`, `2:30 pm`, `10am`, `9.30` is not one (a version, a score). */
export function findTimes(text: string): RecognizedMatch[] {
  const out: RecognizedMatch[] = [];
  TIME_RE.lastIndex = 0;
  for (let g = TIME_RE.exec(text); g; g = TIME_RE.exec(text)) {
    let h = Number(g[1] ?? g[4]);
    const min = Number(g[2] ?? 0);
    const half = (g[3] ?? g[5])?.toLowerCase();
    if (half) {
      if (h < 1 || h > 12) continue;
      h = (h % 12) + (half === 'p' ? 12 : 0);
    }
    out.push({ from: g.index, to: g.index + g[0].length, value: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` });
  }
  return out;
}

// ---- the built-ins ----------------------------------------------------------------------------------------

const URL_RE = /\bhttps:\/\/[^\s<>()"']+[^\s<>()"'.,;:!?]/gi;

/** The built-in recognisers (none is on until passed). */
export const recognizers: { date: Recognizer; time: Recognizer; url: Recognizer } = {
  date: {
    id: 'date',
    label: 'date',
    match: findDates,
    describe: (e, ctx) => dateWords(e.value, ctx),
    chipKind: 'date',
    chip: (e, ctx) => {
      // The kit's one date format (`formatDate`), as an inserted date chip and every other date on the page read.
      const label = ctx.locale ? new Intl.DateTimeFormat(ctx.locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(utc(...(e.value.split('-').map(Number) as [number, number, number])))
        : formatDate(e.value, { noYear: Number(e.value.slice(0, 4)) === todayIn(ctx).y });
      return { label, href: `iluisa:date/${e.value}` };
    },
  },
  time: {
    id: 'time',
    label: 'time',
    match: (text) => findTimes(text),
  },
  url: {
    id: 'url',
    label: 'web address',
    match: URL_RE,
    chip: (e) => ({ label: e.text, href: e.value }),
  },
};
