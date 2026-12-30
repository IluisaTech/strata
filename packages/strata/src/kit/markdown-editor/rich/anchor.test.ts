/**
 * Comment anchors: the words and their context, found again after edits anywhere, a rewrite of the
 * words themselves (within a quarter), a move, or a reload; orphaned only when the words are gone.
 */
import { describe, expect, it } from 'vitest';
import { fuzzy, makeAnchor, resolveAnchor, textModel } from './anchor';
import { parseMarkdown } from './markdown';

const DOC = 'The launch is on Friday. Ship the build to staging first.\nThen tell the team. Ship the build to staging after review.';
const at = (s: string, words: string, nth = 0) => { let i = -1; for (let n = 0; n <= nth; n++) i = s.indexOf(words, i + 1); return i; };
const anchorOn = (s: string, words: string, nth = 0) => { const i = at(s, words, nth); return makeAnchor(s, i, i + words.length); };
const read = (s: string, r: { start: number; end: number } | null) => (r ? s.slice(r.start, r.end) : null);

describe('resolveAnchor', () => {
  it('finds the words where they were', () => {
    const a = anchorOn(DOC, 'Friday');
    expect(resolveAnchor(DOC, a)).toEqual({ start: a.start, end: a.end });
  });
  it('after text is added before them, by their words', () => {
    const a = anchorOn(DOC, 'tell the team');
    const next = `A new opening paragraph.\n${DOC}`;
    expect(read(next, resolveAnchor(next, a))).toBe('tell the team');
    expect(resolveAnchor(next, a)!.start).toBe(at(next, 'tell the team'));
  });
  it('of two identical sentences, the one whose context matches, even when the other is nearer the hint', () => {
    const a = anchorOn(DOC, 'Ship the build to staging', 1);
    const next = `Intro words that push everything along by a fair way.\n${DOC}`;
    const r = resolveAnchor(next, a)!;
    expect(r.start).toBe(at(next, 'Ship the build to staging', 1));
  });
  it('after the words themselves are edited a little (a typo fixed, a word changed)', () => {
    const a = anchorOn(DOC, 'Then tell the team.');
    const next = DOC.replace('Then tell the team.', 'Then tell teh teams!');
    expect(read(next, resolveAnchor(next, a))).toMatch(/^Then tell teh teams/);
  });
  it('orphaned when the words are gone, or changed past a quarter', () => {
    const a = anchorOn(DOC, 'Then tell the team.');
    expect(resolveAnchor(DOC.replace('Then tell the team.', ''), a)).toBeNull();
    expect(resolveAnchor(DOC.replace('Then tell the team.', 'Afterwards inform everyone.'), a)).toBeNull();
  });
  it('a near-match far from the hint is still found (the whole text after the window)', () => {
    const a = anchorOn(DOC, 'Then tell the team.');
    const next = `${'x '.repeat(3000)}\n${DOC.replace('Then tell the team.', 'Then tell the team!')}`;
    expect(read(next, resolveAnchor(next, a))).toMatch(/^Then tell the team/);
  });
});

describe('fuzzy', () => {
  it('returns the span with the fewest edits', () => {
    expect(fuzzy('abc the quikc fox', 'quick', 2)).toMatchObject({ start: 8, distance: 1 });
    expect(fuzzy('nothing here', 'quick', 1)).toBeNull();
  });
});

describe('textModel', () => {
  it('reads blocks by line, mentions by label, and maps back to positions', () => {
    const { doc } = parseMarkdown('Hi [@Ada King](iluisa:person/u-1), see\n\n- one\n- two');
    const m = textModel(doc);
    expect(m.text).toBe('Hi Ada King, see\none\ntwo');
    const i = m.text.indexOf('see');
    expect(doc.textBetween(m.posAt(i), m.endAt(i + 3))).toBe('see');
    expect(m.offsetAt(m.posAt(i))).toBe(i);
    // The mention is one position: its words map to the node, before and after.
    const ada = m.text.indexOf('Ada King');
    expect(doc.nodeAt(m.posAt(ada))!.type.name).toBe('mention');
    expect(m.endAt(ada + 'Ada King'.length) - m.posAt(ada)).toBe(1);
  });
});
