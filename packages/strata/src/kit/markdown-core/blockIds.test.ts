/**
 * Stable block ids, headless: every block gets one and no id is held twice; ids carry through Markdown (an edited
 * block keeps its id where it stands, a moved block keeps it wherever it went, a new block gets a fresh one); the
 * outline and a section's span are read by id; and the editor plugin gives ids as a person splits, copies, pastes
 * and changes a block's kind, keeps them through a move, and leaves the others' changes alone.
 */
import { describe, expect, it } from 'vitest';
import { EditorState, type Transaction } from 'prosemirror-state';
import { Fragment, Slice, type Node as PMNode } from 'prosemirror-model';
import {
  BLOCK_ID, BLOCK_ID_PATTERN, assignBlockIds, blockIdOf, blockIdsPlugin, carryBlockIds, eqIgnoringIds, findBlock,
  newBlockId, outline, sectionRange, seededBlockIds, withoutBlockIds,
} from './blockIds';
import { docToMarkdown, markdownToDoc } from './yjs';
import { parseMarkdown } from '../markdown-editor/rich/markdown';
import { schema } from '../markdown-editor/rich/schema';

const idsOf = (doc: PMNode) => {
  const out: (string | null)[] = [];
  doc.descendants((n) => { if (BLOCK_ID in (n.type.spec.attrs ?? {})) out.push(blockIdOf(n)); return !n.isTextblock; });
  return out;
};
const top = (doc: PMNode) => { const l: (string | null)[] = []; doc.forEach((n) => l.push(blockIdOf(n))); return l; };
const raw = (md: string) => parseMarkdown(md).doc;

describe('giving ids', () => {
  it('every block (headings, paragraphs, lists, items, quotes, code, tables, rules) gets a unique id', () => {
    const doc = assignBlockIds(raw('# H\n\npara\n\n- a\n  - b\n\n> q\n\n```\nc\n```\n\n| x |\n| - |\n| 1 |\n\n---\n'));
    const all = idsOf(doc);
    expect(all.length).toBeGreaterThan(8);
    expect(all.every((id) => id && BLOCK_ID_PATTERN.test(id))).toBe(true);
    expect(new Set(all).size).toBe(all.length);
    const kinds = new Set<string>();
    doc.descendants((n) => { if (blockIdOf(n)) kinds.add(n.type.name); return !n.isTextblock; });
    for (const k of ['heading', 'paragraph', 'bullet_list', 'list_item', 'blockquote', 'code_block', 'table', 'horizontal_rule']) expect(kinds).toContain(k);
  });

  it('keeps ids it finds, and a second holder of an id gets a fresh one (the first keeps it)', () => {
    const once = assignBlockIds(raw('a\n\nb'));
    const [x] = top(once);
    const dup = schema.topNodeType.create(null, [once.child(0), once.child(0), once.child(1)]);
    const fixed = assignBlockIds(dup);
    const ids = top(fixed);
    expect(ids[0]).toBe(x);
    expect(ids[1]).not.toBe(x);
    expect(ids[2]).toBe(top(once)[1]);
    expect(assignBlockIds(once)).toBe(once);
  });

  it('random ids are ten base-36 characters; seeded ones repeat for the same seed', () => {
    expect(newBlockId()).toMatch(BLOCK_ID_PATTERN);
    const a = seededBlockIds('s');
    const b = seededBlockIds('s');
    const xs = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(xs);
    expect(new Set(xs).size).toBe(3);
    xs.forEach((x) => expect(x).toMatch(BLOCK_ID_PATTERN));
  });

  it('ids never reach the Markdown, and a document compares equal to itself without them', () => {
    const md = '# Title\n\nBody.\n';
    const doc = markdownToDoc(md);
    expect(docToMarkdown(doc)).toBe('# Title\n\nBody.');
    expect(docToMarkdown(doc, md)).toBe(md);
    expect(eqIgnoringIds(doc, markdownToDoc(md))).toBe(true);
    expect(doc.eq(markdownToDoc(md))).toBe(false);
    expect(withoutBlockIds(doc).eq(raw(md))).toBe(true);
  });
});

describe('carrying ids through Markdown', () => {
  const start = '# A\n\nalpha\n\n# B\n\nbeta\n\n- one\n- two\n';
  const carry = (prev: PMNode, md: string) => assignBlockIds(carryBlockIds(prev, raw(md)));

  it('an edited block keeps its id where it stands; a new block gets a fresh one; a deleted one takes its id away', () => {
    const prev = markdownToDoc(start);
    const [a, alpha, b, beta, list] = top(prev);
    const next = carry(prev, '# A\n\nalpha, edited\n\n# B\n\nnew\n\nbeta\n\n- one\n- two\n');
    const ids = top(next);
    expect(ids[0]).toBe(a);
    expect(ids[1]).toBe(alpha);
    expect(ids[2]).toBe(b);
    expect([alpha, a, b, beta, list]).not.toContain(ids[3]);
    expect(ids[4]).toBe(beta);
    expect(ids[5]).toBe(list);
    const shorter = top(carry(prev, '# A\n\n# B\n\nbeta\n\n- one\n- two\n'));
    expect(shorter).toEqual([a, b, beta, list]);
  });

  it('a moved block keeps its id wherever it went', () => {
    const prev = markdownToDoc(start);
    const [a, alpha, b, beta, list] = top(prev);
    expect(top(carry(prev, '- one\n- two\n\n# B\n\nbeta\n\n# A\n\nalpha\n'))).toEqual([list, b, beta, a, alpha]);
  });

  it('list items carry too: an edited item keeps its id, an added one gets its own', () => {
    const prev = markdownToDoc('- one\n- two\n');
    const before = idsOf(prev);
    const next = carry(prev, '- one!\n- two\n- three\n');
    const after = idsOf(next);
    expect(after.slice(0, before.length)).toEqual(before.slice(0, before.length));
    expect(after.length).toBe(before.length + 2);
  });

  it('identical blocks each keep their own id', () => {
    const prev = markdownToDoc('Same.\n\nSame.\n\nSame.\n');
    const ids = top(prev);
    expect(top(carry(prev, 'Same.\n\nSame.\n\nSame.\n'))).toEqual(ids);
    expect(top(carry(prev, 'Same.\n\nOther.\n\nSame.\n\nSame.\n'))).toEqual([ids[0], expect.any(String), ids[1], ids[2]]);
  });
});

