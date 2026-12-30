import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  DiagramScene, diagramToSvg, diagramFromSvg, pngWithDiagram, diagramFromPng, insertDiagramJSON, diagramToJSON, insertTemplate,
  serializeSelection, pasteClip, validateDiagramDoc, DiagramCandidate,
} from './index';

function newScene() {
  const scene = new DiagramScene(new Y.Doc(), { captureTimeout: 0 });
  scene.ensureInitialized('Test');
  return scene;
}

/** A 1x1 transparent PNG. */
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));

describe('exports that keep the diagram', () => {
  it('the SVG draws connector labels (they were dropped) and dashed lines', () => {
    const scene = newScene();
    insertTemplate(scene, 'flowchart');
    const svg = diagramToSvg(scene.doc);
    const texts = [...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
    expect(texts).toContain('Yes');
    expect(texts).toContain('No');
    const c = scene.all().find((s) => s.type === 'connector')!;
    scene.update(c.id, { dash: 'dashed', arrowStart: 'arrow' });
    expect(diagramToSvg(scene.doc)).toContain('stroke-dasharray="8 6"');
  });
  it('a long label in a rect shrinks to fit instead of losing lines', () => {
    const scene = newScene();
    const text = 'This label is far too long for a small rectangle and used to be cut off at the bottom edge';
    scene.create({ type: 'geo', x: 0, y: 0, w: 160, h: 96, text });
    const svg = diagramToSvg(scene.doc);
    const out = [...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1]).join(' ');
    expect(out.replace(/\s+/g, ' ')).toBe(text);
    const sizes = [...svg.matchAll(/font-size="(\d+)"/g)].map((m) => Number(m[1]));
    expect(Math.max(...sizes)).toBeLessThan(18);
  });
  it('exports a selection: selected shapes, frame contents and connectors between them only', () => {
    const scene = newScene();
    insertTemplate(scene, 'flowchart');
    const start = scene.all().find((s) => s.text === 'Start')!;
    const input = scene.all().find((s) => s.text === 'Receive request')!;
    const svg = diagramToSvg(scene.doc, { ids: [start.id, input.id], embed: true });
    const json = diagramFromSvg(svg)!;
    expect(json.shapes.filter((s) => s.type !== 'connector').map((s) => s.text).sort()).toEqual(['Receive request', 'Start']);
    expect(json.shapes.filter((s) => s.type === 'connector').length).toBe(1);
    expect(svg).not.toContain('Return error');
  });
  it('a background colour fills the picture; none leaves it transparent', () => {
    const scene = newScene();
    scene.create({ type: 'sticky', x: 0, y: 0, text: 'x' });
    expect(diagramToSvg(scene.doc, { background: '#ffffff' })).toMatch(/^<svg[^>]*><rect [^>]*fill="#ffffff"/);
    expect(diagramToSvg(scene.doc)).not.toMatch(/^<svg[^>]*><rect [^>]*fill="#ffffff"/);
  });
  it('SVG and PNG carry the diagram; re-importing restores editable shapes with new ids and bindings', () => {
    const scene = newScene();
    insertTemplate(scene, 'architecture');
    const json = diagramFromSvg(diagramToSvg(scene.doc, { embed: true }))!;
    expect(json.shapes.length).toBe(scene.all().length);
    expect(diagramFromSvg(diagramToSvg(scene.doc))).toBeNull();
    const png = pngWithDiagram(PNG, diagramToJSON(scene.doc));
    expect(png.length).toBeGreaterThan(PNG.length);
    expect(diagramFromPng(png)!.shapes.length).toBe(scene.all().length);
    expect(diagramFromPng(PNG)).toBeNull();
    // IEND is still last, so viewers read the image.
    expect(String.fromCharCode(...png.subarray(png.length - 8, png.length - 4))).toBe('IEND');
    const target = newScene();
    const top = insertDiagramJSON(target, json, { x: 5000, y: 5000 });
    // The Production frame and the connectors (which sit at the page root); the boxes are inside the frame.
    expect(top.map((id) => target.get(id)!.type).sort()).toEqual(['connector', 'connector', 'connector', 'connector', 'connector', 'frame']);
    expect(target.all().length).toBe(scene.all().length);
    const ids = new Set(scene.all().map((s) => s.id));
    expect(target.all().some((s) => ids.has(s.id))).toBe(false);
    const conn = target.all().filter((s) => s.type === 'connector');
    expect(conn.every((c) => c.from && 'shape' in c.from && target.has(c.from.shape))).toBe(true);
    const frame = target.all().find((s) => s.type === 'frame')!;
    expect(Math.abs(frame.x + frame.w / 2 - 5000)).toBeLessThan(2);
    expect(validateDiagramDoc(target.doc)).toEqual({ ok: true });
    target.undo();
    expect(target.all().length).toBe(0);
  });
  it('import leaves out shapes the engine would refuse (a script link, an unknown key)', () => {
    const scene = newScene();
    const json = {
      ...diagramToJSON(scene.doc),
      shapes: [
        { id: 'a', type: 'sticky', page: 'page-1', parent: null, index: 'a0', x: 0, y: 0, w: 200, h: 200, rot: 0, locked: false, text: 'ok' },
        { id: 'b', type: 'sticky', page: 'page-1', parent: null, index: 'a1', x: 0, y: 0, w: 200, h: 200, rot: 0, locked: false, text: 'x', ref: 'javascript:alert(1)' },
        { id: 'c', type: 'geo', page: 'page-1', parent: null, index: 'a2', x: 0, y: 0, w: 200, h: 200, rot: 0, locked: false, text: 'y', evil: 1 },
      ],
    } as unknown as ReturnType<typeof diagramToJSON>;
    insertDiagramJSON(scene, json, { x: 0, y: 0 });
    expect(scene.all().map((s) => s.text)).toEqual(['ok']);
  });
});

describe('groups', () => {
  it('the engine admits a group id; a pasted copy gets its own group', () => {
    const scene = newScene();
    const cand = new DiagramCandidate(new Y.Doc());
    const a = scene.create({ type: 'geo', x: 0, y: 0, group: 'g1' });
    const b = scene.create({ type: 'geo', x: 200, y: 0, group: 'g1' });
    expect(cand.admit(Y.encodeStateAsUpdate(scene.doc))).toEqual({ ok: true });
    expect(scene.get(a)!.group).toBe('g1');
    const copies = pasteClip(scene, serializeSelection(scene, [a, b]), 10, 10);
    const groups = copies.map((id) => scene.get(id)!.group);
    expect(groups[0]).toBe(groups[1]);
    expect(groups[0]).not.toBe('g1');
    scene.update(a, { group: undefined });
    expect(scene.get(a)!.group).toBeUndefined();
    const bad = newScene();
    bad.create({ type: 'geo', x: 0, y: 0, group: 'not ok!' });
    expect(new DiagramCandidate(new Y.Doc()).admit(Y.encodeStateAsUpdate(bad.doc)).ok).toBe(false);
  });
});
