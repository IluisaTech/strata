import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { SVG_FILL } from './checkpoint';
import {
  DiagramScene, DiagramCandidate, keyBetween, keysBetween, jitteredKeyBetween, isOrderKey, compareOrder,
  connectorPath, hitShape, shapeBounds, snapBox, validateDiagramDoc, diagramToJSON, diagramFromJSON, diagramMirror,
  diagramOutline, diagramToSvg, describeShape, templateShapes, insertTemplate, TEMPLATES, serializeSelection, pasteClip,
  parseClip, clipToText, createLocalCanvasRoom, encodePoints, decodePoints, isAllowedRef, boundaryPoint, LIMITS,
} from './index';

function seeded(seed = 1) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
function newScene(doc = new Y.Doc(), seed = 1) {
  const scene = new DiagramScene(doc, { random: seeded(seed), captureTimeout: 0 });
  scene.ensureInitialized('Test');
  return scene;
}

describe('fractional order keys', () => {
  it('orders between, before and after', () => {
    const a = keyBetween(null, null);
    const b = keyBetween(a, null);
    const z = keyBetween(null, a);
    expect(z < a && a < b).toBe(true);
    const m = keyBetween(a, b);
    expect(a < m && m < b).toBe(true);
    for (const k of [a, b, z, m]) expect(isOrderKey(k)).toBe(true);
  });
  it('n keys stay sorted and distinct, and repeated inserts in one gap never collide', () => {
    const ks = keysBetween('a0', 'a1', 50);
    expect([...ks].sort()).toEqual(ks);
    expect(new Set(ks).size).toBe(50);
    let lo = 'a0';
    const hi = 'a1';
    for (let i = 0; i < 200; i++) { const k = keyBetween(lo, hi); expect(k > lo && k < hi).toBe(true); lo = k; }
  });
  it('jitter keeps the key in range; ties break by id', () => {
    const r = seeded(7);
    for (let i = 0; i < 50; i++) { const k = jitteredKeyBetween('a0', 'a1', r); expect(k > 'a0' && k < 'a1').toBe(true); }
    expect(compareOrder({ index: 'a0', id: 'b' }, { index: 'a0', id: 'a' })).toBeGreaterThan(0);
  });
});

