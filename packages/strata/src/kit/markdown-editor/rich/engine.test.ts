// @vitest-environment jsdom
/**
 * The rich engine on its own: Word's autoformat and its undo, the keys,
 * lists, tables, links, pastes, pictures and fidelity (no onChange on mount,
 * the exact string until edited, CRLF kept).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mk, clip, destroyAll } from '../../testutil/richEngine';
import { RICH_CORPUS } from '../../testutil/richMarkdown';
import * as PMState from 'prosemirror-state';
import { GapCursor } from 'prosemirror-gapcursor';

/** `GapCursor.valid` is public at run time but not in its types. */
const gapValid = (GapCursor as unknown as { valid(p: unknown): boolean }).valid;

afterEach(destroyAll);

describe('fidelity', () => {
  it('mounting never calls onChange, and the value is the exact string', () => {
    for (const text of Object.values(RICH_CORPUS)) {
      const m = mk(text);
      expect(m.onChange).not.toHaveBeenCalled();
      expect(m.md()).toBe(text);
    }
  });
  it('moving the caret, focusing and blurring never call onChange', () => {
    const m = mk('# T\n\n* a\n* b\n');
    m.caretAtEnd();
    m.e.focus();
    m.view.dom.dispatchEvent(new FocusEvent('blur'));
    expect(m.onChange).not.toHaveBeenCalled();
  });
  it('an edit rewrites only the block it touched, and CRLF stays CRLF', () => {
    const m = mk('* one\r\n* two\r\n\r\nTitle\r\n=====\r\n\r\nend');
    m.caretAtEnd();
    m.type('!');
    expect(m.onChange).toHaveBeenLastCalledWith('* one\r\n* two\r\n\r\nTitle\r\n=====\r\n\r\nend!');
  });
  it('setValue with the current value does nothing; a new one replaces the document silently', () => {
    const m = mk('a');
    m.e.setValue('a');
    m.e.setValue('# b');
    expect(m.onChange).not.toHaveBeenCalled();
    expect(m.view.state.doc.firstChild!.type.name).toBe('heading');
    expect(m.md()).toBe('# b');
  });
});

describe('autoformat, as Word does it', () => {
  const cases: [string, string, string][] = [
    ['# ', 'heading', '# x'],
    ['## ', 'heading', '## x'],
    ['- ', 'bullet_list', '- x'],
    ['* ', 'bullet_list', '- x'],
    ['1. ', 'ordered_list', '1. x'],
    ['[] ', 'bullet_list', '- [ ] x'],
    ['> ', 'blockquote', '> x'],
    ['```', 'code_block', '```\nx\n```'],
  ];
  for (const [typed, node, md] of cases) {
    it(`"${typed}" makes a ${node}`, () => {
      const m = mk('');
      m.type(typed);
      expect(m.view.state.doc.firstChild!.type.name).toBe(node);
      m.type('x');
      expect(m.md()).toBe(md);
      // No Markdown syntax is left in the text.
      expect(m.view.state.doc.textContent).toBe('x');
    });
  }
  it('"2026. " is a year, not a numbered list; "12. " still numbers', () => {
    const m = mk('');
    m.type('2026. Plans');
    expect(m.view.state.doc.firstChild!.type.name).toBe('paragraph');
    const m2 = mk('');
    m2.type('12. x');
    expect(m2.md()).toBe('12. x');
  });
  it('"---" makes a divider and a fresh line', () => {
    const m = mk('');
    m.type('---');
    expect(m.view.state.doc.firstChild!.type.name).toBe('horizontal_rule');
    m.type('after');
    expect(m.md()).toBe('---\n\nafter');
  });
  it('a closing ** or _ formats the run; snake_case stays', () => {
    const m = mk('');
    m.type('say **loud** and _soft_ in snake_case_name');
    expect(m.md()).toBe('say **loud** and _soft_ in snake_case_name');
    expect(m.view.state.doc.textContent).toBe('say loud and soft in snake_case_name');
  });
  it('Ctrl+Z right after an autoformat undoes only the autoformat', () => {
    const m = mk('');
    m.type('- ');
    expect(m.view.state.doc.firstChild!.type.name).toBe('bullet_list');
    expect(m.key('Mod-z')).toBe(true);
    expect(m.view.state.doc.firstChild!.type.name).toBe('paragraph');
    expect(m.view.state.doc.textContent).toBe('- ');
    const b = mk('');
    b.type('**b**');
    b.key('Mod-z');
    expect(b.view.state.doc.textContent).toBe('**b**');
  });
  it('nothing autoformats inside a code block', () => {
    const m = mk('```\n\n```');
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(m.view.state.doc, 1)));
    m.type('# **x** ');
    expect(m.view.state.doc.firstChild!.type.name).toBe('code_block');
    expect(m.view.state.doc.textContent).toBe('# **x** ');
  });
});

