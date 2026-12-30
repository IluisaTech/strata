import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { DiagramScene, isMermaidFlowchart, parseMermaid, layoutMermaid, insertMermaid, diagramToMermaid, isBound, validateDiagramDoc } from './index';

function newScene() {
  const scene = new DiagramScene(new Y.Doc(), { captureTimeout: 0 });
  scene.ensureInitialized('Test');
  return scene;
}

const CHECKOUT = `%% checkout
flowchart LR
  start([Start]) --> cart[Cart]
  cart --> pay{"Paid?"}
  pay -->|Yes| ship[(Orders DB)]
  pay -- No --> retry((Retry))
  retry -.-> cart
  subgraph back [Back office]
    ship ==> mail{{Email}}
  end
  classDef hot fill:#f00
  A & B --> C;C --- D
`;

describe('Mermaid flowcharts', () => {
  it('recognises flowchart headers only', () => {
    expect(isMermaidFlowchart('graph TD\nA-->B')).toBe(true);
    expect(isMermaidFlowchart('%% c\nflowchart LR')).toBe(true);
    expect(isMermaidFlowchart('sequenceDiagram\nA->>B: hi')).toBe(false);
    expect(isMermaidFlowchart('hello world')).toBe(false);
    expect(parseMermaid('pie title x')).toBeNull();
  });
  it('parses shapes, labels, edge styles, chains, & groups and subgraphs', () => {
    const g = parseMermaid(CHECKOUT)!;
    expect(g.direction).toBe('LR');
    const n = Object.fromEntries(g.nodes.map((x) => [x.id, x]));
    expect(n.start).toMatchObject({ label: 'Start', kind: 'rect' });
    expect(n.pay).toMatchObject({ label: 'Paid?', kind: 'diamond' });
    expect(n.ship).toMatchObject({ label: 'Orders DB', kind: 'cylinder', subgraph: null });
    expect(n.retry.kind).toBe('ellipse');
    expect(n.mail).toMatchObject({ kind: 'hexagon', subgraph: 'back' });
    const e = (a: string, b: string) => g.edges.find((x) => x.from === a && x.to === b)!;
    expect(e('pay', 'ship').label).toBe('Yes');
    expect(e('pay', 'retry').label).toBe('No');
    expect(e('retry', 'cart').dashed).toBe(true);
    expect(e('ship', 'mail').thick).toBe(true);
    expect(e('A', 'C')).toBeTruthy();
    expect(e('B', 'C')).toBeTruthy();
    expect(e('C', 'D').arrowEnd).toBe('none');
    expect(g.subgraphs).toEqual([{ id: 'back', title: 'Back office', parent: null }]);
  });
  it('lays out in ranks along the direction, with no overlaps', () => {
    const g = parseMermaid('flowchart TD\nA-->B\nA-->C\nB-->D\nC-->D\nD-->A')!;
    const shapes = layoutMermaid(g);
    const box = (id: string) => shapes.find((s) => s.id === `n:${id}`)!;
    expect(box('A').y!).toBeLessThan(box('B').y!);
    expect(box('B').y).toBe(box('C').y);
    expect(box('D').y!).toBeGreaterThan(box('B').y!);
    const geo = shapes.filter((s) => s.type === 'geo');
    for (const a of geo) for (const b of geo) {
      if (a === b) continue;
      const overlap = a.x! < b.x! + b.w! && b.x! < a.x! + a.w! && a.y! < b.y! + b.h! && b.y! < a.y! + a.h!;
      expect(overlap).toBe(false);
    }
    const lr = layoutMermaid(parseMermaid('flowchart LR\nA-->B')!);
    expect(lr.find((s) => s.id === 'n:A')!.x!).toBeLessThan(lr.find((s) => s.id === 'n:B')!.x!);
  });
  it('an edge that skips a rank gets its own lane: it never runs through the node in between', () => {
    for (const dir of ['TD', 'LR'] as const) {
      const out = layoutMermaid(parseMermaid(`flowchart ${dir}\n  A --> B --> C\n  A -->|skip| C`)!);
      const box = (id: string) => out.find((s) => s.id === `n:${id}`)!;
      const a = box('A'); const b = box('B'); const c = box('C');
      if (dir === 'TD') {
        const x = a.x! + a.w! / 2;
        expect(x).toBe(c.x! + c.w! / 2);
        expect(x < b.x! || x > b.x! + b.w!).toBe(true);
      } else {
        const y = a.y! + a.h! / 2;
        expect(y).toBe(c.y! + c.h! / 2);
        expect(y < b.y! || y > b.y! + b.h!).toBe(true);
      }
    }
  });

  it('inserts as editable shapes and bound connectors in one undo step, centred on the point, and the doc stays valid', () => {
    const scene = newScene();
    const top = insertMermaid(scene, CHECKOUT, { x: 1000, y: 500 })!;
    expect(top.length).toBeGreaterThan(0);
    const all = scene.all();
    const geo = all.filter((s) => s.type === 'geo');
    expect(geo.length).toBe(10);
    const conns = all.filter((s) => s.type === 'connector');
    expect(conns.every((c) => isBound(c.from) && isBound(c.to))).toBe(true);
    expect(conns.find((c) => c.text === 'Yes')).toBeTruthy();
    const frame = all.find((s) => s.type === 'frame')!;
    expect(frame.text).toBe('Back office');
    expect(all.find((s) => s.text === 'Email')!.parent).toBe(frame.id);
    const xs = geo.map((s) => s.x + s.w / 2);
    expect(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - 1000)).toBeLessThan(200);
    expect(validateDiagramDoc(scene.doc)).toEqual({ ok: true });
    scene.undo();
    expect(scene.all().length).toBe(0);
    expect(insertMermaid(scene, 'not mermaid', { x: 0, y: 0 })).toBeNull();
  });
  it('exports a board as Mermaid that parses back to the same nodes, edges and labels', () => {
    const scene = newScene();
    insertMermaid(scene, CHECKOUT, { x: 0, y: 0 });
    const text = diagramToMermaid(scene.all());
    expect(text.startsWith('flowchart ')).toBe(true);
    const g = parseMermaid(text)!;
    const labels = (xs: { label: string }[]) => xs.map((x) => x.label).sort();
    expect(labels(g.nodes)).toEqual(scene.all().filter((s) => s.type === 'geo').map((s) => s.text).sort());
    expect(g.edges.length).toBe(scene.all().filter((s) => s.type === 'connector').length);
    expect(g.edges.map((e) => e.label).filter(Boolean).sort()).toEqual(['No', 'Yes']);
    expect(g.edges.filter((e) => e.dashed).length).toBe(1);
    expect(g.subgraphs.map((s) => s.title)).toEqual(['Back office']);
    expect(g.nodes.find((x) => x.label === 'Email')!.subgraph).toBe(g.subgraphs[0].id);
    expect(g.nodes.find((x) => x.label === 'Paid?')!.kind).toBe('diamond');
  });
  it('escapes quotes, pipes and semicolons in labels so they survive the trip', () => {
    const scene = newScene();
    const a = scene.create({ type: 'geo', x: 0, y: 0, text: 'Say "hi"; ok' });
    const b = scene.create({ type: 'geo', x: 0, y: 200, text: 'Two\nlines' });
    scene.create({ type: 'connector', from: { shape: a, anchor: 'auto' }, to: { shape: b, anchor: 'auto' }, text: 'a|b; "c"' });
    const g = parseMermaid(diagramToMermaid(scene.all()))!;
    expect(g.nodes.map((n) => n.label).sort()).toEqual(['Say "hi"; ok', 'Two\nlines']);
    expect(g.edges[0].label).toBe('a|b; "c"');
  });
  it('exports a selection with the contents of a selected section only', () => {
    const scene = newScene();
    insertMermaid(scene, CHECKOUT, { x: 0, y: 0 });
    const frame = scene.all().find((s) => s.type === 'frame')!;
    const g = parseMermaid(diagramToMermaid(scene.all(), [frame.id]))!;
    expect(g.nodes.map((n) => n.label)).toEqual(['Email']);
    expect(g.edges).toEqual([]);
  });
});
