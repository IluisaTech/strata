// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { destroyAll, mk, clip } from '../testutil/richEngine';
import { MARKDOWN_CORPUS } from '../testutil/markdownCorpus';
import { createYHub, settle, type YHub } from '../testutil/yHub';
import { bindCollab, createLocalCollab, seedIfEmpty, type LocalCollab } from '../markdown-editor/collab';
import type { CollabSession } from '../markdown-editor/collabTypes';
import { tintOf } from '../Avatar';
import { BLOCK_ID_PATTERN, blockIdOf, createCollabProvider, outline } from './index';

const cleanups: (() => void)[] = [];
afterEach(() => {
  destroyAll();
  while (cleanups.length) cleanups.pop()!();
});

function relay(): LocalCollab {
  const r = createLocalCollab();
  cleanups.push(() => r.destroy());
  return r;
}
function hub(): YHub {
  const h = createYHub();
  cleanups.push(() => h.destroy());
  return h;
}

async function open(p: CollabSession, md: string) {
  await p.whenSynced;
  seedIfEmpty(p.doc, p.field, md);
  const binding = bindCollab({ doc: p.doc, field: p.field, awareness: p.awareness, user: p.user, tintOf });
  return { ...mk(md, { collab: binding }), binding };
}

const pageIds = (m: ReturnType<typeof mk>) => [...m.view.dom.querySelectorAll('[data-block-id]')].map((el) => el.getAttribute('data-block-id'));
const topIds = (m: ReturnType<typeof mk>) => { const l: (string | null)[] = []; m.view.state.doc.forEach((n) => l.push(blockIdOf(n))); return l; };

function caretAfter(m: ReturnType<typeof mk>, text: string) {
  let at = -1;
  m.view.state.doc.descendants((n, pos) => {
    if (at >= 0) return false;
    if (n.isText && n.text!.includes(text)) at = pos + n.text!.indexOf(text) + text.length;
    return true;
  });
  if (at < 0) throw new Error(`no "${text}"`);
  const S = m.view.state.selection.constructor as unknown as { near(p: unknown): typeof m.view.state.selection };
  m.view.dispatch(m.view.state.tr.setSelection(S.near(m.view.state.doc.resolve(at))));
}

describe('the round-trip corpus, in the browser editor', () => {
  for (const [name, md] of Object.entries(MARKDOWN_CORPUS)) {
    it(`${name}: alone, through the in-memory relay, and through the provider`, async () => {
      // Alone: the value is the text, and every block on the page has an id the text does not show.
      const alone = mk(md);
      expect(alone.md()).toBe(md);
      expect(alone.e.value()).toBe(md);
      const ids = pageIds(alone);
      if (md.trim()) expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) {
        expect(id).toMatch(BLOCK_ID_PATTERN);
        expect(alone.view.dom.textContent).not.toContain(id!);
      }
      // A value set again keeps the ids of the blocks it did not change.
      const before = topIds(alone);
      alone.e.setValue(md);
      expect(topIds(alone)).toEqual(before);
      // With others: seeded, bound, mirrored.
      const r = relay();
      const a = await open(r.join({ id: 'ana', name: 'Ana' }), md);
      const b = await open(r.join({ id: 'sam', name: 'Sam' }), md);
      expect(a.md()).toBe(md);
      expect(b.md()).toBe(md);
      expect(topIds(b)).toEqual(topIds(a));
      const h = hub();
      const c = createCollabProvider({ transport: h.link(), user: { id: 'kai', name: 'Kai' } });
      cleanups.push(() => c.destroy());
      const cm = await open(c, md);
      expect(cm.md()).toBe(md);
    });
  }
});