describe('the keys', () => {
  it('Mod-B, Mod-I, Mod-Shift-X, Mod-E toggle the marks; Mod-U is held (no underline)', () => {
    const m = mk('word');
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(m.view.state.doc, 1, 5)));
    m.key('Mod-b');
    expect(m.md()).toBe('**word**');
    m.key('Mod-i');
    m.key('Mod-Shift-x');
    expect(m.e.state().marks).toEqual({ bold: true, italic: true, strike: true, code: false });
    expect(m.key('Mod-u')).toBe(true);
    expect(m.view.dom.querySelector('u')).toBeNull();
    const c = mk('x');
    c.view.dispatch(c.view.state.tr.setSelection(PMState.TextSelection.create(c.view.state.doc, 1, 2)));
    c.key('Mod-e');
    expect(c.md()).toBe('`x`');
  });
  it('Mod-Alt-1..3 headings, Mod-Alt-0 normal text', () => {
    const m = mk('t');
    m.key('Mod-Alt-2');
    expect(m.md()).toBe('## t');
    m.key('Mod-Alt-0');
    expect(m.md()).toBe('t');
  });
  it('Mod-Shift-7/8/9: numbered, bulleted, checklist; again turns it off', () => {
    const m = mk('t');
    m.key('Mod-Shift-8');
    expect(m.md()).toBe('- t');
    m.key('Mod-Shift-9');
    expect(m.md()).toBe('- [ ] t');
    m.key('Mod-Shift-7');
    expect(m.md()).toBe('1. t');
    m.key('Mod-Shift-7');
    expect(m.md()).toBe('t');
  });
  it('Mod-Z, Mod-Shift-Z and Mod-Y', () => {
    const m = mk('');
    m.type('abc');
    m.key('Mod-z');
    expect(m.md()).toBe('');
    m.key('Mod-Shift-z');
    expect(m.md()).toBe('abc');
    m.key('Mod-z');
    m.key('Mod-y');
    expect(m.md()).toBe('abc');
  });
  it('Mod-K asks for the link popover; Mod-Enter submits', () => {
    const onLinkRequest = vi.fn();
    const onSubmit = vi.fn();
    const m = mk('x', { onLinkRequest, onSubmit });
    m.key('Mod-k');
    m.key('Mod-Enter');
    expect(onLinkRequest).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
  it('Tab outside a list or table is not taken (focus moves on); Escape then Tab leaves a list', () => {
    const m = mk('plain');
    expect(m.key('Tab')).toBe(false);
    const l = mk('- a\n- b');
    l.caretAtEnd();
    expect(l.key('Tab')).toBe(true);
    l.key('Escape');
    expect(l.key('Tab')).toBe(false);
  });
});

describe('lists, like Word', () => {
  it('Enter continues; Enter on an empty item ends the list', () => {
    const m = mk('');
    m.type('- one');
    m.key('Enter');
    m.type('two');
    m.key('Enter');
    m.key('Enter');
    m.type('after');
    expect(m.md()).toBe('- one\n- two\n\nafter');
  });
  it('Tab nests, Shift+Tab un-nests', () => {
    const m = mk('');
    m.type('- one');
    m.key('Enter');
    m.type('two');
    m.key('Tab');
    expect(m.md()).toBe('- one\n  - two');
    m.key('Shift-Tab');
    expect(m.md()).toBe('- one\n- two');
  });
  it('Backspace at the start of an item un-nests, then makes it a paragraph', () => {
    const m = mk('- one\n  - two');
    const doc = m.view.state.doc;
    let at = 0;
    doc.descendants((n, pos) => { if (n.isText && n.text === 'two') at = pos; });
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(doc, at)));
    m.key('Backspace');
    expect(m.md()).toBe('- one\n- two');
    m.key('Backspace');
    expect(m.md()).toBe('- one\n\ntwo');
  });
  it('a checklist continues as a checklist, and its box toggles on click', () => {
    const m = mk('');
    m.type('[] milk');
    m.key('Enter');
    m.type('eggs');
    expect(m.md()).toBe('- [ ] milk\n- [ ] eggs');
    const box = m.view.dom.querySelector('.strata-md-rich-check')!;
    expect(box.getAttribute('role')).toBe('checkbox');
    expect(box.getAttribute('aria-checked')).toBe('false');
    box.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    expect(m.md()).toBe('- [x] milk\n- [ ] eggs');
    expect(m.view.dom.querySelector('.strata-md-rich-check')!.getAttribute('aria-checked')).toBe('true');
  });
});

