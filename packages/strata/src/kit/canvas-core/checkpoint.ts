/**
 * `CanvasCore.checkpoint`: what a diagram yields at a checkpoint, headless.
 *  - `diagramToJSON` / `diagramFromJSON`: the documented `.iluisa-diagram.json`
 *    (the schema as JSON), the offramp and the engine's checkpoint mirror (stable key
 *    order, shapes in z-order).
 *  - `diagramOutline`: text per shape, refs and frame boxes (backlinks, search,
 *    the accessible outline).
 *  - `diagramToSvg`: a plain SVG of a page or one frame (thumbnails and embeds).
 */
import * as Y from 'yjs';
import { compareOrder } from './fractional';
import { center, connectorPath, curvePath, geoPath, polylinePath, fixed2, shapeBounds, strokePath, unionBoxes, type Box, type Vec } from './geometry';
import { CLIP_MARK, pasteClip } from './clipboard';
import { DiagramScene, readShape } from './scene';
import { FONT_PX, LIMITS, SCHEMA_VERSION, decodePoints, isBound, type Shape } from './schema';
import { validateShape } from './validate';

export const DIAGRAM_FORMAT = 'iluisa-diagram';

export interface DiagramJSON {
  format: typeof DIAGRAM_FORMAT;
  schema: number;
  meta: Record<string, unknown>;
  pages: { id: string; name: string; index: string }[];
  shapes: Shape[];
}

const KEY_ORDER: (keyof Shape)[] = [
  'id', 'type', 'page', 'parent', 'index', 'x', 'y', 'w', 'h', 'rot', 'locked', 'text', 'color', 'size', 'align', 'ref', 'kind',
  'from', 'to', 'route', 'arrowStart', 'arrowEnd', 'dash', 'fallback', 'pts', 'strokeW', 'clip', 'group',
];

function ordered(s: Shape): Shape {
  const o: Record<string, unknown> = {};
  for (const k of KEY_ORDER) if (s[k] !== undefined) o[k] = s[k];
  return o as unknown as Shape;
}

export function diagramToJSON(doc: Y.Doc): DiagramJSON {
  const meta: Record<string, unknown> = {};
  const m = doc.getMap('meta');
  for (const k of [...m.keys()].sort()) meta[k] = m.get(k);
  const pages = [...(doc.getMap('pages') as Y.Map<Y.Map<unknown>>).entries()]
    .map(([id, p]) => ({ id, name: String(p.get('name') ?? ''), index: String(p.get('index') ?? 'a0') }))
    .sort((a, b) => compareOrder(a, b));
  const shapes: Shape[] = [];
  (doc.getMap('shapes') as Y.Map<Y.Map<unknown>>).forEach((v, id) => {
    const s = v instanceof Y.Map ? readShape(id, v) : null;
    if (s) shapes.push(ordered(s));
  });
  shapes.sort((a, b) => (a.page < b.page ? -1 : a.page > b.page ? 1 : compareOrder(a, b)));
  return { format: DIAGRAM_FORMAT, schema: SCHEMA_VERSION, meta, pages, shapes };
}

/** The checkpoint mirror: `.iluisa-diagram.json` text. */
export function diagramMirror(doc: Y.Doc): string {
  return `${JSON.stringify(diagramToJSON(doc), null, 1)}\n`;
}

/** Load a `.iluisa-diagram.json` into an empty document (import, templates, restore into a fresh doc). */
export function diagramFromJSON(doc: Y.Doc, json: DiagramJSON, origin?: unknown): void {
  if (json.format !== DIAGRAM_FORMAT) throw new Error('not an iluisa-diagram document');
  doc.transact(() => {
    const meta = doc.getMap('meta');
    for (const [k, v] of Object.entries(json.meta)) meta.set(k, v);
    const pages = doc.getMap('pages');
    for (const p of json.pages) {
      const m = new Y.Map<unknown>();
      m.set('id', p.id); m.set('name', p.name); m.set('index', p.index);
      pages.set(p.id, m);
    }
    const shapes = doc.getMap('shapes');
    for (const s of json.shapes) {
      const m = new Y.Map<unknown>();
      for (const [k, v] of Object.entries(s)) {
        if (k === 'text') continue;
        if (k === 'locked' && v === false) continue;
        if (v !== undefined) m.set(k, v);
      }
      m.set('text', new Y.Text(s.text ?? ''));
      shapes.set(s.id, m);
    }
  }, origin);
}

