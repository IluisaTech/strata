/**
 * Diagram as code: Mermaid flowcharts in and out (Miro, Lucid and Excalidraw import Mermaid; draw.io round-trips
 * it). A pasted or imported flowchart becomes ordinary shapes and bound connectors, laid out in layers, so it is
 * edited like anything drawn by hand; a board's flowchart goes back out as Mermaid text.
 *
 * Only the flowchart dialect (`flowchart` / `graph`) is read. Styling lines (classDef, style, click, linkStyle,
 * class) are skipped: the board has its own colours.
 */
import type { DiagramScene } from './scene';
import { isBound, type GeoKind, type Shape, type ShapeInput } from './schema';
import type { Vec } from './geometry';

export type MermaidDirection = 'TB' | 'BT' | 'LR' | 'RL';
export interface MermaidNode { id: string; label: string; kind: GeoKind; subgraph: string | null }
export interface MermaidEdge {
  from: string; to: string; label: string; dashed: boolean; thick: boolean;
  arrowStart: 'none' | 'arrow' | 'dot'; arrowEnd: 'none' | 'arrow' | 'dot';
}
export interface MermaidSubgraph { id: string; title: string; parent: string | null }
export interface MermaidGraph { direction: MermaidDirection; nodes: MermaidNode[]; edges: MermaidEdge[]; subgraphs: MermaidSubgraph[] }

const HEADER = /^(flowchart|graph)(\s+(TD|TB|BT|LR|RL))?\s*;?\s*$/i;