describe('tables', () => {
  it('insert makes a 3×3 table with a header row; Tab moves; Tab in the last cell adds a row', () => {
    const m = mk('');
    m.e.run('table');
    expect(m.md()).toBe('|  |  |  |\n| --- | --- | --- |\n|  |  |  |\n|  |  |  |'.replace(/\|  \|/g, '|   |').replace(/\|  \|/g, '|   |'));
    m.type('A');
    m.key('Tab');
    m.type('B');
    // Shift+Tab goes back and selects the cell's words (as Tab does): typing replaces them.
    m.key('Shift-Tab');
    m.type('a');
    for (let i = 0; i < 9; i++) m.key('Tab');
    m.type('new');
    const lines = m.md().split('\n');
    expect(lines[0]).toBe('| a | B |   |');
    expect(lines.length).toBe(5);
    expect(lines[4]).toBe('| new |   |   |');
  });
  it('the cell menu adds and removes rows and columns, and deletes the table', () => {
    const m = mk('| a | b |\n|---|---|\n| 1 | 2 |');
    let at = 0;
    m.view.state.doc.descendants((n, pos) => { if (n.isText && n.text === '1') at = pos; });
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(m.view.state.doc, at)));
    m.e.run('row-below');
    m.e.run('column-right');
    expect(m.md()).toBe('| a |   | b |\n| --- | --- | --- |\n| 1 |   | 2 |\n|   |   |   |');
    m.e.run('delete-column');
    m.e.run('delete-row');
    expect(m.md().split('\n').length).toBe(3);
    m.e.run('delete-table');
    expect(m.md()).toBe('');
  });
  it('an arrow off the table\'s edge leaves the table: no caret between cells, a typed word never makes a cell', () => {
    const m = mk('Intro\n\n| A | B |\n| --- | --- |\n| C | D |');
    const doc = m.view.state.doc;
    const table = doc.child(1);
    const tableAt = doc.child(0).nodeSize;
    // Inside the last row, after its last cell: where an arrow used to leave the caret.
    const inRow = tableAt + table.nodeSize - 2;
    expect(doc.resolve(inRow).parent.type.name).toBe('table_row');
    expect(gapValid(doc.resolve(inRow))).toBe(false);
    // After the table (the end of the document): the gap cursor Word and Docs users land on.
    const after = doc.resolve(tableAt + table.nodeSize);
    expect(gapValid(after)).toBe(true);
    m.view.dispatch(m.view.state.tr.setSelection(new GapCursor(after)));
    m.type('Notes');
    expect(m.md()).toBe('Intro\n\n| A | B |\n| --- | --- |\n| C | D |\n\nNotes');
  });
  it('Up and Down move to the cell above or below, and off the first or last row out of the table', () => {
    const m = mk('Intro\n\n| A | B |\n| --- | --- |\n| C | D |');
    vi.spyOn(m.view, 'endOfTextblock').mockReturnValue(true);
    const at = (t: string) => { let p = 0; m.view.state.doc.descendants((n, pos) => { if (n.isText && n.text === t) p = pos; }); return p; };
    const textAt = () => m.view.state.selection.$head.parent.textContent;
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(m.view.state.doc, at('B') + 1)));
    m.key('ArrowDown');
    expect(textAt()).toBe('D');
    m.key('ArrowDown');
    expect(m.view.state.selection).toBeInstanceOf(GapCursor);
    m.type('Notes');
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(m.view.state.doc, at('A'))));
    m.key('ArrowUp');
    expect(textAt()).toBe('Intro');
    expect(m.md()).toBe('Intro\n\n| A | B |\n| --- | --- |\n| C | D |\n\nNotes');
  });
  it('a pasted list in a cell flattens to one line', () => {
    const m = mk('| a |\n|---|\n| x |');
    let at = 0;
    m.view.state.doc.descendants((n, pos) => { if (n.isText && n.text === 'x') at = pos + 1; });
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(m.view.state.doc, at)));
    m.view.pasteHTML('<ul><li>one</li><li>two</li></ul><p>three</p>', clip({ 'text/html': '<ul><li>one</li><li>two</li></ul><p>three</p>', 'text/plain': 'one\ntwo\nthree' }));
    expect(m.md()).toBe('| a |\n| --- |\n| xone two three |');
  });
});