export interface OutlineFrame { id: string; title: string; box: Box; shapes: OutlineShape[] }
export interface OutlineShape { id: string; type: Shape['type']; text: string; ref?: string; connectedTo: string[] }
export interface DiagramOutline {
  frames: OutlineFrame[];
  /** Shapes on the page root, not in any frame. */
  loose: OutlineShape[];
  refs: { shape: string; ref: string }[];
}

/** Reading order: top to bottom, then left to right (rows of 40 world px). */
const reading = (a: Shape, b: Shape) => Math.round(a.y / 40) - Math.round(b.y / 40) || a.x - b.x;

export function diagramOutline(doc: Y.Doc): DiagramOutline {
  const scene = new DiagramScene(doc);
  try {
    const all = scene.all();
    const links = new Map<string, Set<string>>();
    for (const c of all) {
      if (c.type !== 'connector' || !isBound(c.from) || !isBound(c.to)) continue;
      const a = c.from.shape; const b = c.to.shape;
      if (!links.has(a)) links.set(a, new Set());
      if (!links.has(b)) links.set(b, new Set());
      links.get(a)!.add(b); links.get(b)!.add(a);
    }
    const toOutline = (s: Shape): OutlineShape => ({
      id: s.id, type: s.type, text: s.text, ...(s.ref ? { ref: s.ref } : {}), connectedTo: [...(links.get(s.id) ?? [])],
    });
    const content = (s: Shape) => s.type !== 'connector' && s.type !== 'frame';
    const frames: OutlineFrame[] = all.filter((s) => s.type === 'frame').sort(reading).map((f) => ({
      id: f.id, title: f.text, box: { x: f.x, y: f.y, w: f.w, h: f.h },
      shapes: all.filter((s) => content(s) && scene.effectiveParent(s.id) === f.id).sort(reading).map(toOutline),
    }));
    const loose = all.filter((s) => content(s) && scene.effectiveParent(s.id) === null).sort(reading).map(toOutline);
    const refs = all.filter((s) => s.ref).map((s) => ({ shape: s.id, ref: s.ref! }));
    return { frames, loose, refs };
  } finally {
    scene.destroy();
  }
}

/** A sentence for one shape, for screen readers ("Sticky “Retry on 429”, connected to “Rate limiter”"). */
export function describeShape(s: Shape, get: (id: string) => Shape | undefined): string {
  const noun = s.type === 'geo' ? (s.kind === 'rect' || !s.kind ? 'Rectangle' : s.kind[0].toUpperCase() + s.kind.slice(1))
    : s.type === 'draw' ? 'Drawing' : s.type[0].toUpperCase() + s.type.slice(1);
  const label = s.text.trim() ? ` “${s.text.trim().slice(0, 80)}”` : '';
  if (s.type === 'connector') {
    const name = (e: Shape['from']) => (isBound(e) ? `“${(get(e.shape)?.text || 'a shape').trim().slice(0, 40)}”` : 'a point');
    return `Connector${label} from ${name(s.from)} to ${name(s.to)}`;
  }
  return `${noun}${label}`;
}

// ---- SVG ------------------------------------------------------------------------------------------------------

