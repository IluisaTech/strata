/**
 * The headless core in Node (no DOM): it loads with no `document` or `window`, every text in the shared corpus
 * comes back byte for byte (parsed and written back, and through a shared Yjs document), block ids live in the
 * document and the Yjs document but never in the Markdown, a Markdown edit lands as the smallest Yjs change, and
 * the validators refuse what the editor could not hold.
 */
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { MARKDOWN_CORPUS } from '../testutil/markdownCorpus';
import * as core from './index';
import {
  BLOCK_ID_PATTERN, applyMarkdown, blockIdOf, docToMarkdown, markdownToDoc, outline, schema, seedIfEmpty,
  validateDoc, validateUpdate, validateYDoc, yDocToDoc, yDocToMarkdown, withoutBlockIds,
} from './index';

const FIELD = 'markdown';
const ids = (doc: ReturnType<typeof markdownToDoc>) => {
  const out: (string | null)[] = [];
  doc.descendants((n) => { if ('blockId' in (n.type.spec.attrs ?? {})) out.push(blockIdOf(n)); return !n.isTextblock; });
  return out;
};

describe('the entry', () => {
  it('loads in Node with no DOM', () => {
    expect(typeof document).toBe('undefined');
    expect(typeof window).toBe('undefined');
    for (const name of ['schema', 'parseMarkdown', 'writeMarkdown', 'assignBlockIds', 'seedIfEmpty', 'applyMarkdown', 'validateUpdate', 'createCollabProvider']) {
      expect(typeof (core as Record<string, unknown>)[name]).not.toBe('undefined');
    }
  });
});

describe('the round-trip corpus, in Node', () => {
  for (const [name, md] of Object.entries(MARKDOWN_CORPUS)) {
    it(`${name}: byte for byte through the document and through Yjs`, () => {
      const doc = markdownToDoc(md);
      expect(docToMarkdown(doc, md)).toBe(md);
      // Every block has an id, unique, and none of them reaches the text.
      const all = ids(doc);
      expect(all.every((id) => id && BLOCK_ID_PATTERN.test(id))).toBe(true);
      expect(new Set(all).size).toBe(all.length);
      const out = docToMarkdown(doc, md);
      for (const id of all) expect(out).not.toContain(id!);
      // Seeded into a shared document and read back.
      const y = new Y.Doc();
      seedIfEmpty(y, FIELD, md);
      expect(yDocToMarkdown(y, FIELD, md)).toBe(md);
      if (md.trim()) {
        const back = yDocToDoc(y, FIELD);
        expect(ids(back).every((id) => id && BLOCK_ID_PATTERN.test(id))).toBe(true);
        expect(withoutBlockIds(back).eq(withoutBlockIds(doc))).toBe(true);
      }
      // The canonical writing is stable: written once, it reads back to itself.
      const canon = docToMarkdown(doc);
      expect(docToMarkdown(markdownToDoc(canon))).toBe(canon);
    });
  }
});

describe('the shared document', () => {
  it('seeds once, deterministically: two people seeding the same text keep one copy and the same ids', () => {
    const md = '# Plan\n\nShip it.\n';
    const a = new Y.Doc();
    const b = new Y.Doc();
    expect(seedIfEmpty(a, FIELD, md)).toBe(true);
    expect(seedIfEmpty(b, FIELD, md)).toBe(true);
    expect(seedIfEmpty(a, FIELD, md)).toBe(false);
    Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
    Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
    expect(yDocToMarkdown(a, FIELD, md)).toBe(md);
    expect(ids(yDocToDoc(a))).toEqual(ids(yDocToDoc(b)));
    expect(a.getXmlFragment(FIELD).length).toBe(2);
  });

  it('applies a Markdown edit as the smallest change, ids kept where blocks stand', () => {
    const md = '# Title\n\nFirst para.\n\n## Part\n\nSecond para.\n';
    const y = new Y.Doc();
    seedIfEmpty(y, FIELD, md);
    const before = outline(yDocToDoc(y));
    const paraBefore = ids(yDocToDoc(y));
    const heading = y.getXmlFragment(FIELD).get(0);
    const edited = '# Title\n\nFirst para, edited.\n\n## Part\n\nSecond para.\n\nA new one.\n';
    const updates: Uint8Array[] = [];
    y.on('update', (u: Uint8Array, origin: unknown) => { if (origin === 'agent') updates.push(u); });
    expect(applyMarkdown(y, FIELD, edited, { origin: 'agent' })).toBe(true);
    expect(updates.length).toBe(1);
    expect(yDocToMarkdown(y, FIELD, md)).toBe('# Title\n\nFirst para, edited.\n\n## Part\n\nSecond para.\n\nA new one.\n');
    // The untouched heading is the same Yjs item; ids of the four blocks stand; the new block has its own.
    expect(y.getXmlFragment(FIELD).get(0)).toBe(heading);
    const after = ids(yDocToDoc(y));
    expect(after.slice(0, 4)).toEqual(paraBefore);
    expect(after[4]).toMatch(BLOCK_ID_PATTERN);
    expect(paraBefore).not.toContain(after[4]);
    expect(outline(yDocToDoc(y)).map((h) => h.blockId)).toEqual(before.map((h) => h.blockId));
    // The same text again changes nothing.
    expect(applyMarkdown(y, FIELD, edited)).toBe(false);
  });

  it('a reordered section keeps its ids through Markdown', () => {
    const md = '# A\n\nalpha\n\n# B\n\nbeta\n';
    const y = new Y.Doc();
    seedIfEmpty(y, FIELD, md);
    const [a, alpha, b, beta] = ids(yDocToDoc(y));
    applyMarkdown(y, FIELD, '# B\n\nbeta\n\n# A\n\nalpha\n');
    expect(ids(yDocToDoc(y))).toEqual([b, beta, a, alpha]);
  });

  it('reads Markdown in the line breaks of the stored text', () => {
    const md = '# T\r\n\r\nBody.\r\n';
    const y = new Y.Doc();
    seedIfEmpty(y, FIELD, md);
    expect(yDocToMarkdown(y, FIELD, md)).toBe(md);
    applyMarkdown(y, FIELD, '# T\n\nBody, more.\n');
    expect(yDocToMarkdown(y, FIELD, md)).toBe('# T\r\n\r\nBody, more.\r\n');
  });
});