describe('links', () => {
  it('selected words stay shaded while focus is elsewhere (the link popover), with no onChange', () => {
    const m = mk('make this a link');
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(m.view.state.doc, 6, 10)));
    m.view.dom.dispatchEvent(new FocusEvent('focus'));
    expect(m.view.dom.querySelector('.strata-md-rich-held')).toBeNull();
    m.view.dom.dispatchEvent(new FocusEvent('blur'));
    expect(m.view.dom.querySelector('.strata-md-rich-held')?.textContent).toBe('this');
    m.view.dom.dispatchEvent(new FocusEvent('focus'));
    expect(m.view.dom.querySelector('.strata-md-rich-held')).toBeNull();
    expect(m.onChange).not.toHaveBeenCalled();
  });
  it('setLink writes a link; the caret in it reports the link; removeLink keeps the words', () => {
    const m = mk('see docs');
    m.e.setLink(5, 9, 'docs', 'https://example.com/docs');
    expect(m.md()).toBe('see [docs](https://example.com/docs)');
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(m.view.state.doc, 7)));
    expect(m.e.state().link).toEqual({ from: 5, to: 9, href: 'https://example.com/docs', text: 'docs' });
    m.e.removeLink(5, 9);
    expect(m.md()).toBe('see docs');
  });
  it('pasting an address over selected words links them', () => {
    const m = mk('read this');
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(m.view.state.doc, 6, 10)));
    m.view.pasteText('https://example.com', clip({ 'text/plain': 'https://example.com' }));
    expect(m.md()).toBe('read [this](https://example.com)');
  });
  it('an unsafe address pasted over words does not link them', () => {
    const m = mk('read this');
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(m.view.state.doc, 6, 10)));
    m.view.pasteText('javascript:alert(1)', clip({ 'text/plain': 'javascript:alert(1)' }));
    expect(m.md()).not.toContain('](javascript');
  });
});

describe('pictures', () => {
  it('upload → shown while uploading → described → written; not before', async () => {
    let resolve!: (v: { src: string }) => void;
    const onUploadImage = vi.fn(() => new Promise<{ src: string }>((r) => { resolve = r; }));
    const onPictureUploaded = vi.fn();
    const refs: { status: unknown }[] = [];
    const m = mk('', { onUploadImage, onPictureUploaded, mountImage: (_h, r) => { refs.push(r); return { update: (n) => refs.push(n), destroy() {} }; } });
    m.e.insertPictures([new File(['x'], 'chart.png', { type: 'image/png' })]);
    expect(refs[0].status).toBe('uploading');
    expect(m.md()).toBe('');
    resolve({ src: '/media/chart.png' });
    await vi.waitFor(() => expect(onPictureUploaded).toHaveBeenCalled());
    expect(m.md()).toBe('');
    const pos = onPictureUploaded.mock.calls[0][0];
    m.e.describePicture(pos, 'Sales by month', null);
    expect(m.md()).toBe('![Sales by month](/media/chart.png)');
  });
  it('a picture from another site is not drawn: the upload counts as failed', async () => {
    const m = mk('', { onUploadImage: async () => ({ src: 'https://elsewhere.example/x.png' }) });
    m.e.insertPictures([new File(['x'], 'x.png', { type: 'image/png' })]);
    let status: unknown = null;
    await vi.waitFor(() => {
      m.view.state.doc.descendants((n) => { if (n.type.name === 'image') status = n.attrs.status; });
      expect(status).toBe('failed');
    });
    expect(m.md()).toBe('');
  });
  it('without onUploadImage, files are not added (pictures still can be, by address)', () => {
    const m = mk('');
    m.e.insertPictures([new File(['x'], 'x.png', { type: 'image/png' })]);
    expect(m.view.state.doc.childCount).toBe(1);
    expect(m.view.state.doc.textContent).toBe('');
    expect(m.e.state().can.picture).toBe(true);
  });
});

