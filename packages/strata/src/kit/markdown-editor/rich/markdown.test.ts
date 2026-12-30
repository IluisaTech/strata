/**
 * The rich editor's Markdown: an unedited document is its exact text, an
 * edit rewrites only the blocks it touched, the canonical style is stable
 * (parse → write → parse → write), and what the editor cannot draw survives
 * as a source block.
 */
import { describe, expect, it } from 'vitest';
import { parseMarkdown, toMarkdown, writeMarkdown, looksLikeMarkdown } from './markdown';
import { schema } from './schema';
import { RICH_CORPUS } from '../../testutil/richMarkdown';


const kidsOf = (doc: ReturnType<typeof parseMarkdown>['doc']) => { const k: string[] = []; doc.forEach((n) => k.push(n.type.name)); return k; };
const canon = (s: string) => toMarkdown(parseMarkdown(s).doc);

describe('an unedited document is written back byte for byte', () => {
  for (const [name, text] of Object.entries(RICH_CORPUS)) {
    it(name, () => {
      const p = parseMarkdown(text);
      expect(writeMarkdown(p.doc, p)).toBe(text);
      // A copy of the tree (as undo makes) still counts as unedited.
      const copy = schema.nodeFromJSON(p.doc.toJSON());
      expect(writeMarkdown(copy, p)).toBe(text);
    });
  }
});

describe('the canonical style is stable', () => {
  for (const [name, text] of Object.entries(RICH_CORPUS)) {
    it(name, () => {
      const once = canon(text);
      expect(canon(once)).toBe(once);
    });
  }
  it('writes -, **, _, ATX, ``` and ---', () => {
    expect(canon('* a\n* b')).toBe('- a\n- b');
    expect(canon('__b__ *i*')).toBe('**b** _i_');
    expect(canon('T\n===')).toBe('# T');
    expect(canon('~~~\nx\n~~~')).toBe('```\nx\n```');
    expect(canon('***')).toBe('---');
    expect(canon('in*sid*e')).toBe('in*sid*e');
    expect(canon('- [ ] a\n- [X] b')).toBe('- [ ] a\n- [x] b');
    expect(canon('| a | b |\n|:-|-:|\n| 1 | 2 |')).toBe('| a | b |\n| :--- | ---: |\n| 1 | 2 |');
    expect(canon('a <b> &amp; c')).toBe('a <b> &amp; c'.replace('<b>', '<b>'));
  });
  it('keeps typed angle brackets and entities as text', () => {
    const doc = schema.node('doc', null, [schema.node('paragraph', null, [schema.text('a <b> & &amp; 1) c')])]);
    const md = toMarkdown(doc);
    expect(md).toBe('a \\<b> & \\&amp; 1) c');
    expect(parseMarkdown(md).doc.textContent).toBe('a <b> & &amp; 1) c');
  });
});

describe('what the editor cannot draw is a source block', () => {
  it('raw HTML, footnotes, reference definitions and front matter', () => {
    expect(kidsOf(parseMarkdown('<div>x</div>\n\npara').doc)).toEqual(['source_block', 'paragraph']);
    expect(kidsOf(parseMarkdown('A <kbd>K</kbd> key').doc)).toEqual(['source_block']);
    expect(kidsOf(parseMarkdown(RICH_CORPUS.footnotes).doc)).toEqual(['source_block', 'source_block']);
    expect(kidsOf(parseMarkdown('[a][1]\n\n[1]: https://x.example').doc)).toEqual(['paragraph', 'source_block']);
    expect(kidsOf(parseMarkdown(RICH_CORPUS['front matter']).doc)).toEqual(['source_block', 'heading']);
  });
});

describe('an edit rewrites only the blocks it touched', () => {
  it('the untouched blocks keep their bytes and spacing', () => {
    const text = '* star bullet\n* two\n\n\nSetext\n======\n\nedit __me__\n';
    const p = parseMarkdown(text);
    const third = p.doc.child(2);
    const tr = p.doc.replace(p.doc.content.size - third.nodeSize + 1, p.doc.content.size - 1,
      parseMarkdown('edit **me** now').doc.child(0).slice(0));
    expect(writeMarkdown(tr, p)).toBe('* star bullet\n* two\n\n\nSetext\n======\n\nedit **me** now\n');
  });
  it('a new block between two old ones is separated by one blank line', () => {
    const p = parseMarkdown('a\n\n\n\nb');
    const doc = p.doc.copy(p.doc.content.addToEnd(schema.node('paragraph', null, [schema.text('c')])));
    expect(writeMarkdown(doc, p)).toBe('a\n\n\n\nb\n\nc');
  });
  it('an emptied document is the empty string', () => {
    const p = parseMarkdown('# x');
    expect(writeMarkdown(schema.node('doc', null, [schema.node('paragraph')]), p)).toBe('');
  });
});

describe('plain text that reads as Markdown', () => {
  it('is recognised', () => {
    for (const t of ['# Title', '- a\n- b', '1. a', '> q', 'some **bold**', '[a](https://x.example)', '```\nx\n```', '| a | b |']) expect(looksLikeMarkdown(t)).toBe(true);
    for (const t of ['Just a sentence.', 'Price: 5 * 3', 'a - b']) expect(looksLikeMarkdown(t)).toBe(false);
  });
});

describe('mentions', () => {
  it('a mention link with plain words is one chip, by kind and id, written back as `[@label](iluisa:…)`', () => {
    const p = parseMarkdown('Ask [@Ada King](iluisa:person/u-1) and [@Triage](iluisa:agent/triage) by [Nov 3](iluisa:date/2031-11-03).');
    const found: { kind: string; id: string; label: string }[] = [];
    p.doc.descendants((n) => { if (n.type.name === 'mention') found.push(n.attrs as never); });
    expect(found).toEqual([
      { kind: 'person', id: 'u-1', label: 'Ada King', anchor: '' },
      { kind: 'agent', id: 'triage', label: 'Triage', anchor: '' },
      { kind: 'date', id: '2031-11-03', label: 'Nov 3', anchor: '' },
    ]);
    expect(canon('Ask [@Ada King](iluisa:person/u-1).')).toBe('Ask [@Ada King](iluisa:person/u-1).');
    expect(canon(canon('[@Ada](iluisa:person/u-1) [Nov 3](iluisa:date/2031-11-03)'))).toBe('[@Ada](iluisa:person/u-1) [Nov 3](iluisa:date/2031-11-03)');
    // The anchor text a comment reads: the label, as shown.
    expect(p.doc.textBetween(0, p.doc.content.size, '\n')).toMatch(/^Ask Ada King and Triage/);
  });
  it('an iluisa: link that is not a mention stays a link', () => {
    for (const src of ['[x](iluisa:team/a)', '[x](iluisa:date/2031-02-30)', '[**Ada**](iluisa:person/u-1)']) {
      let mentions = 0;
      parseMarkdown(src).doc.descendants((n) => { if (n.type.name === 'mention') mentions++; });
      expect(mentions, src).toBe(0);
    }
  });
});
