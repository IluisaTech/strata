import { describe, expect, it } from 'vitest';
import { applyOp, envelope, findBlock, invertOp, isMessage, isUuid, manifestSha, parsePageBootstrap, pageBootstrapHtml, seedId, validateTree, type BlockNode, type PageContent, type TreeOp } from './contract';
import { seedContent } from './react';
import { registry } from '../kit/testutil/blocks-site';

const m = registry.manifest;
const content = (): PageContent => {
  const c = seedContent(registry, '/')!;
  c.page.id = '00000000-0000-8000-8000-000000000001';
  return c;
};
const page = (c: PageContent) => ({ kind: 'page' as const, id: c.page.id });

describe('seed ids', () => {
  it('are stable UUIDv8s per scope', () => {
    expect(seedId('page:/main/hero')).toBe(seedId('page:/main/hero'));
    expect(seedId('page:/main/hero')).not.toBe(seedId('page:/main/hero2'));
    expect(isUuid(seedId('x'))).toBe(true);
    expect(seedId('x')[14]).toBe('8');
  });
  it('are used for seeded blocks and list items', () => {
    const c = content();
    const hero = c.page.regions.main[0];
    expect(hero.id).toBe(seedId('page://main/hero'));
    const items = (registry.block('home.features')!.schema.props.items as { default: Array<{ id: string }> }).default;
    expect(isUuid(items[0].id)).toBe(true);
  });
});

describe('validateTree', () => {
  it('drops unknown props and reports them', () => {
    const c = content();
    c.page.regions.main[0].props.evil = '<script>';
    const out = validateTree(c.page.regions, { kind: 'page', route: '/' }, m);
    expect(out.regions.main[0].props).not.toHaveProperty('evil');
    expect(out.problems.map((p) => p.rule)).toContain('unknown_prop');
  });
  it('accepts the seed', () => {
    const out = validateTree(content().page.regions, { kind: 'page', route: '/' }, m);
    expect(out.problems.filter((p) => p.rule !== 'alt_missing')).toEqual([]);
  });
  it('refuses a block a region does not allow, and an unknown region', () => {
    const c = content();
    c.page.regions.aside = [c.page.regions.main[0]];
    c.page.regions.nope = [];
    const rules = validateTree(c.page.regions, { kind: 'page', route: '/' }, m).problems.map((p) => p.rule);
    expect(rules).toContain('not_allowed');
    expect(rules).toContain('unknown_region');
  });
  it('refuses a picture that is not in the build and a bad value', () => {
    const c = content();
    const pic = c.page.regions.main[1].regions!.left[0];
    pic.props.img = { asset: '/elsewhere.png', alt: 'x' };
    c.page.regions.main[0].props.title = 42 as unknown as string;
    const rules = validateTree(c.page.regions, { kind: 'page', route: '/' }, m).problems.map((p) => p.rule);
    expect(rules.filter((r) => r === 'bad_value').length).toBe(2);
  });
});