describe('DiagramScene', () => {
  it('creates shapes with defaults, ids and order', () => {
    const scene = newScene();
    const a = scene.create({ type: 'sticky', x: 0, y: 0, text: 'Hello' });
    const b = scene.create({ type: 'geo', kind: 'diamond', x: 300, y: 0 });
    expect(scene.get(a)).toMatchObject({ type: 'sticky', w: 200, h: 200, color: 'yellow', text: 'Hello', page: 'page-1' });
    expect(scene.get(b)!.kind).toBe('diamond');
    expect(scene.all().map((s) => s.id)).toEqual([a, b]);
    expect(validateDiagramDoc(scene.doc)).toEqual({ ok: true });
  });

  it('reorders: front, back, forward, backward', () => {
    const scene = newScene();
    const [a, b, c] = [0, 1, 2].map((i) => scene.create({ type: 'geo', x: i * 10, y: 0 }));
    scene.reorder([a], 'front');
    expect(scene.all().map((s) => s.id)).toEqual([b, c, a]);
    scene.reorder([a], 'back');
    expect(scene.all().map((s) => s.id)).toEqual([a, b, c]);
    scene.reorder([a], 'forward');
    expect(scene.all().map((s) => s.id)).toEqual([b, a, c]);
    scene.reorder([c], 'backward');
    expect(scene.all().map((s) => s.id)).toEqual([b, c, a]);
  });

  it('frames hold children, render them after the frame, and delete with them', () => {
    const scene = newScene();
    const f = scene.create({ type: 'frame', x: 0, y: 0, text: 'F' });
    const s = scene.create({ type: 'sticky', x: 10, y: 40 });
    const loose = scene.create({ type: 'geo', x: 900, y: 0 });
    scene.reparent([s], f);
    expect(scene.all().map((x) => x.id)).toEqual([f, s, loose]);
    expect(scene.descendants(f)).toEqual([s]);
    scene.remove([f]);
    expect(scene.has(s)).toBe(false);
    expect(scene.has(loose)).toBe(true);
  });

  it('a parent cycle (from concurrent reparents) renders at the root instead of vanishing', () => {
    const scene = newScene();
    const f1 = scene.create({ type: 'frame', x: 0, y: 0 });
    const f2 = scene.create({ type: 'frame', x: 0, y: 0 });
    scene.update(f1, { parent: f2 });
    scene.update(f2, { parent: f1 });
    const ids = scene.all().map((s) => s.id);
    expect(ids.sort()).toEqual([f1, f2].sort());
  });

  it('connectors stay attached as shapes move, and keep a fallback when a shape is deleted', () => {
    const scene = newScene();
    const a = scene.create({ type: 'geo', x: 0, y: 0, w: 100, h: 100 });
    const b = scene.create({ type: 'geo', x: 400, y: 0, w: 100, h: 100 });
    const c = scene.create({ type: 'connector', route: 'straight', from: { shape: a, anchor: 'auto' }, to: { shape: b, anchor: 'auto' } });
    let p = connectorPath(scene.get(c)!, scene.lookup);
    expect(p.start.x).toBeCloseTo(100);
    expect(p.end.x).toBeCloseTo(400);
    scene.update(b, { y: 300 });
    p = connectorPath(scene.get(c)!, scene.lookup);
    expect(p.end.y).toBeGreaterThan(250);
    expect(p.dangling).toEqual({ start: false, end: false });
    scene.remove([b]);
    const after = scene.get(c)!;
    expect(after.to).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });
    expect(connectorPath(after, scene.lookup).dangling.end).toBe(false);
    expect(validateDiagramDoc(scene.doc)).toEqual({ ok: true });
  });

  it('elbow connectors are orthogonal', () => {
    const scene = newScene();
    const a = scene.create({ type: 'geo', x: 0, y: 0, w: 100, h: 100 });
    const b = scene.create({ type: 'geo', x: 300, y: 300, w: 100, h: 100 });
    const c = scene.create({ type: 'connector', route: 'elbow', from: { shape: a, anchor: 'auto' }, to: { shape: b, anchor: 'auto' } });
    const pts = connectorPath(scene.get(c)!, scene.lookup).points;
    for (let i = 1; i < pts.length; i++) {
      const dx = Math.abs(pts[i].x - pts[i - 1].x);
      const dy = Math.abs(pts[i].y - pts[i - 1].y);
      expect(Math.min(dx, dy)).toBeLessThan(0.01);
    }
  });

  it('undo and redo cover only your own edits', () => {
    const doc = new Y.Doc();
    const scene = newScene(doc);
    const a = scene.create({ type: 'sticky', x: 0, y: 0 });
    scene.stopCapturing();
    scene.update(a, { x: 50 });
    // a remote edit must survive our undo
    const remote = new Y.Doc();
    Y.applyUpdate(remote, Y.encodeStateAsUpdate(doc));
    const rs = new DiagramScene(remote);
    const b = rs.create({ type: 'geo', x: 500, y: 0 });
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(remote, Y.encodeStateVector(doc)));
    expect(scene.has(b)).toBe(true);
    scene.undo();
    expect(scene.get(a)!.x).toBe(0);
    expect(scene.has(b)).toBe(true);
    scene.undo();
    expect(scene.has(a)).toBe(false);
    scene.redo();
    expect(scene.has(a)).toBe(true);
    expect(scene.canRedo()).toBe(true);
  });

  it('setText edits the Y.Text in place (concurrent typing merges)', () => {
    const d1 = new Y.Doc();
    const s1 = newScene(d1);
    const id = s1.create({ type: 'sticky', x: 0, y: 0, text: 'ab' });
    const d2 = new Y.Doc();
    Y.applyUpdate(d2, Y.encodeStateAsUpdate(d1));
    const s2 = new DiagramScene(d2);
    s1.setText(id, 'abX');
    s2.setText(id, 'Yab');
    Y.applyUpdate(d1, Y.encodeStateAsUpdate(d2));
    Y.applyUpdate(d2, Y.encodeStateAsUpdate(d1));
    expect(s1.get(id)!.text).toBe('YabX');
    expect(s2.get(id)!.text).toBe('YabX');
  });

  it('notifies subscribers with a changing version', () => {
    const scene = newScene();
    let n = 0;
    const off = scene.subscribe(() => n++);
    const v = scene.getVersion();
    scene.create({ type: 'text', x: 0, y: 0, text: 'hi' });
    expect(n).toBeGreaterThan(0);
    expect(scene.getVersion()).not.toBe(v);
    off();
  });
});