/** The light-theme colours a standalone SVG uses (the live canvas uses the theme's tokens instead). */
export const SVG_FILL: Record<string, string> = {
  yellow: '#fff1a8', orange: '#ffd8b0', pink: '#ffd1e3', violet: '#e3d9ff', blue: '#cfe3ff', teal: '#c6eeea', grey: '#e6e6ea', white: '#ffffff', ink: '#26272d',
};
/** A section's fill: 42% of its colour over white, as `.strata-canvas__frame` mixes it; white and ink stay white. */
function frameTint(color: string | undefined): string {
  if (!color || color === 'white' || color === 'ink') return '#ffffff';
  const hex = SVG_FILL[color] ?? '#ffffff';
  const mix = (i: number) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.42 + 255 * 0.58).toString(16).padStart(2, '0');
  return `#${mix(1)}${mix(3)}${mix(5)}`;
}
/**
 * A section's title as the live canvas draws it: a pill 8px in from the corner, filled with the section's colour
 * (a grey for white and ink), 13px medium text, cut with an ellipsis to the section's width.
 */
function frameChip(s: Shape): string {
  const max = Math.max(24, s.w - 16);
  let label = s.text || 'Section';
  const fits = (t: string) => t.length * 7 + 20 <= max;
  if (!fits(label)) {
    while (label.length > 1 && !fits(`${label}…`)) label = label.slice(0, -1);
    label = `${label.trimEnd()}…`;
  }
  const w = Math.min(max, label.length * 7 + 20);
  const fill = !s.color || s.color === 'white' || s.color === 'ink' ? '#ebebef' : SVG_FILL[s.color] ?? '#ebebef';
  return `<rect class="frame-chip" x="${s.x + 8}" y="${s.y + 8}" width="${w}" height="24" rx="12" fill="${fill}"/>`
    + `<text x="${s.x + 18}" y="${s.y + 24.5}" font-size="13" font-weight="500" fill="#26272d" font-family="Inter, system-ui, sans-serif">${esc(label)}</text>`;
}
export const SVG_STROKE: Record<string, string> = {
  yellow: '#9a6b00', orange: '#c4531f', pink: '#c2477f', violet: '#6a4fc4', blue: '#2a6fc9', teal: '#007a9e', grey: '#666871', white: '#26272d', ink: '#26272d',
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Greedy word wrap to `max` characters a line; a word longer than a line is broken. */
function wrapLines(text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    if (!Number.isFinite(max)) { out.push(para); continue; }
    let line = '';
    for (let word of para.split(/\s+/).filter(Boolean)) {
      while (word.length > max) { if (line) { out.push(line); line = ''; } out.push(word.slice(0, max)); word = word.slice(max); }
      if (!line) line = word;
      else if (line.length + 1 + word.length <= max) line += ` ${word}`;
      else { out.push(line); line = word; }
    }
    out.push(line);
  }
  return out;
}

/** A sticky's largest type, as the canvas sizes it (it then shrinks to fit). */
const STICKY_MAX: Record<string, number> = { s: 14, m: 20, l: 28, xl: 40 };

/**
 * The largest font (from the shape's size down to 10 px) at which the wrapped text fits the box, as the canvas
 * shrinks a sticky's type: an exported label is never cut off (a long label in a rect used to lose its lines).
 */
function fitFont(text: string, max: number, w: number, h: number): number {
  for (let px = max; px > 10; px -= 1) {
    if (wrapLines(text, Math.max(4, Math.floor(w / (px * 0.55)))).length * px * 1.3 <= h) return px;
  }
  return 10;
}