describe('reading by id', () => {
  const doc = markdownToDoc('# Intro\n\nhi\n\n## Detail\n\nmore\n\n# Next\n\nend\n');
  it('the outline lists headings with ids and paths', () => {
    const o = outline(doc);
    expect(o.map((h) => [h.level, h.text, h.path])).toEqual([[1, 'Intro', ['Intro']], [2, 'Detail', ['Intro', 'Detail']], [1, 'Next', ['Next']]]);
    expect(o.every((h) => h.blockId && findBlock(doc, h.blockId)?.pos === h.pos)).toBe(true);
  });
  it("a heading's section runs to the next heading of its level or higher", () => {
    const [intro, detail, next] = outline(doc);
    const r = sectionRange(doc, intro.blockId!)!;
    expect(doc.textBetween(r.from, r.to, '|')).toBe('Intro|hi|Detail|more');
    const d = sectionRange(doc, detail.blockId!)!;
    expect(doc.textBetween(d.from, d.to, '|')).toBe('Detail|more');
    expect(sectionRange(doc, next.blockId!)!.to).toBe(doc.content.size);
    expect(sectionRange(doc, 'nope')).toBeNull();
  });
});

describe('the editor plugin', () => {
  const remote = (tr: Transaction) => !!tr.getMeta('remote');
  const stateOf = (md: string) => EditorState.create({ doc: markdownToDoc(md), plugins: [blockIdsPlugin({ isRemote: remote })] });
  const run = (s: EditorState, f: (tr: Transaction) => Transaction) => s.applyTransaction(f(s.tr)).state;

  it('a split keeps the id on the first part and gives the second a fresh one', () => {
    const s = stateOf('Hello world.');
    const [id] = top(s.doc);
    const next = run(s, (tr) => tr.split(1 + 'Hello'.length));
    const ids = top(next.doc);
    expect(ids.length).toBe(2);
    expect(ids[0]).toBe(id);
    expect(ids[1]).toMatch(BLOCK_ID_PATTERN);
    expect(ids[1]).not.toBe(id);
  });

  it('a paragraph made a heading keeps its id', () => {
    const s = stateOf('Title\n\nBody.');
    const [id, body] = top(s.doc);
    const next = run(s, (tr) => tr.setBlockType(1, 2, schema.nodes.heading, { level: 2 }));
    expect(next.doc.child(0).type.name).toBe('heading');
    expect(top(next.doc)).toEqual([id, body]);
  });

  it('a copied block gets a fresh id; the original keeps its own', () => {
    const s = stateOf('One.\n\nTwo.');
    const [one, two] = top(s.doc);
    const copy = s.doc.child(0);
    const next = run(s, (tr) => tr.insert(s.doc.content.size, copy));
    const ids = top(next.doc);
    expect(ids.slice(0, 2)).toEqual([one, two]);
    expect(ids[2]).toMatch(BLOCK_ID_PATTERN);
    expect([one, two]).not.toContain(ids[2]);
  });

  it('a copy placed before its original: the original (the block that was there) keeps the id', () => {
    const s = stateOf('One.\n\nTwo.');
    const [one, two] = top(s.doc);
    const next = run(s, (tr) => tr.insert(0, s.doc.child(1)));
    const ids = top(next.doc);
    expect(ids[1]).toBe(one);
    expect(ids[2]).toBe(two);
    expect(ids[0]).not.toBe(two);
  });

  it('pasted blocks (no ids, as the clipboard brings them) get ids', () => {
    const s = stateOf('One.');
    const pasted = new Slice(Fragment.from([schema.nodes.paragraph.create(null, schema.text('A')), schema.nodes.heading.create({ level: 1 }, schema.text('B'))]), 0, 0);
    const next = run(s, (tr) => tr.replace(s.doc.content.size, s.doc.content.size, pasted));
    const ids = top(next.doc);
    expect(ids.length).toBe(3);
    expect(ids.every((id) => id && BLOCK_ID_PATTERN.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(3);
  });

  it('a moved block keeps its id', () => {
    const s = stateOf('One.\n\nTwo.\n\nThree.');
    const [one, two, three] = top(s.doc);
    const node = s.doc.child(0);
    const next = run(s, (tr) => tr.delete(0, node.nodeSize).insert(tr.doc.content.size, node));
    expect(top(next.doc)).toEqual([two, three, one]);
  });

  it("typing does not touch ids, and the others' changes are theirs", () => {
    const s = stateOf('One.');
    const typed = run(s, (tr) => tr.insertText('!', 4));
    expect(typed.doc.child(0)).not.toBe(s.doc.child(0));
    expect(top(typed.doc)).toEqual(top(s.doc));
    const theirs = run(s, (tr) => tr.insert(s.doc.content.size, schema.nodes.paragraph.create(null, schema.text('x'))).setMeta('remote', true));
    expect(top(theirs.doc)[1]).toBeNull();
  });
});