describe('geometry and hit testing', () => {
  it('hits rotated boxes, ellipses and connector lines', () => {
    const scene = newScene();
    const r = scene.create({ type: 'geo', x: 0, y: 0, w: 200, h: 20, rot: Math.PI / 2 });
    expect(hitShape(scene.get(r)!, { x: 100, y: 80 }, 0)).toBe(true);
    expect(hitShape(scene.get(r)!, { x: 10, y: 10 }, 0)).toBe(false);
    const e = scene.create({ type: 'geo', kind: 'ellipse', x: 0, y: 200, w: 100, h: 100 });
    expect(hitShape(scene.get(e)!, { x: 2, y: 202 }, 0)).toBe(false);
    expect(hitShape(scene.get(e)!, { x: 50, y: 250 }, 0)).toBe(true);
    const c = scene.create({ type: 'connector', route: 'straight', from: { x: 0, y: 500 }, to: { x: 100, y: 500 } });
    expect(hitShape(scene.get(c)!, { x: 50, y: 503 }, 4, scene.lookup)).toBe(true);
    expect(hitShape(scene.get(c)!, { x: 50, y: 520 }, 4, scene.lookup)).toBe(false);
  });
  it('frames are hit on their title and edge, not their empty interior', () => {
    const scene = newScene();
    const f = scene.create({ type: 'frame', x: 0, y: 0, w: 400, h: 300 });
    const s = scene.get(f)!;
    expect(hitShape(s, { x: 200, y: 150 }, 2)).toBe(false);
    expect(hitShape(s, { x: 200, y: 150 }, 2, undefined, true)).toBe(true);
    expect(hitShape(s, { x: 1, y: 150 }, 3)).toBe(true);
  });
  it('rotated bounds grow; boundary points sit on the outline', () => {
    const scene = newScene();
    const r = scene.create({ type: 'geo', x: 0, y: 0, w: 100, h: 100, rot: Math.PI / 4 });
    expect(shapeBounds(scene.get(r)!).w).toBeCloseTo(141.42, 1);
    const d = scene.create({ type: 'geo', kind: 'diamond', x: 0, y: 0, w: 100, h: 100 });
    const p = boundaryPoint(scene.get(d)!, { x: 1, y: 1 });
    expect(p.x + p.y).toBeCloseTo(150, 0);
  });
  it('freehand points round-trip', () => {
    const pts: [number, number][] = [[0, 0], [10.5, 3], [-4, 7.5]];
    expect(decodePoints(encodePoints(pts))).toEqual(pts);
  });
});

describe('snapping', () => {
  it('snaps a moving box to the nearest edge or centre and reports guides', () => {
    const others = [{ x: 0, y: 0, w: 100, h: 100 }];
    const r = snapBox({ x: 103, y: 205, w: 100, h: 50 }, others, 6);
    expect(r.dx).toBe(-3);
    expect(r.guides.some((g) => g.axis === 'x' && g.at === 100)).toBe(true);
    const c = snapBox({ x: 2, y: 300, w: 100, h: 20 }, others, 6);
    expect(c.dx).toBe(-2);
    const none = snapBox({ x: 500, y: 500, w: 10, h: 10 }, others, 6);
    expect(none).toMatchObject({ dx: 0, dy: 0, guides: [] });
  });

  it('a guide runs to the nearest aligned shape only, not across the whole row', () => {
    const row = [0, 200, 400, 600, 800].map((x) => ({ x, y: 0, w: 100, h: 100 }));
    const r = snapBox({ x: 302, y: 2, w: 100, h: 100 }, row, 6);
    const top = r.guides.find((g) => g.axis === 'y' && g.at === 0)!;
    expect(top).toBeTruthy();
    // The moving box sits between 200 and 400: the guide spans it and one neighbour, never 0..900.
    expect(top.to - top.from).toBeLessThanOrEqual(300);
  });
});