function svgText(s: Shape, x: number, y: number, w: number, h: number): string {
  if (!s.text) return '';
  const size = FONT_PX[s.size ?? 'm'];
  const pad = s.type === 'sticky' ? 16 : 10;
  const px = s.type === 'text' ? size : fitFont(s.text, s.type === 'sticky' ? STICKY_MAX[s.size ?? 'm'] : size, w - pad * 2, h - pad * 2);
  // Wrapped to the shape's width (an average glyph is ~0.55em), as the canvas wraps it; the font shrinks to fit
  // the height instead of dropping lines.
  const fits = s.type === 'text' ? Infinity : Math.max(4, Math.floor((w - pad * 2) / (px * 0.55)));
  const lines = wrapLines(s.text, fits).slice(0, s.type === 'text' ? 40 : 200);
  const anchor = s.align === 'middle' || s.type === 'geo' ? 'middle' : 'start';
  const tx = anchor === 'middle' ? x + w / 2 : x + 12;
  const total = lines.length * px * 1.3;
  const centred = s.type === 'geo' || (s.type === 'sticky' && s.align === 'middle');
  const ty0 = centred ? y + h / 2 - total / 2 + px * 0.95 : y + 12 + px;
  return lines.map((l, i) => `<text x="${fixed2(tx)}" y="${fixed2(ty0 + i * px * 1.3)}" font-size="${px}" text-anchor="${anchor}" fill="#26272d" font-family="Inter, system-ui, sans-serif">${esc(l)}</text>`).join('');
}

/** The point halfway along a polyline (where the canvas puts a connector's label). */
function halfway(pts: { x: number; y: number }[]): { x: number; y: number } {
  if (pts.length < 2) return pts[0] ?? { x: 0, y: 0 };
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let half = total / 2;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (half <= seg) { const t = seg ? half / seg : 0; return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t }; }
    half -= seg;
  }
  return pts[pts.length - 1];
}

/** A connector's label as the canvas draws it: a white pill on the line's midpoint (one line per text line). */
function connectorLabel(text: string, at: { x: number; y: number }): string {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return '';
  const px = 14;
  const w = Math.max(...lines.map((l) => l.length)) * px * 0.55 + 16;
  const h = lines.length * px * 1.3 + 8;
  const top = at.y - h / 2;
  return `<g class="connector-label"><rect x="${fixed2(at.x - w / 2)}" y="${fixed2(top)}" width="${fixed2(w)}" height="${fixed2(h)}" rx="6" fill="#ffffff"/>`
    + lines.map((l, i) => `<text x="${fixed2(at.x)}" y="${fixed2(top + 4 + px + i * px * 1.3 - 2)}" font-size="${px}" text-anchor="middle" fill="#26272d" font-family="Inter, system-ui, sans-serif">${esc(l)}</text>`).join('')
    + '</g>';
}

const dashArray = (d: Shape['dash']) => (d === 'dashed' ? ' stroke-dasharray="8 6"' : d === 'dotted' ? ' stroke-dasharray="2 5"' : '');

/** The curve's second control point (see `curvePath`): the direction the line arrives from. */
function curveTangentFrom(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.abs(dx) >= Math.abs(dy) ? { x: b.x - dx / 2, y: b.y } : { x: b.x, y: b.y - dy / 2 };
}

/** A filled arrowhead with its tip on `tip`, pointing away from `from`. */
function arrowHead(from: { x: number; y: number }, tip: { x: number; y: number }, fill: string): string {
  const len = Math.hypot(tip.x - from.x, tip.y - from.y) || 1;
  const ux = (tip.x - from.x) / len;
  const uy = (tip.y - from.y) / len;
  const L = 12;
  const W = 6;
  const bx = tip.x - ux * L;
  const by = tip.y - uy * L;
  return `<path d="M${fixed2(tip.x)} ${fixed2(tip.y)}L${fixed2(bx - uy * W)} ${fixed2(by + ux * W)}L${fixed2(bx + uy * W)} ${fixed2(by - ux * W)}Z" fill="${fill}"/>`;
}