describe('validation', () => {
  it('a document: good, not JSON the schema knows, or content a node may not hold', () => {
    const doc = markdownToDoc('# Hi\n\nThere.');
    expect(validateDoc(doc).ok).toBe(true);
    expect(validateDoc(doc.toJSON()).ok).toBe(true);
    expect(validateDoc({ type: 'doc', content: [{ type: 'script' }] })).toMatchObject({ ok: false, reason: 'invalid_json' });
    expect(validateDoc({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'heading', attrs: { level: 1 } }] }] }))
      .toMatchObject({ ok: false, reason: 'invalid_content' });
    expect(validateDoc(schema.nodes.paragraph.create().toJSON())).toMatchObject({ ok: false, reason: 'invalid_content' });
  });

  it('a shared document with a node the schema does not know is refused, and left untouched', () => {
    const y = new Y.Doc();
    seedIfEmpty(y, FIELD, 'Fine.');
    expect(validateYDoc(y, FIELD).ok).toBe(true);
    y.getXmlFragment(FIELD).push([new Y.XmlElement('script')]);
    const r = validateYDoc(y, FIELD);
    expect(r).toMatchObject({ ok: false, reason: 'unknown_node' });
    expect(y.getXmlFragment(FIELD).length).toBe(2);
  });

  it('an update is checked against the stored state before it is taken', () => {
    const stored = new Y.Doc();
    seedIfEmpty(stored, FIELD, 'Stored.');
    const state = Y.encodeStateAsUpdate(stored);
    const client = new Y.Doc();
    Y.applyUpdate(client, state);
    const sv = Y.encodeStateVector(client);
    applyMarkdown(client, FIELD, 'Stored.\n\nAdded.');
    const good = Y.encodeStateAsUpdate(client, sv);
    expect(validateUpdate(state, good, FIELD).ok).toBe(true);
    expect(validateUpdate(stored, good, FIELD).ok).toBe(true);
    const sv2 = Y.encodeStateVector(client);
    const bad = new Y.XmlElement('heading');
    bad.insert(0, [new Y.XmlElement('heading')]);
    client.getXmlFragment(FIELD).push([bad]);
    const badUpdate = Y.encodeStateAsUpdate(client, sv2);
    // A heading inside a heading: refused against the state it builds on.
    const withGood = Y.mergeUpdates([state, good]);
    expect(validateUpdate(withGood, badUpdate, FIELD)).toMatchObject({ ok: false, reason: 'invalid_content' });
    // Against a state missing what it builds on, it cannot be applied yet.
    expect(validateUpdate(state, badUpdate, FIELD)).toMatchObject({ ok: false, reason: 'invalid_update' });
    expect(validateUpdate(state, new Uint8Array([255, 255, 255, 1, 2]), FIELD)).toMatchObject({ ok: false, reason: 'invalid_update' });
    // Nothing reached the stored document.
    expect(yDocToMarkdown(stored, FIELD)).toBe('Stored.');
  });
});