/** Lines without `%%` comments, split on `;` (Mermaid allows both). Empty lines dropped. */
function statements(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.replace(/%%.*$/, '');
    // A `;` inside a quoted label is text, not a separator.
    let cur = '';
    let quoted = false;
    for (const ch of line) {
      if (ch === '"') quoted = !quoted;
      if (ch === ';' && !quoted) { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  return out;
}

/** True when the text's first statement is a Mermaid flowchart header (`flowchart LR`, `graph TD`…). */
export function isMermaidFlowchart(text: string): boolean {
  const first = statements(text.slice(0, 4000))[0];
  return !!first && HEADER.test(first);
}

const decode = (s: string) => s
  .replace(/<br\s*\/?>/gi, '\n').replace(/#quot;/g, '"').replace(/#amp;/g, '&').replace(/#lt;/g, '<').replace(/#gt;/g, '>')
  .replace(/#124;/g, '|').replace(/#59;/g, ';').trim();

/** Open → [close, kind]. Longer openers first, so `((` wins over `(`. */
const SHAPES: [string, string, GeoKind][] = [
  ['(((', ')))', 'ellipse'], ['([', '])', 'rect'], ['[[', ']]', 'rect'], ['[(', ')]', 'cylinder'], ['((', '))', 'ellipse'],
  ['{{', '}}', 'hexagon'], ['[/', '/]', 'parallelogram'], ['[\\', '\\]', 'parallelogram'], ['[/', '\\]', 'rect'], ['[\\', '/]', 'rect'],
  ['[', ']', 'rect'], ['(', ')', 'rect'], ['{', '}', 'diamond'], ['>', ']', 'rect'],
];

interface Cursor { s: string; i: number }
const skip = (c: Cursor) => { while (c.i < c.s.length && /\s/.test(c.s[c.i])) c.i++; };

/** A node id: word characters, plus a hyphen that is not the start of an edge (`api-gw`, not `A-->B`). */
function readId(c: Cursor): string | null {
  const start = c.i;
  while (c.i < c.s.length) {
    const ch = c.s[c.i];
    if (/[\wÀ-￿]/.test(ch)) { c.i++; continue; }
    if (ch === '-' && c.i > start && /[\w]/.test(c.s[c.i + 1] ?? '')) { c.i++; continue; }
    break;
  }
  return c.i > start ? c.s.slice(start, c.i) : null;
}

function readNode(c: Cursor): { id: string; label?: string; kind?: GeoKind } | null {
  skip(c);
  const id = readId(c);
  if (!id) return null;
  let label: string | undefined;
  let kind: GeoKind | undefined;
  for (const [open, close, k] of SHAPES) {
    if (!c.s.startsWith(open, c.i)) continue;
    let j = c.i + open.length;
    let body: string;
    if (c.s[j] === '"') {
      const q = c.s.indexOf('"', j + 1);
      if (q < 0) continue;
      body = c.s.slice(j + 1, q);
      j = q + 1;
      if (!c.s.startsWith(close, j)) continue;
    } else {
      const e = c.s.indexOf(close, j);
      if (e < 0) continue;
      body = c.s.slice(j, e);
      j = e;
    }
    c.i = j + close.length;
    label = decode(body.replace(/^`|`$/g, ''));
    kind = k;
    break;
  }
  // `A:::className` styles a node; the board ignores it.
  const cls = /^:::[\w-]+/.exec(c.s.slice(c.i));
  if (cls) c.i += cls[0].length;
  return { id, label, kind };
}

const TEXT_EDGE = /^(<?)(--|==|-\.)\s+([^\s|>\-=.][^|>]*?)\s+(-->|---|==>|===|\.->|\.-|--[ox]|==[ox])/;
const EDGE = /^<?(?:-\.+-[>ox]?|-{2,}[>ox]|-{3,}|={2,}[>ox]|={3,})/;

function readEdge(c: Cursor): Omit<MermaidEdge, 'from' | 'to'> | null {
  skip(c);
  const rest = c.s.slice(c.i);
  let token: string;
  let label = '';
  const t = TEXT_EDGE.exec(rest);
  if (t) {
    token = t[1] + t[2] + t[4];
    label = decode(t[3]);
    c.i += t[0].length;
  } else {
    const m = EDGE.exec(rest);
    if (!m) return null;
    token = m[0];
    c.i += m[0].length;
    skip(c);
    const p = /^\|([^|]*)\|/.exec(c.s.slice(c.i));
    if (p) { label = decode(p[1].replace(/^"|"$/g, '')); c.i += p[0].length; }
  }
  const head = (ch: string | undefined) => (ch === '>' || ch === 'x' ? 'arrow' : ch === 'o' ? 'dot' : 'none');
  return {
    label,
    dashed: token.includes('.'),
    thick: token.includes('='),
    arrowStart: token.startsWith('<') ? 'arrow' : 'none',
    arrowEnd: head(token[token.length - 1]) as MermaidEdge['arrowEnd'],
  };
}

/** Parse a Mermaid flowchart; null when the text is not one (or has nothing in it). */
export function parseMermaid(text: string): MermaidGraph | null {
  const lines = statements(text);
  const h = lines[0] ? HEADER.exec(lines[0]) : null;
  if (!h) return null;
  const dir = (h[3] ?? 'TB').toUpperCase();
  const direction: MermaidDirection = dir === 'TD' ? 'TB' : (dir as MermaidDirection);
  const nodes = new Map<string, MermaidNode>();
  const edges: MermaidEdge[] = [];
  const subgraphs: MermaidSubgraph[] = [];
  const stack: string[] = [];
  let anon = 0;
  const touch = (n: { id: string; label?: string; kind?: GeoKind }) => {
    const cur = nodes.get(n.id);
    if (!cur) nodes.set(n.id, { id: n.id, label: n.label ?? n.id, kind: n.kind ?? 'rect', subgraph: stack[stack.length - 1] ?? null });
    else if (n.label !== undefined) { cur.label = n.label; cur.kind = n.kind ?? cur.kind; }
  };
  for (const line of lines.slice(1)) {
    if (/^(classDef|class|style|click|linkStyle|direction|accTitle|accDescr)\b/.test(line)) continue;
    const sg = /^subgraph\b\s*(.*)$/.exec(line);
    if (sg) {
      const body = sg[1].trim();
      let id: string;
      let title: string;
      const m = /^([\w-]+)\s*\[\s*"?([^\]"]*)"?\s*\]$/.exec(body);
      if (m) { id = m[1]; title = decode(m[2]); }
      else if (/^[\w-]+$/.test(body)) { id = body; title = body; }
      else { anon += 1; id = `subgraph${anon}`; title = decode(body.replace(/^"|"$/g, '')) || id; }
      subgraphs.push({ id, title, parent: stack[stack.length - 1] ?? null });
      stack.push(id);
      continue;
    }
    if (/^end$/.test(line)) { stack.pop(); continue; }
    const c: Cursor = { s: line, i: 0 };
    const group = (): string[] | null => {
      const out: string[] = [];
      for (;;) {
        const n = readNode(c);
        if (!n) return out.length ? out : null;
        touch(n);
        out.push(n.id);
        skip(c);
        if (c.s[c.i] !== '&') return out;
        c.i++;
      }
    };
    let left = group();
    if (!left) continue;
    for (;;) {
      const e = readEdge(c);
      if (!e) break;
      const right = group();
      if (!right) break;
      for (const a of left) for (const b of right) edges.push({ from: a, to: b, ...e });
      left = right;
    }
  }
  // An id that names a subgraph is the subgraph (an edge to a section), not a node, unless it was given a label.
  const sgIds = new Set(subgraphs.map((s) => s.id));
  for (const id of sgIds) { const n = nodes.get(id); if (n && n.label === id) nodes.delete(id); }
  if (!nodes.size && !subgraphs.length) return null;
  return { direction, nodes: [...nodes.values()], edges, subgraphs };
}

// ---- layout ---------------------------------------------------------------------------------------------------

const RANK_GAP = 100;
const NODE_GAP = 60;
const FRAME_PAD = 40;
const FRAME_TOP = 36;

/** A node's size from its label: the canvas's defaults, wider for longer labels, taller when it wraps. */
function sizeOf(n: MermaidNode): { w: number; h: number } {
  const longest = Math.max(1, ...n.label.split('\n').map((l) => l.length));
  const lines = n.label.split('\n').length;
  if (n.kind === 'ellipse') { const d = Math.min(240, Math.max(140, longest * 10 + 50)); return { w: d, h: Math.max(d * 0.6, 100) }; }
  if (n.kind === 'diamond') { const w = Math.min(320, Math.max(160, longest * 12 + 80)); return { w, h: Math.max(120, Math.round(w * 0.6) + (lines - 1) * 22) }; }
  const w = Math.min(280, Math.max(160, longest * 9 + 48));
  const perLine = Math.max(1, Math.floor((w - 24) / 10));
  const wrapped = n.label.split('\n').reduce((k, l) => k + Math.max(1, Math.ceil(l.length / perLine)), 0);
  return { w, h: Math.max(n.kind === 'cylinder' ? 100 : 96, wrapped * 24 + 40) };
}

/**
 * Shapes for a parsed flowchart, around (0, 0): layered (each node one rank below its deepest predecessor; cycles
 * broken at the back edge), nodes in a rank ordered by their neighbours' average place (two sweeps, down then
 * up), the direction honoured. Ids are temporary names for `scene.createMany`: nodes `n:<id>`, sections
 * `f:<id>`, connectors `e<i>`. Sections come first so they sit below their contents.
 */
export function layoutMermaid(g: MermaidGraph): ShapeInput[] {
  const ids = g.nodes.map((n) => n.id);
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  const real = g.edges.filter((e) => byId.has(e.from) && byId.has(e.to) && e.from !== e.to);
  const outEdges = new Map<string, MermaidEdge[]>(ids.map((i) => [i, []]));
  for (const e of real) outEdges.get(e.from)!.push(e);
  // Back edges (found by DFS) do not raise a rank, so a loop back to the start keeps the flow top-down. Iterative,
  // so a long chain pasted from a generator cannot overflow the stack.
  const back = new Set<MermaidEdge>();
  const state = new Map<string, 1 | 2>();
  for (const root of ids) {
    if (state.has(root)) continue;
    state.set(root, 1);
    const stack: { id: string; next: number }[] = [{ id: root, next: 0 }];
    while (stack.length) {
      const top = stack[stack.length - 1];
      const list = outEdges.get(top.id)!;
      if (top.next >= list.length) { state.set(top.id, 2); stack.pop(); continue; }
      const e = list[top.next++];
      const st = state.get(e.to);
      if (st === 1) back.add(e);
      else if (!st) { state.set(e.to, 1); stack.push({ id: e.to, next: 0 }); }
    }
  }
  const fwd = real.filter((e) => !back.has(e));
  const rank = new Map<string, number>(ids.map((i) => [i, 0]));
  // Longest path over a DAG: relax in topological order (Kahn).
  const indeg = new Map<string, number>(ids.map((i) => [i, 0]));
  const fwdOut = new Map<string, string[]>(ids.map((i) => [i, []]));
  for (const e of fwd) { indeg.set(e.to, indeg.get(e.to)! + 1); fwdOut.get(e.from)!.push(e.to); }
  const queue = ids.filter((i) => indeg.get(i) === 0);
  for (let q = 0; q < queue.length; q++) {
    const id = queue[q];
    for (const to of fwdOut.get(id)!) {
      rank.set(to, Math.max(rank.get(to)!, rank.get(id)! + 1));
      indeg.set(to, indeg.get(to)! - 1);
      if (indeg.get(to) === 0) queue.push(to);
    }
  }
  const ranks: string[][] = [];
  for (const id of ids) (ranks[rank.get(id)!] ??= []).push(id);
  for (let i = 0; i < ranks.length; i++) ranks[i] ??= [];
  const preds = new Map<string, string[]>(ids.map((i) => [i, []]));
  const succs = new Map<string, string[]>(ids.map((i) => [i, []]));
  // An edge that skips ranks gets a stand-in in every rank it crosses, so ordering and placement keep a lane open
  // for it and it never runs through a node in between (A -> B -> C plus A -> C).
  const lanes = new Set<string>();
  fwd.forEach((e, k) => {
    let prev = e.from;
    for (let r = rank.get(e.from)! + 1; r < rank.get(e.to)!; r++) {
      const v = `\u0000${k}:${r}`;
      lanes.add(v);
      ranks[r].push(v);
      preds.set(v, [prev]);
      succs.set(v, []);
      succs.get(prev)!.push(v);
      prev = v;
    }
    preds.get(e.to)!.push(prev);
    succs.get(prev)!.push(e.to);
  });
  const order = new Map<string, number>();
  const number = () => ranks.forEach((r) => r.forEach((id, i) => order.set(id, i)));
  number();
  const bary = (r: string[], near: Map<string, string[]>) => {
    const score = new Map(r.map((id, i) => {
      const ns = near.get(id)!;
      return [id, ns.length ? ns.reduce((n, x) => n + order.get(x)!, 0) / ns.length : i];
    }));
    r.sort((a, b) => score.get(a)! - score.get(b)!);
    r.forEach((id, i) => order.set(id, i));
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < ranks.length; i++) bary(ranks[i], preds);
    for (let i = ranks.length - 2; i >= 0; i--) bary(ranks[i], succs);
  }
  // Place: ranks along the main axis, each rank centred on the cross axis.
  const horizontal = g.direction === 'LR' || g.direction === 'RL';
  const sizes = new Map(g.nodes.map((n) => [n.id, sizeOf(n)]));
  const laneSize = { w: Math.max(0, ...[...sizes.values()].map((x) => x.w)), h: Math.max(0, ...[...sizes.values()].map((x) => x.h)) };
  for (const v of lanes) sizes.set(v, horizontal ? { w: 0, h: laneSize.h } : { w: laneSize.w, h: 0 });
  const along = (id: string) => (horizontal ? sizes.get(id)!.w : sizes.get(id)!.h);
  const across = (id: string) => (horizontal ? sizes.get(id)!.h : sizes.get(id)!.w);
  const pos = new Map<string, Vec>();
  let main = 0;
  for (const r of ranks) {
    const depth = Math.max(0, ...r.map(along));
    const width = r.reduce((n, id) => n + across(id), 0) + NODE_GAP * Math.max(0, r.length - 1);
    let cross = -width / 2;
    for (const id of r) {
      const c = { main: main + depth / 2, cross: cross + across(id) / 2 };
      pos.set(id, horizontal ? { x: c.main, y: c.cross } : { x: c.cross, y: c.main });
      cross += across(id) + NODE_GAP;
    }
    main += depth + RANK_GAP;
  }
  const flip = g.direction === 'BT' || g.direction === 'RL';
  const shapes: ShapeInput[] = [];
  const nodeInputs: ShapeInput[] = g.nodes.map((n) => {
    const p = pos.get(n.id)!;
    const s = sizes.get(n.id)!;
    const cx = flip && horizontal ? -p.x : p.x;
    const cy = flip && !horizontal ? -p.y : p.y;
    return {
      id: `n:${n.id}`, type: 'geo', kind: n.kind, text: n.label,
      x: Math.round(cx - s.w / 2), y: Math.round(cy - s.h / 2), w: s.w, h: s.h,
      parent: n.subgraph ? `f:${n.subgraph}` : null,
    } as ShapeInput;
  });
  // Sections: the box round their nodes and inner sections (deepest first), outermost first in the output.
  const boxes = new Map<string, { x0: number; y0: number; x1: number; y1: number }>();
  const depthOf = (id: string): number => { const s = g.subgraphs.find((x) => x.id === id); return s?.parent ? 1 + depthOf(s.parent) : 0; };
  const sgs = [...g.subgraphs].sort((a, b) => depthOf(b.id) - depthOf(a.id));
  for (const sg of sgs) {
    const parts = [
      ...nodeInputs.filter((n) => n.parent === `f:${sg.id}`).map((n) => ({ x0: n.x!, y0: n.y!, x1: n.x! + n.w!, y1: n.y! + n.h! })),
      ...g.subgraphs.filter((x) => x.parent === sg.id).map((x) => boxes.get(x.id)).filter((b): b is NonNullable<typeof b> => !!b),
    ];
    if (!parts.length) continue;
    boxes.set(sg.id, {
      x0: Math.min(...parts.map((b) => b.x0)) - FRAME_PAD, y0: Math.min(...parts.map((b) => b.y0)) - FRAME_PAD - FRAME_TOP,
      x1: Math.max(...parts.map((b) => b.x1)) + FRAME_PAD, y1: Math.max(...parts.map((b) => b.y1)) + FRAME_PAD,
    });
  }
  for (const sg of [...sgs].reverse()) {
    const b = boxes.get(sg.id);
    if (!b) continue;
    shapes.push({
      id: `f:${sg.id}`, type: 'frame', text: sg.title,
      x: Math.round(b.x0), y: Math.round(b.y0), w: Math.round(b.x1 - b.x0), h: Math.round(b.y1 - b.y0),
      parent: sg.parent && boxes.has(sg.parent) ? `f:${sg.parent}` : null,
    });
  }
  shapes.push(...nodeInputs);
  const end = (id: string) => (byId.has(id) ? `n:${id}` : boxes.has(id) ? `f:${id}` : null);
  g.edges.forEach((e, i) => {
    const a = end(e.from); const b = end(e.to);
    if (!a || !b || a === b) return;
    shapes.push({
      id: `e${i}`, type: 'connector', route: 'elbow', text: e.label,
      from: { shape: a, anchor: 'auto' }, to: { shape: b, anchor: 'auto' },
      arrowStart: e.arrowStart, arrowEnd: e.arrowEnd, dash: e.dashed ? 'dashed' : 'solid', ...(e.thick ? { strokeW: 3 } : {}),
    });
  });
  return shapes;
}

/**
 * Parse `text` and add it to the board centred on `at`, as one undo step. Returns the ids of the top-level shapes
 * it made (the new selection, as a paste returns), or null when the text is not a Mermaid flowchart.
 */
export function insertMermaid(scene: DiagramScene, text: string, at: Vec): string[] | null {
  const g = parseMermaid(text);
  if (!g) return null;
  const inputs = layoutMermaid(g);
  const boxes = inputs.filter((s) => s.type !== 'connector');
  if (!boxes.length) return null;
  const x0 = Math.min(...boxes.map((s) => s.x!)); const x1 = Math.max(...boxes.map((s) => s.x! + s.w!));
  const y0 = Math.min(...boxes.map((s) => s.y!)); const y1 = Math.max(...boxes.map((s) => s.y! + s.h!));
  const dx = Math.round(at.x - (x0 + x1) / 2); const dy = Math.round(at.y - (y0 + y1) / 2);
  const placed = inputs.map((s) => (s.type === 'connector' ? s : { ...s, x: s.x! + dx, y: s.y! + dy }));
  scene.stopCapturing();
  const ids = scene.createMany(placed);
  scene.stopCapturing();
  return placed.filter((s) => !s.parent).map((s) => ids.get(s.id!)!).filter(Boolean);
}

// ---- export ---------------------------------------------------------------------------------------------------

const label = (t: string) => `"${t.trim().replace(/"/g, '#quot;').replace(/\n/g, '<br>')}"`;
// Quoted, so a `;` or an entity's `;` in the label is not read as the end of the statement.
const edgeLabel = (t: string) => `"${t.trim().replace(/\|/g, '#124;').replace(/"/g, '#quot;').replace(/\n/g, ' ')}"`;

function nodeSyntax(s: Shape): [string, string] {
  if (s.type !== 'geo') return ['[', ']'];
  switch (s.kind) {
    case 'ellipse': return ['((', '))'];
    case 'diamond': return ['{', '}'];
    case 'hexagon': return ['{{', '}}'];
    case 'cylinder': return ['[(', ')]'];
    case 'parallelogram': return ['[/', '/]'];
    default: return ['[', ']'];
  }
}

/**
 * The board (or the shapes in `ids`, with the contents of selected sections) as a Mermaid flowchart: sticky, geo
 * and text shapes are nodes, sections are subgraphs, connectors bound at both ends are edges with their labels.
 * `TD`, or `LR` when the drawing is wider than tall. Node ids are `n1, n2…` in reading order, so the text is
 * stable for the same board.
 */
export function diagramToMermaid(shapes: readonly Shape[], ids?: readonly string[]): string {
  const byId = new Map(shapes.map((s) => [s.id, s]));
  let keep: Set<string>;
  if (ids) {
    keep = new Set(ids);
    // A selected section takes everything inside it.
    let grew = true;
    while (grew) { grew = false; for (const s of shapes) if (s.parent && keep.has(s.parent) && !keep.has(s.id)) { keep.add(s.id); grew = true; } }
  } else keep = new Set(shapes.map((s) => s.id));
  const reading = (a: Shape, b: Shape) => Math.round(a.y / 40) - Math.round(b.y / 40) || a.x - b.x;
  const nodes = shapes.filter((s) => keep.has(s.id) && (s.type === 'geo' || s.type === 'sticky' || s.type === 'text')).sort(reading);
  const frames = shapes.filter((s) => keep.has(s.id) && s.type === 'frame').sort(reading);
  const name = new Map<string, string>();
  nodes.forEach((s, i) => name.set(s.id, `n${i + 1}`));
  frames.forEach((s, i) => name.set(s.id, `s${i + 1}`));
  const boxes = [...nodes, ...frames];
  const wide = boxes.length
    ? Math.max(...boxes.map((s) => s.x + s.w)) - Math.min(...boxes.map((s) => s.x)) > Math.max(...boxes.map((s) => s.y + s.h)) - Math.min(...boxes.map((s) => s.y))
    : false;
  const lines = [`flowchart ${wide ? 'LR' : 'TD'}`];
  /** The nearest exported section containing `s` (a section that was not exported is skipped over). */
  const home = (s: Shape): string | null => {
    let p = s.parent;
    while (p) { if (name.has(p) && byId.get(p)?.type === 'frame') return p; p = byId.get(p)?.parent ?? null; }
    return null;
  };
  const emit = (parent: string | null, indent: string) => {
    for (const f of frames.filter((x) => home(x) === parent)) {
      lines.push(`${indent}subgraph ${name.get(f.id)} [${label(f.text || 'Section')}]`);
      emit(f.id, `${indent}  `);
      lines.push(`${indent}end`);
    }
    for (const n of nodes.filter((x) => home(x) === parent)) {
      const [o, c] = nodeSyntax(n);
      lines.push(`${indent}${name.get(n.id)}${o}${label(n.text || ' ')}${c}`);
    }
  };
  emit(null, '  ');
  for (const c of shapes) {
    if (c.type !== 'connector' || !isBound(c.from) || !isBound(c.to)) continue;
    const a = name.get(c.from.shape); const b = name.get(c.to.shape);
    if (!a || !b || (ids && !keep.has(c.id) && !(keep.has(c.from.shape) && keep.has(c.to.shape)))) continue;
    const dashed = c.dash === 'dashed' || c.dash === 'dotted';
    const end = (c.arrowEnd ?? 'arrow') === 'arrow' ? '>' : c.arrowEnd === 'dot' ? 'o' : '';
    let token = dashed ? `-.-${end}` : end ? `--${end}` : '---';
    if (c.arrowStart === 'arrow') token = `<${token}`;
    lines.push(`  ${a} ${token}${c.text.trim() ? `|${edgeLabel(c.text)}|` : ''} ${b}`);
  }
  return `${lines.join('\n')}\n`;
}