function svgShape(s: Shape, get: (id: string) => Shape | undefined): string {
  const c = center(s);
  const tf = s.rot ? ` transform="rotate(${fixed2((s.rot * 180) / Math.PI)} ${fixed2(c.x)} ${fixed2(c.y)})"` : '';
  const fill = SVG_FILL[s.color ?? 'white'];
  const stroke = SVG_STROKE[s.color ?? 'white'];
  switch (s.type) {
    case 'sticky':
      return `<g${tf}><rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="4" fill="${fill}"/>${svgText(s, s.x, s.y, s.w, s.h)}</g>`;
    case 'geo':
      return `<g${tf}><path transform="translate(${s.x} ${s.y})" d="${geoPath(s.kind, s.w, s.h)}" fill="${fill}" stroke="${stroke}" stroke-width="${s.strokeW ?? 2}"${dashArray(s.dash)}/>${svgText(s, s.x, s.y, s.w, s.h)}</g>`;
    case 'text':
      return `<g${tf}>${svgText({ ...s, type: 'text' }, s.x - 12, s.y - 12, s.w, s.h)}</g>`;
    case 'frame':
      // The section as the canvas draws it: a light tint of its colour and the title chip inside (thumbnails match the board).
      return `<g><rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="8" fill="${frameTint(s.color)}" stroke="#d4d4da"/>${frameChip(s)}</g>`;
    case 'draw':
      return `<path transform="translate(${s.x} ${s.y})" d="${strokePath(decodePoints(s.pts))}" fill="none" stroke="${SVG_STROKE[s.color ?? 'ink']}" stroke-width="${s.strokeW ?? 3}" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'connector': {
      const p = connectorPath(s, get);
      const d = s.route === 'curve' ? curvePath(p.start, p.end) : polylinePath(p.points, 8);
      const stroke = SVG_STROKE[s.color ?? 'ink'];
      // The line keeps a fixed width on screen: a thumbnail scales the board down to a fifth and a 2 px line would
      // vanish. The arrowhead is a filled triangle in board units, not a marker: browsers carry the non-scaling
      // stroke into markers and draw them many times too large in a small picture.
      const tail = s.route === 'curve' ? curveTangentFrom(p.start, p.end) : p.points[p.points.length - 2] ?? p.start;
      const lead = s.route === 'curve' ? curveTangentFrom(p.end, p.start) : p.points[1] ?? p.end;
      const cap = (kind: Shape['arrowEnd'], from: { x: number; y: number }, tip: { x: number; y: number }) => (kind === 'arrow'
        ? arrowHead(from, tip, stroke)
        : kind === 'dot' ? `<circle cx="${fixed2(tip.x)}" cy="${fixed2(tip.y)}" r="${(s.strokeW ?? 2) + 2}" fill="${stroke}"/>` : '');
      const head = cap(s.arrowEnd, tail, p.end) + cap(s.arrowStart, lead, p.start);
      // The label is part of the diagram: an export without it loses what the arrow means ("Yes", "No").
      const mid = s.route === 'curve' ? { x: (p.start.x + p.end.x) / 2, y: (p.start.y + p.end.y) / 2 } : halfway(p.points);
      const text = s.text.trim() ? connectorLabel(s.text, mid) : '';
      return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${s.strokeW ?? 2}"${dashArray(s.dash)} vector-effect="non-scaling-stroke"/>${head}${text}`;
    }
  }
  return '';
}

export interface SvgExportOptions {
  /** One section and its contents. */
  frame?: string;
  /** Only these shapes (a selection), with the contents of selected sections and the connectors between them. */
  ids?: readonly string[];
  padding?: number;
  /** Carry the exported shapes as `.iluisa-diagram.json` in `<metadata>`, so dropping the file on a board restores them. */
  embed?: boolean;
  /** A CSS colour behind the drawing; null or left out is transparent. */
  background?: string | null;
}

/** The shapes an export covers: everything, one frame's subtree, or a selection (frames take their contents). */
function exportedShapes(scene: DiagramScene, o: SvgExportOptions): Shape[] {
  const all = scene.all();
  const roots = o.ids ?? (o.frame ? [o.frame] : null);
  if (!roots) return all;
  const keep = new Set<string>();
  for (const id of roots) {
    const s = scene.get(id);
    if (!s) continue;
    keep.add(id);
    if (s.type === 'frame') for (const d of scene.descendants(id)) keep.add(d);
  }
  return all.filter((s) => keep.has(s.id) || (s.type === 'connector' && isBound(s.from) && isBound(s.to) && keep.has(s.from.shape) && keep.has(s.to.shape)));
}

