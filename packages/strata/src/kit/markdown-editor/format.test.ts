/**
 * The formatting commands as text edits: one function for both engines.
 * `|` marks the caret and `[…]` the selection in each case.
 */
import { describe, expect, it } from 'vitest';
import { applyEdits, ariaShortcut, format, shortcutLabel, shortcutOf, SHORTCUTS, type FormatId } from './format';

/** Parses "a [b] c" into the doc and selection, runs the command, prints the result the same way. */
function run(id: FormatId, marked: string, link?: { href: string; text?: string }): string {
  const from = marked.indexOf('[') >= 0 ? marked.indexOf('[') : marked.indexOf('|');
  const doc = marked.replace(/[[\]|]/g, '');
  const to = marked.indexOf(']') >= 0 ? marked.indexOf(']') - 1 : from;
  const r = format(id, doc, { from, to }, link);
  const out = applyEdits(doc, r.changes);
  const { anchor, head } = r.selection;
  return anchor === head ? `${out.slice(0, anchor)}|${out.slice(anchor)}` : `${out.slice(0, anchor)}[${out.slice(anchor, head)}]${out.slice(head)}`;
}

describe('inline marks toggle', () => {
  it.each([
    ['bold', 'make [this] loud', 'make **[this]** loud'],
    ['bold', 'make **[this]** loud', 'make [this] loud'],
    ['bold', 'make [**this**] loud', 'make [this] loud'],
    ['bold', 'at |here', 'at **|**here'],
    ['italic', 'a [word]', 'a _[word]_'],
    ['italic', 'a _[word]_', 'a [word]'],
    ['code', 'run [npm test]', 'run `[npm test]`'],
  ] as const)('%s: %s', (id, from, to) => { expect(run(id, from)).toBe(to); });

  it('code over several lines makes a fence, and unmakes it', () => {
    expect(run('code', '[a\nb]')).toBe('```\n[a\nb]\n```');
    expect(run('code', '[```\na\nb\n```]')).toBe('[a\nb]');
  });
});

describe('line marks toggle over every selected line', () => {
  it.each([
    ['heading', 'Ti|tle', '### Ti|tle'],
    ['heading', '### Ti|tle', 'Ti|tle'],
    ['quote', '[one\ntwo]', '> [one\n> two]'],
    ['quote', '> [one\n> two]', '[one\ntwo]'],
    ['bullet', '[a\nb]', '- [a\n- b]'],
    ['bullet', '- [a\n- b]', '[a\nb]'],
    ['numbered', '[a\nb\nc]', '1. [a\n2. b\n3. c]'],
    ['numbered', '1. [a\n2. b]', '[a\nb]'],
    ['task', '[a\nb]', '- [ ] [a\n- [ ] b]'],
    ['task', '- [a]', '- [ ] [a]'],
    ['numbered', '- [a\n- b]', '1. [a\n2. b]'],
  ] as const)('%s: %j', (id, from, to) => { expect(run(id, from)).toBe(to); });

  it('skips blank lines in a block and keeps the selection over the block', () => {
    expect(run('bullet', '[a\n\nb]')).toBe('- [a\n\n- b]');
  });
  it('a selection that ends at the start of a line leaves that line alone', () => {
    expect(run('quote', '[a\n]b')).toBe('> [a\n]b');
  });
});

describe('indent', () => {
  it('indents and outdents every selected line by two spaces', () => {
    expect(run('indent', '- [a\n- b]')).toBe('  - [a\n  - b]');
    expect(run('outdent', '  - [a\n  - b]')).toBe('- [a\n- b]');
    expect(run('outdent', '- |a')).toBe('- |a');
  });
});

describe('link', () => {
  it('makes the selection the link text, and the caret lands after it', () => {
    expect(run('link', 'see [the docs]', { href: 'https://example.com/docs' })).toBe('see [the docs](https://example.com/docs)|');
  });
  it('uses the given words, else the address', () => {
    expect(run('link', 'see |', { href: '/runbook', text: 'runbook' })).toBe('see [runbook](/runbook)|');
    expect(run('link', 'see |', { href: 'https://a.example' })).toBe('see [https://a.example](https://a.example)|');
  });
  it('escapes brackets in the words and spaces or parentheses in the address', () => {
    expect(run('link', '|', { href: 'https://a.example/x (1)', text: 'a [b]' })).toBe('[a \\[b\\]](https://a.example/x%20%281%29)|');
  });
});

describe('shortcuts', () => {
  const ev = (key: string, o: Partial<KeyboardEvent> = {}) => ({ key, code: /^\d$/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...o });
  it('Mod is Ctrl off Apple and Cmd on it, and never both', () => {
    expect(shortcutOf(ev('b', { ctrlKey: true }), false)).toBe('bold');
    expect(shortcutOf(ev('b', { metaKey: true }), true)).toBe('bold');
    expect(shortcutOf(ev('b', { metaKey: true }), false)).toBeNull();
    expect(shortcutOf(ev('b', { ctrlKey: true, metaKey: true }), true)).toBeNull();
    expect(shortcutOf(ev('b'), false)).toBeNull();
  });
  it('Shift digits match by key code (the key is & or * on a US layout)', () => {
    expect(shortcutOf({ ...ev('7', { ctrlKey: true, shiftKey: true }), key: '&' }, false)).toBe('numbered');
    expect(shortcutOf({ ...ev('8', { ctrlKey: true, shiftKey: true }), key: '*' }, false)).toBe('bullet');
    expect(shortcutOf(ev('7', { ctrlKey: true }), false)).toBeNull();
  });
  it('there is no single-key shortcut and Tab is not one', () => {
    expect(SHORTCUTS.every((s) => s.key.startsWith('Mod-'))).toBe(true);
    expect(SHORTCUTS.some((s) => /Tab/.test(s.key))).toBe(false);
  });
  it('prints and announces each shortcut for the platform', () => {
    expect(ariaShortcut('Mod-b', false)).toBe('Control+B');
    expect(ariaShortcut('Mod-Shift-7', true)).toBe('Meta+Shift+7');
    expect(shortcutLabel('Mod-b', false)).toBe('Ctrl+B');
    expect(shortcutLabel('Mod-Enter', true)).toBe('⌘Enter');
  });
});
