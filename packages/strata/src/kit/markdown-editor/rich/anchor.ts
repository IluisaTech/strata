/**
 * Where a comment sits, kept as words rather than positions, so it survives
 * edits made anywhere (another person's, a reload, the Markdown rewritten):
 * the W3C Web Annotation text-quote selector (the words, and up to 32
 * characters either side) with a text-position hint.
 *
 * Resolution order: the words at the hint; else every place the words occur,
 * scored by how much of the context matches and how near the hint they are;
 * else the closest near-match (at most a quarter of the characters changed,
 * for up to 500 characters, near the hint first, then the whole text); else
 * nothing (the comment is "Unanchored").
 *
 * The text is the document's words as read (`textModel`): blocks joined by a
 * line break, a mention by its label, a picture by one object replacement
 * character (U+FFFC), so a comment can sit on a picture alone.
 */
import type { Node as PMNode } from 'prosemirror-model';

export interface CommentAnchor {
  /** The words commented on. */
  exact: string;
  /** Up to 32 characters before them. */
  prefix: string;
  /** Up to 32 characters after them. */
  suffix: string;
  /** Where they started and ended in the text (a hint: edits move it). */
  start: number;
  end: number;
}

export const CONTEXT = 32;
/** A picture in the words as read. */
export const OBJECT = '\ufffc';
const FUZZY_MAX = 500;
const WINDOW = 2048;

export interface TextModel {
  text: string;
  /** The document position of the character at `offset` (the end of the text for `text.length`). */
  posAt(offset: number): number;
  /** The document position just after the character before `offset`. */
  endAt(offset: number): number;
  /** The text offset of a document position (the first character at or after it). */
  offsetAt(pos: number): number;
}

/** The document's words as read, with the way back to positions. */
export function textModel(doc: PMNode): TextModel {
  let text = '';
  const at: number[] = [];
  let first = true;
  doc.descendants((n, p) => {
    if (!n.isTextblock) return true;
    if (!first) { at.push(p); text += '\n'; }
    first = false;
    n.forEach((c, o) => {
      const cp = p + 1 + o;
      if (c.isText) {
        const t = c.text!;
        for (let i = 0; i < t.length; i++) at.push(cp + i);
        text += t;
      } else if (c.type.spec.leafText) {
        const t = c.type.spec.leafText(c) as string;
        for (let i = 0; i < t.length; i++) at.push(cp);
        text += t;
      } else if (c.type.name === 'hard_break') {
        at.push(cp);
        text += '\n';
      } else if (c.type.name === 'image') {
        at.push(cp);
        text += OBJECT;
      }
    });
    return false;
  });
  const end = doc.content.size;
  return {
    text,
    posAt: (i) => (i < at.length ? at[Math.max(0, i)] : end),
    endAt: (i) => (i <= 0 ? (at[0] ?? 0) : i - 1 < at.length ? at[i - 1] + 1 : end),
    offsetAt(pos) {
      let lo = 0;
      let hi = at.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (at[mid] < pos) lo = mid + 1; else hi = mid; }
      return lo;
    },
  };
}

/** The anchor for `start`..`end` of `text`. */
export function makeAnchor(text: string, start: number, end: number): CommentAnchor {
  return {
    exact: text.slice(start, end),
    prefix: text.slice(Math.max(0, start - CONTEXT), start),
    suffix: text.slice(end, end + CONTEXT),
    start,
    end,
  };
}

function commonTail(a: string, b: string) { let n = 0; while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++; return n; }
function commonHead(a: string, b: string) { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; }

