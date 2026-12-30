// @vitest-environment jsdom
/**
 * Attribute injection: a shared document (or a client's update) that carries an attribute its node or mark type
 * does not declare, an unknown node or mark, or a script address is refused with a typed reason, by the whole
 * document check and by the one-block check a server runs on large documents; and the editor never draws one.
 */
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { DOMSerializer } from 'prosemirror-model';
import { MARKDOWN_CORPUS } from '../testutil/markdownCorpus';
import { checkYFragmentAttrs, schema, seedIfEmpty, validateUpdate, validateYDoc, type InvalidReason } from './index';

const FIELD = 'markdown';

const para = (attrs: Record<string, unknown> = {}, text = 'x', fmt?: Record<string, unknown>) => {
  const p = new Y.XmlElement('paragraph');
  const t = new Y.XmlText();
  t.insert(0, text, fmt as never);
  p.insert(0, [t]);
  for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v as never);
  return p;
};
const el = (name: string, attrs: Record<string, unknown> = {}, kids: (Y.XmlElement | Y.XmlText)[] = []) => {
  const e = new Y.XmlElement(name);
  e.insert(0, kids);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v as never);
  return e;
};

const CORPUS: [string, () => Y.XmlElement, InvalidReason][] = [
  ['onclick on a paragraph', () => para({ onclick: 'alert(1)' }), 'unknown_attribute'],
  ['onerror on a picture', () => el('paragraph', {}, [el('image', { src: 'https://x/a.png', onerror: 'alert(1)' })]), 'unknown_attribute'],
  ['style on a heading', () => el('heading', { level: 1, style: 'background:url(javascript:1)' }, [new Y.XmlText('h')]), 'unknown_attribute'],
  ['class on a list item, nested', () => el('bullet_list', {}, [el('list_item', { class: 'x' }, [para()])]), 'unknown_attribute'],
  ['onmouseover deep in a quote', () => el('blockquote', {}, [el('blockquote', {}, [para({ onmouseover: 'x' })])]), 'unknown_attribute'],
  ['an object as an attribute value', () => para({ blockId: { toString: 'x' } }), 'invalid_attribute'],
  ['a heading level that is not 1-6', () => el('heading', { level: '1><script>' }, [new Y.XmlText('h')]), 'invalid_attribute'],
  ['href=javascript: on a link', () => para({}, 'x', { link: { href: 'javascript:alert(1)', title: null } }), 'invalid_attribute'],
  ['href=java\\tscript: on a link', () => para({}, 'x', { link: { href: 'java\tscript:alert(1)', title: null } }), 'invalid_attribute'],
  ['an overlapping link with a script address', () => para({}, 'x', { 'link--AbCd1234': { href: ' JAVASCRIPT:x', title: null } }), 'invalid_attribute'],
  ['src=data: on a picture', () => el('paragraph', {}, [el('image', { src: 'data:text/html,<script>1</script>' })]), 'invalid_attribute'],
  ['onclick on a link mark', () => para({}, 'x', { link: { href: 'https://a', onclick: 'x' } }), 'unknown_attribute'],
  ['style on a bold mark', () => para({}, 'x', { strong: { style: 'x' } }), 'unknown_attribute'],
  ['an unknown mark', () => para({}, 'x', { underline: {} }), 'unknown_mark'],
  ['an unknown hashed mark', () => para({}, 'x', { 'script--AbCd1234': {} }), 'unknown_mark'],
  ['a <script> block', () => el('script', {}, [new Y.XmlText('alert(1)')]), 'unknown_node'],
  ['an <iframe> inside a list item', () => el('bullet_list', {}, [el('list_item', {}, [el('iframe', { src: 'https://x' })])]), 'unknown_node'],
  ['a nested doc', () => el('doc', {}, [para()]), 'unknown_node'],
];

describe('attribute injection', () => {
  for (const [name, make, reason] of CORPUS) {
    it(`refuses ${name} (${reason})`, () => {
      // The whole document.
      const stored = new Y.Doc();
      seedIfEmpty(stored, FIELD, 'Fine.');
      const state = Y.encodeStateAsUpdate(stored);
      const client = new Y.Doc();
      Y.applyUpdate(client, state);
      const sv = Y.encodeStateVector(client);
      client.getXmlFragment(FIELD).push([make()]);
      const update = Y.encodeStateAsUpdate(client, sv);
      expect(validateUpdate(state, update, FIELD)).toMatchObject({ ok: false, reason });
      expect(validateYDoc(client, FIELD)).toMatchObject({ ok: false, reason });
      // The one-block copy the docs-engine checks above its full-validate size.
      const one = new Y.Doc();
      one.getXmlFragment(FIELD).insert(0, [make()]);
      expect(validateYDoc(one, FIELD)).toMatchObject({ ok: false, reason });
      // Nothing reached the stored document.
      expect(stored.getXmlFragment(FIELD).length).toBe(1);
    });
  }

  it('an attribute set later on an existing block is refused too', () => {
    const stored = new Y.Doc();
    seedIfEmpty(stored, FIELD, 'Fine.');
    const state = Y.encodeStateAsUpdate(stored);
    const client = new Y.Doc();
    Y.applyUpdate(client, state);
    const sv = Y.encodeStateVector(client);
    (client.getXmlFragment(FIELD).get(0) as Y.XmlElement).setAttribute('onclick', 'alert(1)');
    expect(validateUpdate(state, Y.encodeStateAsUpdate(client, sv), FIELD)).toMatchObject({ ok: false, reason: 'unknown_attribute' });
  });

  it('every corpus text seeds a document with nothing to refuse', () => {
    for (const md of Object.values(MARKDOWN_CORPUS).filter((t) => t.trim())) {
      const y = new Y.Doc();
      seedIfEmpty(y, FIELD, md);
      expect(checkYFragmentAttrs(y.getXmlFragment(FIELD))).toBeNull();
      expect(validateYDoc(y, FIELD).ok).toBe(true);
    }
  });

  it('the editor never draws a script address or an undeclared attribute', () => {
    const doc = schema.node('doc', null, [schema.node('paragraph', { onclick: 'x' } as never, [
      schema.text('a', [schema.marks.link.create({ href: 'javascript:alert(1)' })]),
      schema.node('image', { src: 'vbscript:x', onerror: 'x' } as never),
    ])]);
    const div = document.createElement('div');
    div.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(doc.content));
    expect(div.innerHTML).not.toMatch(/onclick|onerror|javascript:|vbscript:/i);
  });
});