describe('validator and engine candidate', () => {
  it('admits ordinary edits and refuses foreign roots, bad fields and unknown keys', () => {
    const base = new Y.Doc();
    newScene(base);
    const committed = new Y.Doc();
    Y.applyUpdate(committed, Y.encodeStateAsUpdate(base));
    const cand = new DiagramCandidate(committed);

    const author = new Y.Doc();
    Y.applyUpdate(author, Y.encodeStateAsUpdate(base));
    const sc = new DiagramScene(author);
    const sv = Y.encodeStateVector(author);
    sc.create({ type: 'sticky', x: 0, y: 0, text: 'ok' });
    expect(cand.admit(Y.encodeStateAsUpdate(author, sv))).toEqual({ ok: true });

    const foreign = new Y.Doc();
    foreign.getText('prosemirror').insert(0, 'x');
    expect(cand.admit(Y.encodeStateAsUpdate(foreign))).toMatchObject({ ok: false, reason: 'root_not_allowed' });

    const bad = new Y.Doc();
    Y.applyUpdate(bad, Y.encodeStateAsUpdate(author));
    const sv2 = Y.encodeStateVector(bad);
    const id = [...new DiagramScene(bad).all()][0].id;
    (bad.getMap('shapes').get(id) as Y.Map<unknown>).set('color', 'chartreuse');
    expect(cand.admit(Y.encodeStateAsUpdate(bad, sv2))).toMatchObject({ ok: false, reason: 'invalid_shape' });

    const extra = new Y.Doc();
    Y.applyUpdate(extra, Y.encodeStateAsUpdate(author));
    const sv3 = Y.encodeStateVector(extra);
    (extra.getMap('shapes').get(id) as Y.Map<unknown>).set('onclick', 'x');
    expect(cand.admit(Y.encodeStateAsUpdate(extra, sv3))).toMatchObject({ ok: false, reason: 'invalid_shape' });

    const js = new Y.Doc();
    Y.applyUpdate(js, Y.encodeStateAsUpdate(author));
    const sv4 = Y.encodeStateVector(js);
    (js.getMap('shapes').get(id) as Y.Map<unknown>).set('ref', 'javascript:alert(1)');
    expect(cand.admit(Y.encodeStateAsUpdate(js, sv4))).toMatchObject({ ok: false, reason: 'invalid_shape' });

    expect(cand.admit(new Uint8Array([1, 2, 3, 250]))).toMatchObject({ ok: false });
    cand.destroy();
  });
  it('refuses a refused update without changing what it will admit next', () => {
    const committed = new Y.Doc();
    newScene(committed);
    const cand = new DiagramCandidate(committed);
    const a = new Y.Doc();
    Y.applyUpdate(a, Y.encodeStateAsUpdate(committed));
    const sv = Y.encodeStateVector(a);
    const sa = new DiagramScene(a);
    const id = sa.create({ type: 'geo', x: 0, y: 0 });
    (a.getMap('shapes').get(id) as Y.Map<unknown>).set('w', 'wide');
    const badUpdate = Y.encodeStateAsUpdate(a, sv);
    expect(cand.admit(badUpdate).ok).toBe(false);
    cand.rebuild(committed, []);
    expect(cand.shapeCount).toBe(0);
  });
  it('refs: only iluisa:, https: and media paths', () => {
    expect(isAllowedRef('iluisa:ri.docs.main.doc.1')).toBe(true);
    expect(isAllowedRef('https://example.com')).toBe(true);
    expect(isAllowedRef('http://example.com')).toBe(false);
    expect(isAllowedRef('javascript:alert(1)')).toBe(false);
    expect(LIMITS.hardShapes).toBeGreaterThan(LIMITS.softShapes);
  });
});

describe('templates', () => {
  it('every template produces a valid diagram as one undo step', () => {
    for (const t of TEMPLATES) {
      const scene = newScene();
      const ids = insertTemplate(scene, t.id, { x: 100, y: 100 });
      expect(ids.length).toBe(templateShapes(t.id).length);
      expect(validateDiagramDoc(scene.doc)).toEqual({ ok: true });
      for (const s of scene.all()) if (s.type === 'connector') expect(connectorPath(s, scene.lookup).dangling).toEqual({ start: false, end: false });
      scene.undo();
      expect(scene.size).toBe(0);
    }
  });
});