describe('block ids in the editor', () => {
  it('a paste brings no ids of its own: pasted blocks get fresh ones', () => {
    const m = mk('Keep.');
    const [kept] = topIds(m);
    m.caretAtEnd();
    const html = '<h2 data-block-id="aaaaaaaaaa">Pasted</h2><p data-block-id="aaaaaaaaaa">More</p>';
    m.view.pasteHTML(html, clip({ 'text/html': html, 'text/plain': 'Pasted More' }));
    const ids = topIds(m);
    expect(m.md()).toContain('Pasted');
    expect(ids[0]).toBe(kept);
    expect(ids).not.toContain('aaaaaaaaaa');
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id && BLOCK_ID_PATTERN.test(id))).toBe(true);
  });

  it('Enter splits a block: the first part keeps its id, the new block has its own, and the outline follows', () => {
    const m = mk('# Title\n\nBody text.');
    const [title, body] = topIds(m);
    caretAfter(m, 'Body');
    m.key('Enter');
    const ids = topIds(m);
    expect(ids.slice(0, 2)).toEqual([title, body]);
    expect(ids[2]).toMatch(BLOCK_ID_PATTERN);
    expect(outline(m.view.state.doc)[0].blockId).toBe(title);
    // Undo takes the split and its id away together.
    m.key('Mod-z');
    expect(topIds(m)).toEqual([title, body]);
  });

  it('ids travel to the others as they are: a block one person adds has the same id for everyone', async () => {
    const h = hub();
    const pa = createCollabProvider({ transport: h.link(), user: { id: 'ana', name: 'Ana' } });
    const pb = createCollabProvider({ transport: h.link(), user: { id: 'sam', name: 'Sam' } });
    cleanups.push(() => pa.destroy(), () => pb.destroy());
    const a = await open(pa, 'One.\n\nTwo.');
    await settle();
    const b = await open(pb, 'One.\n\nTwo.');
    await settle();
    expect(topIds(b)).toEqual(topIds(a));
    caretAfter(a, 'One.');
    a.key('Enter');
    a.type('New.');
    await settle();
    expect(b.md()).toBe('One.\n\nNew.\n\nTwo.');
    expect(topIds(b)).toEqual(topIds(a));
    expect(new Set(topIds(a)).size).toBe(3);
  });

  it("each person's undo is their own over the provider", async () => {
    const h = hub();
    const pa = createCollabProvider({ transport: h.link(), user: { id: 'ana', name: 'Ana' } });
    const pb = createCollabProvider({ transport: h.link(), user: { id: 'sam', name: 'Sam' } });
    cleanups.push(() => pa.destroy(), () => pb.destroy());
    const a = await open(pa, 'Alpha beta.');
    await settle();
    const b = await open(pb, 'Alpha beta.');
    await settle();
    caretAfter(a, 'Alpha');
    a.type(' one');
    await settle();
    caretAfter(b, 'beta');
    b.type(' two');
    await settle();
    expect(a.md()).toBe('Alpha one beta two.');
    expect(a.e.run('undo')).toBe(true);
    await settle();
    expect(b.md()).toBe('Alpha beta two.');
    expect(b.e.run('undo')).toBe(true);
    await settle();
    expect(a.md()).toBe('Alpha beta.');
    expect(b.e.can('undo')).toBe(false);
  });

  it('presence over the provider: each sees the other in the editor', async () => {
    const h = hub();
    const pa = createCollabProvider({ transport: h.link(), user: { id: 'ana', name: 'Ana' } });
    const pb = createCollabProvider({ transport: h.link(), user: { id: 'sam', name: 'Sam' } });
    cleanups.push(() => pa.destroy(), () => pb.destroy());
    const a = await open(pa, 'Hello there.');
    await settle();
    const b = await open(pb, 'Hello there.');
    await settle();
    caretAfter(b, 'Hello');
    await settle();
    const peers = a.binding.peers(a.view.state);
    expect(peers.map((p) => p.user.name)).toEqual(['Sam']);
    expect(b.binding.peers(b.view.state).map((p) => p.user.name)).toEqual(['Ana']);
  });
});