describe('applyOp', () => {
  it('moves a block between regions, and the inverse moves it back', () => {
    const c = content();
    const pic = c.page.regions.main[1].regions!.left[0];
    const op: TreeOp = { op: 'move', blockId: pic.id, to: { subject: page(c), parent: null, region: 'aside', index: 0 } };
    const inv = invertOp(c, op, m)!;
    const r = applyOp(c, op, m);
    expect(r.error).toBeUndefined();
    expect(r.content!.page.regions.aside.map((b) => b.id)).toEqual([pic.id]);
    expect(r.content!.page.regions.main[1].regions!.left).toEqual([]);
    expect(c.page.regions.aside).toEqual([]); // pure
    const back = applyOp(r.content!, inv, m);
    expect(back.content).toEqual(c);
  });
  it('refuses a move into a region that does not allow the type, atomically', () => {
    const c = content();
    const hero = c.page.regions.main[0];
    const r = applyOp(c, { op: 'move', blockId: hero.id, to: { subject: page(c), parent: null, region: 'aside', index: 0 } }, m);
    expect(r.error?.rule).toBe('not_allowed');
  });
  it('moves within a region by index', () => {
    const c = content();
    const ids = c.page.regions.main.map((b) => b.id);
    const r = applyOp(c, { op: 'move', blockId: ids[0], to: { subject: page(c), parent: null, region: 'main', index: 2 } }, m);
    expect(r.content!.page.regions.main.map((b) => b.id)).toEqual([ids[1], ids[2], ids[0]]);
  });
  it('moves from a part into the page only when the region allows it', () => {
    const c = content();
    const nav = c.parts.header.regions.nav[0];
    const r = applyOp(c, { op: 'move', blockId: nav.id, to: { subject: page(c), parent: null, region: 'main', index: 0 } }, m);
    expect(r.error).toBeUndefined();
    expect(r.content!.parts.header.regions.nav).toHaveLength(1);
    expect(r.content!.page.regions.main[0].id).toBe(nav.id);
    const back = applyOp(c, { op: 'move', blockId: c.page.regions.main[0].id, to: { subject: { kind: 'part', key: 'header' }, parent: null, region: 'nav', index: 0 } }, m);
    expect(back.error?.rule).toBe('not_allowed');
  });
  it('refuses moving a block into itself', () => {
    const c = content();
    const cols = c.page.regions.main[1];
    const r = applyOp(c, { op: 'move', blockId: cols.id, to: { subject: page(c), parent: cols.id, region: 'left', index: 0 } }, m);
    expect(r.error?.rule).toBe('cycle');
  });
  it('honours a region max', () => {
    let c = content();
    const cols = c.page.regions.main[1];
    for (let i = 0; i < 2; i++) {
      const b: BlockNode = { id: seedId(`t${i}`), type: 'media.picture', props: { img: null } };
      c = applyOp(c, { op: 'insert', block: b, at: { subject: page(c), parent: cols.id, region: 'left', index: 0 } }, m).content!;
    }
    const r = applyOp(c, { op: 'insert', block: { id: seedId('t9'), type: 'media.picture', props: {} }, at: { subject: page(c), parent: cols.id, region: 'left', index: 0 } }, m);
    expect(r.error?.rule).toBe('too_many');
  });
  it('honours locks', () => {
    const c = content();
    c.page.regions.main[0].lock = { move: true, remove: true };
    const id = c.page.regions.main[0].id;
    expect(applyOp(c, { op: 'remove', blockId: id }, m).error?.rule).toBe('locked');
    expect(applyOp(c, { op: 'move', blockId: id, to: { subject: page(c), parent: null, region: 'main', index: 1 } }, m).error?.rule).toBe('locked');
  });
  it('sets a prop and inverts it; refuses an unknown prop', () => {
    const c = content();
    const id = c.page.regions.main[0].id;
    const op: TreeOp = { op: 'setProp', blockId: id, prop: 'title', value: 'New' };
    const inv = invertOp(c, op, m)!;
    const r = applyOp(c, op, m);
    expect(findBlock(r.content!, id)!.node.props.title).toBe('New');
    expect(findBlock(applyOp(r.content!, inv, m).content!, id)!.node.props.title).toEqual(c.page.regions.main[0].props.title ?? 'Secure the frontier.');
    expect(applyOp(c, { op: 'setProp', blockId: id, prop: 'nope', value: 'x' }, m).error).toBeDefined();
  });
  it('removes and re-inserts with the inverse', () => {
    const c = content();
    const id = c.page.regions.main[2].id;
    const op: TreeOp = { op: 'remove', blockId: id };
    const inv = invertOp(c, op, m)!;
    const r = applyOp(c, op, m).content!;
    expect(findBlock(r, id)).toBeNull();
    expect(applyOp(r, inv, m).content).toEqual(c);
  });
});

describe('manifest and protocol', () => {
  it('sha ignores source', () => {
    const a = manifestSha(m);
    const b = manifestSha({ ...m, blocks: m.blocks.map((x) => ({ ...x, source: { file: 'a.tsx', line: 1 } })) });
    expect(a).toBe(b);
    expect(m.sha).toBe(a);
  });
  it('pins messages on the nonce', () => {
    const n = 'n'.repeat(20);
    const msg = envelope(n, { type: 'select', blockId: null });
    expect(isMessage(msg, n, 'console')).toBe(true);
    expect(isMessage(msg, 'x'.repeat(20), 'console')).toBe(false);
    expect(isMessage(msg, 'short', 'console')).toBe(false);
    expect(isMessage({ ...msg, v: 1 }, n, 'console')).toBe(false);
  });
  it('bootstrap survives </script> in content', () => {
    const c = content();
    c.page.regions.main[0].props.title = '</script><script>alert(1)</script> ';
    const html = pageBootstrapHtml(c, { edit: true });
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    const text = html.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '');
    const back = parsePageBootstrap(text)!;
    expect(back.edit).toBe(true);
    expect(back.page.regions.main[0].props.title).toBe(c.page.regions.main[0].props.title);
  });
});