/** The XML element name and namespace the embedded diagram travels under (draw.io and Excalidraw embed the same way). */
const EMBED_TAG = 'iluisa-diagram';
// A URN, not a URL: the namespace only has to be unique, and a domain here would name a host the package must not.
const EMBED_NS = 'urn:iluisa:diagram';

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function fromBase64(b64: string): string {
  const bin = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** `.iluisa-diagram.json` of some of the document's shapes (the meta and pages travel whole). */
function partialJSON(doc: Y.Doc, shapes: Shape[]): DiagramJSON {
  const json = diagramToJSON(doc);
  const keep = new Set(shapes.map((s) => s.id));
  return { ...json, shapes: json.shapes.filter((s) => keep.has(s.id)) };
}

/** A standalone SVG of a page, one frame and its contents, or a selection. */
export function diagramToSvg(doc: Y.Doc, o: SvgExportOptions = {}): string {
  const scene = new DiagramScene(doc);
  try {
    const shapes = exportedShapes(scene, o);
    const pad = o.padding ?? 32;
    const box = unionBoxes(shapes.map((s) => shapeBounds(s, scene.lookup))) ?? { x: 0, y: 0, w: 0, h: 0 };
    const vb = { x: box.x - pad, y: box.y - pad - 28, w: box.w + pad * 2, h: box.h + pad * 2 + 28 };
    const bg = o.background ? `<rect x="${fixed2(vb.x)}" y="${fixed2(vb.y)}" width="${fixed2(vb.w)}" height="${fixed2(vb.h)}" fill="${esc(o.background)}"/>` : '';
    const meta = o.embed ? `<metadata><${EMBED_TAG} xmlns="${EMBED_NS}">${toBase64(JSON.stringify(partialJSON(doc, shapes)))}</${EMBED_TAG}></metadata>` : '';
    const body = shapes.map((s) => svgShape(s, scene.lookup)).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fixed2(vb.x)} ${fixed2(vb.y)} ${fixed2(vb.w)} ${fixed2(vb.h)}" width="${fixed2(vb.w)}" height="${fixed2(vb.h)}">${meta}${bg}${body}</svg>`;
  } finally {
    scene.destroy();
  }
}

function parseDiagram(text: string): DiagramJSON | null {
  try {
    const v = JSON.parse(text) as DiagramJSON;
    return v && v.format === DIAGRAM_FORMAT && Array.isArray(v.shapes) ? v : null;
  } catch {
    return null;
  }
}

/** The diagram an exported SVG carries (`embed: true`), or null. */
export function diagramFromSvg(svg: string): DiagramJSON | null {
  const m = new RegExp(`<${EMBED_TAG}[^>]*>([A-Za-z0-9+/=\\s]*)</${EMBED_TAG}>`).exec(svg);
  if (!m) return null;
  try {
    return parseDiagram(fromBase64(m[1]));
  } catch {
    return null;
  }
}

// ---- PNG text chunks ------------------------------------------------------------------------------------------

const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
let crcTable: Uint32Array | null = null;
function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (const b of bytes) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const isPng = (png: Uint8Array) => png.length > 8 && PNG_SIG.every((b, i) => png[i] === b);

/** Each chunk's type, where its data starts, and its length. */
function* chunks(png: Uint8Array): Generator<{ type: string; at: number; len: number }> {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let i = 8;
  while (i + 12 <= png.length) {
    const len = view.getUint32(i);
    const type = String.fromCharCode(png[i + 4], png[i + 5], png[i + 6], png[i + 7]);
    if (i + 12 + len > png.length) return;
    yield { type, at: i + 8, len };
    i += 12 + len;
  }
}