describe('clipboard', () => {
  it('copies frames with contents and connectors between copied shapes, with new ids', () => {
    const scene = newScene();
    const f = scene.create({ type: 'frame', x: 0, y: 0 });
    const a = scene.create({ type: 'geo', x: 10, y: 40, parent: f });
    const b = scene.create({ type: 'geo', x: 300, y: 40, parent: f });
    const outside = scene.create({ type: 'geo', x: 2000, y: 0 });
    scene.create({ type: 'connector', from: { shape: a, anchor: 'auto' }, to: { shape: b, anchor: 'auto' } });
    scene.create({ type: 'connector', from: { shape: a, anchor: 'auto' }, to: { shape: outside, anchor: 'auto' } });
    const clip = parseClip(clipToText(serializeSelection(scene, [f])))!;
    expect(clip.shapes.length).toBe(4);
    const before = scene.size;
    const top = pasteClip(scene, clip, 50, 50);
    expect(scene.size).toBe(before + 4);
    // the frame and the root-level connector between its two children
    expect(top.length).toBe(2);
    const nf = scene.get(top.find((id) => scene.get(id)!.type === 'frame')!)!;
    expect(nf.x).toBe(50);
    const kids = scene.descendants(nf.id);
    expect(kids.length).toBe(2);
    const nc = scene.get(top.find((id) => scene.get(id)!.type === 'connector')!)!;
    expect(kids).toContain((nc.from as { shape: string }).shape);
    expect(kids).toContain((nc.to as { shape: string }).shape);
    expect(validateDiagramDoc(scene.doc)).toEqual({ ok: true });
    expect(parseClip('plain text')).toBeNull();
  });
});

describe('checkpoint outputs', () => {
  it('JSON round-trips and the mirror is deterministic', () => {
    const scene = newScene();
    insertTemplate(scene, 'flowchart');
    const json = diagramToJSON(scene.doc);
    const copy = new Y.Doc();
    diagramFromJSON(copy, json);
    expect(diagramToJSON(copy)).toEqual(json);
    expect(diagramMirror(copy)).toBe(diagramMirror(scene.doc));
    expect(validateDiagramDoc(copy)).toEqual({ ok: true });
  });
  it('outline reads frames in order with text, refs and connections', () => {
    const scene = newScene();
    insertTemplate(scene, 'architecture');
    const o = diagramOutline(scene.doc);
    expect(o.frames[0].title).toBe('Production');
    const gw = o.frames[0].shapes.find((s) => s.text === 'Gateway')!;
    expect(gw.connectedTo.length).toBe(3);
    const api = scene.all().find((s) => s.text === 'API')!;
    expect(describeShape(api, scene.lookup)).toMatch(/API/);
  });
  it('SVG export is standalone and escapes text', () => {
    const scene = newScene();
    scene.create({ type: 'sticky', x: 0, y: 0, text: '<script>a & b</script>' });
    const svg = diagramToSvg(scene.doc);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;');
  });
  it('SVG export wraps a sticky note to its width and keeps it inside (thumbnails)', () => {
    const scene = newScene();
    scene.create({ type: 'sticky', x: 0, y: 0, w: 180, h: 180, text: 'Checkout errors down 40% after the retry fix landed on Tuesday' });
    const lines = [...diagramToSvg(scene.doc).matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
    expect(lines.length).toBeGreaterThan(2);
    // ~0.55em a glyph at the medium size: no line runs past the note.
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(Math.floor((180 - 24) / (20 * 0.55)) + 1);
    expect(lines.join(' ')).toContain('Checkout errors');
  });

  it('SVG export draws a section title as a pill in the section colour, cut to the section width', () => {
    const scene = newScene();
    scene.create({ type: 'frame', x: 0, y: 0, w: 400, h: 300, color: 'blue', text: 'Ideas' });
    scene.create({ type: 'frame', x: 500, y: 0, w: 120, h: 300, text: 'A very long section title that cannot fit' });
    const svg = diagramToSvg(scene.doc);
    const pills = [...svg.matchAll(/<rect class="frame-chip" x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="24" rx="12" fill="([^"]+)"/g)];
    expect(pills).toHaveLength(2);
    expect(pills[0][3]).toBe(SVG_FILL.blue);
    expect(svg).toContain('>Ideas</text>');
    expect(Number(pills[1][2])).toBeLessThanOrEqual(120 - 16);
    expect(svg).toMatch(/>A very[^<]*…<\/text>/);
  });
});

describe('local room', () => {
  it('syncs peers and replays offline edits', () => {
    const room = createLocalCanvasRoom();
    const p1 = room.join();
    const p2 = room.join();
    const s1 = newScene(p1.doc);
    const s2 = new DiagramScene(p2.doc);
    const a = s1.create({ type: 'sticky', x: 0, y: 0 });
    expect(s2.has(a)).toBe(true);
    p2.setOnline(false);
    const b = s2.create({ type: 'geo', x: 0, y: 0 });
    expect(s1.has(b)).toBe(false);
    p2.setOnline(true);
    expect(s1.has(b)).toBe(true);
    room.destroy();
  });
});