describe('source blocks', () => {
  it('are kept, and replaceSource draws them when they become drawable', () => {
    const m = mk('<div>raw</div>\n\ntext');
    expect(m.view.dom.querySelector('.strata-md-rich-source')?.textContent).toContain('Edit as Markdown');
    m.e.replaceSource(0, '**now** drawable');
    expect(m.md()).toBe('**now** drawable\n\ntext');
  });
  it('Delete or Backspace beside a chip selects it; only a second press removes it', () => {
    const text = 'Before.\n\n<div>raw</div>\n\nAfter.';
    const m = mk(text);
    m.view.dispatch(m.view.state.tr.setSelection(PMState.TextSelection.create(m.view.state.doc, 'Before.'.length + 1)));
    m.key('Delete');
    expect(m.md()).toBe(text);
    expect(m.view.state.selection instanceof PMState.NodeSelection && m.view.state.selection.node.type.name).toBe('source_block');
    // From the other side.
    const m2 = mk(text);
    let at = 0;
    m2.view.state.doc.descendants((n, pos) => { if (n.isText && n.text === 'After.') at = pos; });
    m2.view.dispatch(m2.view.state.tr.setSelection(PMState.TextSelection.create(m2.view.state.doc, at)));
    m2.key('Backspace');
    expect(m2.md()).toBe(text);
    m2.key('Backspace');
    expect(m2.md()).not.toContain('<div>raw</div>');
  });
});

describe('parity fixes', () => {
  it('a list marker typed inside a list item stays text (no nested list)', () => {
    const m = mk('');
    m.type('1. First');
    m.key('Enter');
    m.type('2. Second');
    expect(m.view.state.doc.firstChild!.childCount).toBe(2);
    expect(m.view.state.doc.firstChild!.lastChild!.textContent).toBe('2. Second');
    const b = mk('');
    b.type('- a');
    b.key('Enter');
    b.type('- b');
    expect(b.view.state.doc.firstChild!.childCount).toBe(2);
    expect(b.view.state.doc.firstChild!.lastChild!.textContent).toBe('- b');
  });
  it('a heading is drawn one level down with its level in data-level, and reads back from it', () => {
    const m = mk('# Title\n\n## Sub');
    const h = m.view.dom.querySelectorAll('[data-level]');
    expect([...h].map((e) => `${e.tagName}:${e.getAttribute('data-level')}`)).toEqual(['H2:1', 'H3:2']);
    const p = mk('');
    const html = '<h2 data-level="1">Copied</h2><p>after</p>';
    p.view.pasteHTML(html, clip({ 'text/html': html, 'text/plain': 'Copied\nafter' }));
    expect(p.md()).toBe('# Copied\n\nafter');
  });
  it('caretAfter puts the caret after the node at pos, and typing lands there', () => {
    const m = mk('a\n\n---\n\nb');
    let hr = -1;
    m.view.state.doc.forEach((n, off) => { if (n.type.name === 'horizontal_rule') hr = off; });
    m.e.caretAfter(hr);
    expect(m.view.state.selection.from).toBeGreaterThan(hr);
    m.type('Z');
    expect(m.md()).toBe('a\n\n---\n\nZb');
  });
});

describe('the empty hint', () => {
  const hinted = (view: { dom: HTMLElement }) => Array.from(view.dom.querySelectorAll('.strata-md-rich-empty')).map((n) => n.tagName.toLowerCase());
  it('sits on an empty doc', () => {
    const { view } = mk('', { placeholder: 'Start writing' });
    expect(hinted(view)).toEqual(['p']);
  });
  it('a new document’s title alone: the hint is the line under it, not in the text', () => {
    const { view, md } = mk('# Plan\n\n', { placeholder: 'Start writing' });
    expect(hinted(view)).toEqual([]);
    const ghost = view.dom.querySelector('.strata-md-rich-ghost');
    expect(ghost?.textContent).toBe('Start writing');
    expect(ghost?.getAttribute('aria-hidden')).toBe('true');
    expect(md()).toBe('# Plan\n\n');
  });
  it('the empty line under a title wears the hint, never the title', () => {
    const { view, key, caretAtEnd } = mk('# Plan', { placeholder: 'Start writing' });
    caretAtEnd();
    key('Enter');
    expect(view.state.doc.childCount).toBe(2);
    expect(hinted(view)).toEqual(['p']);
    expect(view.dom.querySelector('.strata-md-rich-ghost')).toBeNull();
  });
  it('goes once anything is written, and never under a paragraph or an empty heading alone', () => {
    expect(hinted(mk('# Plan\n\nHello', { placeholder: 'Start writing' }).view)).toEqual([]);
    expect(hinted(mk('Hello\n\n', { placeholder: 'Start writing' }).view)).toEqual([]);
  });
});