/**
 * The PNG with the diagram in an `iTXt` chunk (keyword `iluisa-diagram`, UTF-8 JSON) before `IEND`, as draw.io
 * and Excalidraw carry theirs: image viewers ignore it, and dropping the PNG on a board restores the shapes.
 */
export function pngWithDiagram(png: Uint8Array, json: DiagramJSON): Uint8Array {
  if (!isPng(png)) throw new Error('not a PNG');
  let iend = -1;
  for (const c of chunks(png)) if (c.type === 'IEND') iend = c.at - 8;
  if (iend < 0) throw new Error('PNG has no IEND chunk');
  const enc = new TextEncoder();
  // keyword \0 compression-flag compression-method language \0 translated-keyword \0 text
  const data = new Uint8Array([...enc.encode(EMBED_TAG), 0, 0, 0, 0, 0, ...enc.encode(JSON.stringify(json))]);
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(enc.encode('iTXt'), 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  const out = new Uint8Array(png.length + chunk.length);
  out.set(png.subarray(0, iend), 0);
  out.set(chunk, iend);
  out.set(png.subarray(iend), iend + chunk.length);
  return out;
}

/** The diagram a PNG carries (`pngWithDiagram`), or null. */
export function diagramFromPng(png: Uint8Array): DiagramJSON | null {
  if (!isPng(png)) return null;
  const dec = new TextDecoder();
  for (const c of chunks(png)) {
    if (c.type !== 'iTXt' && c.type !== 'tEXt') continue;
    const data = png.subarray(c.at, c.at + c.len);
    const z = data.indexOf(0);
    if (z < 0 || dec.decode(data.subarray(0, z)) !== EMBED_TAG) continue;
    let rest = data.subarray(z + 1);
    if (c.type === 'iTXt') {
      if (rest[0] !== 0) return null; // compressed text is not something we write
      rest = rest.subarray(2);
      const lang = rest.indexOf(0);
      rest = rest.subarray(lang + 1);
      const tk = rest.indexOf(0);
      rest = rest.subarray(tk + 1);
    }
    return parseDiagram(dec.decode(rest));
  }
  return null;
}

/**
 * Add a `.iluisa-diagram.json` (an imported export, a dropped PNG or SVG) to a board centred on `at`, as one undo
 * step: every id is new, and connector bindings, parents and groups follow the copies. Shapes the engine's
 * validator would refuse are left out, so one bad shape in a file never costs the whole import. Returns the
 * top-level new ids (the new selection).
 */
export function insertDiagramJSON(scene: DiagramScene, json: DiagramJSON, at: Vec): string[] {
  if (json.format !== DIAGRAM_FORMAT || !Array.isArray(json.shapes)) return [];
  // Validate each shape as the engine would, in a scratch document.
  const scratch = new Y.Doc();
  const valid: Shape[] = [];
  try {
    const shapes = scratch.getMap('shapes');
    for (const s of json.shapes.slice(0, LIMITS.hardShapes)) {
      if (!s || typeof s !== 'object' || typeof s.id !== 'string') continue;
      const m = new Y.Map<unknown>();
      shapes.set(s.id, m);
      for (const [k, v] of Object.entries(s)) {
        if (k === 'text' || v === undefined || (k === 'locked' && v === false)) continue;
        m.set(k, v);
      }
      m.set('text', new Y.Text(typeof s.text === 'string' ? s.text : ''));
      if (validateShape(s.id, m).ok) { const r = readShape(s.id, m); if (r) valid.push(r); }
    }
  } finally {
    scratch.destroy();
  }
  const boxes = valid.filter((s) => s.type !== 'connector').map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h }));
  const box = unionBoxes(boxes);
  if (!box) return [];
  const dx = Math.round(at.x - (box.x + box.w / 2));
  const dy = Math.round(at.y - (box.y + box.h / 2));
  return pasteClip(scene, { format: CLIP_MARK, v: 1, shapes: valid }, dx, dy);
}