/** Where the anchor's words are in `text` now, or null. */
export function resolveAnchor(text: string, a: CommentAnchor): { start: number; end: number } | null {
  const { exact } = a;
  if (!exact) return null;
  // 1. Where it was, with its context (or no other place to be).
  if (text.slice(a.start, a.start + exact.length) === exact) {
    const before = text.slice(Math.max(0, a.start - CONTEXT), a.start);
    const after = text.slice(a.start + exact.length, a.start + exact.length + CONTEXT);
    if ((commonTail(before, a.prefix) === a.prefix.length && commonHead(after, a.suffix) === a.suffix.length) || text.indexOf(exact) === text.lastIndexOf(exact)) {
      return { start: a.start, end: a.start + exact.length };
    }
  }
  // 2. Every place the words are, by context then nearness.
  let best: { start: number; score: number } | null = null;
  let found = 0;
  for (let i = text.indexOf(exact); i >= 0 && found < 1000; i = text.indexOf(exact, i + 1), found++) {
    const ctx = commonTail(text.slice(Math.max(0, i - CONTEXT), i), a.prefix) + commonHead(text.slice(i + exact.length, i + exact.length + CONTEXT), a.suffix);
    const score = ctx * 1000 - Math.min(999, Math.abs(i - a.start) / 64);
    if (!best || score > best.score) best = { start: i, score };
  }
  if (best) return { start: best.start, end: best.start + exact.length };
  // 3. The closest near-match: near the hint, then anywhere.
  if (exact.length < 4 || exact.length > FUZZY_MAX) return null;
  const k = Math.floor(exact.length / 4);
  const lo = Math.max(0, a.start - WINDOW);
  const near = closest(text, a, fuzzyAll(text.slice(lo, a.end + WINDOW), exact, k), lo);
  if (near) return near;
  if (lo === 0 && a.end + WINDOW >= text.length) return null;
  return closest(text, a, fuzzyAll(text, exact, k), 0);
}

/** Of equally close near-matches, the one whose context is the anchor's (then the nearest to the hint). */
function closest(text: string, a: CommentAnchor, all: { start: number; end: number }[], lo: number): { start: number; end: number } | null {
  let best: { start: number; end: number; score: number } | null = null;
  for (const m of all) {
    const start = m.start + lo;
    const end = m.end + lo;
    const ctx = commonTail(text.slice(Math.max(0, start - CONTEXT), start), a.prefix) + commonHead(text.slice(end, end + CONTEXT), a.suffix);
    const score = ctx * 1000 - Math.min(999, Math.abs(start - a.start) / 64);
    if (!best || score > best.score) best = { start, end, score };
  }
  return best && { start: best.start, end: best.end };
}

/** Sellers' approximate substring match: the span of `hay` within `k` edits of `needle`, fewest edits first. */
export function fuzzy(hay: string, needle: string, k: number): { start: number; end: number; distance: number } | null {
  return fuzzyAll(hay, needle, k)[0] ?? null;
}

/** Every span of `hay` at the fewest edits (within `k`) from `needle`, in order. */
export function fuzzyAll(hay: string, needle: string, k: number): { start: number; end: number; distance: number }[] {
  const m = needle.length;
  let prev = new Array<number>(m + 1);
  let cur = new Array<number>(m + 1);
  for (let j = 0; j <= m; j++) prev[j] = j;
  const d: number[] = [0];
  let bestD = k + 1;
  for (let i = 1; i <= hay.length; i++) {
    cur[0] = 0;
    const c = hay.charCodeAt(i - 1);
    for (let j = 1; j <= m; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (needle.charCodeAt(j - 1) === c ? 0 : 1));
    }
    d.push(cur[m]);
    if (cur[m] < bestD) bestD = cur[m];
    [prev, cur] = [cur, prev];
  }
  if (bestD > k) return [];
  const out: { start: number; end: number; distance: number }[] = [];
  const rev = needle.split('').reverse().join('');
  for (let i = 1; i <= hay.length; i++) {
    // An equal count one character on extends the match (the edited words end where the old ones did).
    if (d[i] !== bestD || (i < hay.length && d[i + 1] === bestD)) continue;
    // The start: the same match read backwards from its end.
    const from = Math.max(0, i - m - k);
    const back = hay.slice(from, i).split('').reverse().join('');
    for (let j = 0; j <= m; j++) prev[j] = j;
    let len = 0;
    let lenD = k + 1;
    for (let x = 1; x <= back.length; x++) {
      cur[0] = x;
      const c = back.charCodeAt(x - 1);
      for (let j = 1; j <= m; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (rev.charCodeAt(j - 1) === c ? 0 : 1));
      if (cur[m] <= lenD) { lenD = cur[m]; len = x; }
      [prev, cur] = [cur, prev];
    }
    out.push({ start: i - len, end: i, distance: bestD });
  }
  return out;
}
