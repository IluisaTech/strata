/**
 * Geometry the renderer, hit-testing, snapping, export and the engine share:
 * boxes, rotation, shape outlines, connector routing.
 */
import { decodePoints, isBound, type Endpoint, type Shape } from './schema';

export interface Vec { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }

export const vec = (x: number, y: number): Vec => ({ x, y });
export const center = (b: Box): Vec => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

export function rotate(p: Vec, c: Vec, a: number): Vec {
  if (!a) return p;
  const s = Math.sin(a);
  const k = Math.cos(a);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * k - dy * s, y: c.y + dx * s + dy * k };
}

/** The four corners of a (possibly rotated) shape box, clockwise from top-left. */
export function corners(s: Pick<Shape, 'x' | 'y' | 'w' | 'h' | 'rot'>): Vec[] {
  const c = center(s);
  return [vec(s.x, s.y), vec(s.x + s.w, s.y), vec(s.x + s.w, s.y + s.h), vec(s.x, s.y + s.h)].map((p) => rotate(p, c, s.rot || 0));
}

export function boundsOfPoints(pts: Vec[]): Box {
  if (!pts.length) return { x: 0, y: 0, w: 0, h: 0 };
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
  for (const p of pts) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function unionBoxes(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  return boundsOfPoints(boxes.flatMap((b) => [vec(b.x, b.y), vec(b.x + b.w, b.y + b.h)]));
}

export const intersects = (a: Box, b: Box) => a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
export const contains = (outer: Box, inner: Box) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

export function normalizeBox(a: Vec, b: Vec): Box {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

export function distToSegment(p: Vec, a: Vec, b: Vec): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function distToPolyline(p: Vec, pts: Vec[]): number {
  if (pts.length === 1) return Math.hypot(p.x - pts[0].x, p.y - pts[0].y);
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) d = Math.min(d, distToSegment(p, pts[i - 1], pts[i]));
  return d;
}

export type ShapeLookup = (id: string) => Shape | undefined;

/** Where a ray from the shape's centre in direction `dir` (world) leaves its outline. */
export function boundaryPoint(s: Shape, dir: Vec): Vec {
  const c = center(s);
  const local = rotate(vec(c.x + dir.x, c.y + dir.y), c, -(s.rot || 0));
  let dx = local.x - c.x;
  let dy = local.y - c.y;
  const len = Math.hypot(dx, dy);
  if (!len) return c;
  dx /= len; dy /= len;
  const hw = Math.max(s.w / 2, 0.5);
  const hh = Math.max(s.h / 2, 0.5);
  let t: number;
  if (s.type === 'geo' && s.kind === 'ellipse') t = 1 / Math.sqrt((dx / hw) ** 2 + (dy / hh) ** 2);
  else if (s.type === 'geo' && s.kind === 'diamond') t = 1 / (Math.abs(dx) / hw + Math.abs(dy) / hh);
  else t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return rotate(vec(c.x + dx * t, c.y + dy * t), c, s.rot || 0);
}

/** The point of an anchor `[u, v]` on a shape's box (0..1 each), rotated with the shape. */
export function anchorPoint(s: Shape, uv: [number, number]): Vec {
  return rotate(vec(s.x + s.w * uv[0], s.y + s.h * uv[1]), center(s), s.rot || 0);
}

export type Side = 'top' | 'right' | 'bottom' | 'left';
const SIDE_UV: Record<Side, [number, number]> = { top: [0.5, 0], right: [1, 0.5], bottom: [0.5, 1], left: [0, 0.5] };
const SIDE_DIR: Record<Side, Vec> = { top: vec(0, -1), right: vec(1, 0), bottom: vec(0, 1), left: vec(-1, 0) };

export interface ConnectorPath {
  points: Vec[];
  start: Vec;
  end: Vec;
  /** Ends whose shape is gone (drawn from the fallback, a free end). */
  dangling: { start: boolean; end: boolean };
}

function endRef(e: Endpoint | undefined, get: ShapeLookup): { shape?: Shape; point?: Vec; missing: boolean } {
  if (!e) return { point: vec(0, 0), missing: true };
  if (isBound(e)) {
    const s = get(e.shape);
    return s ? { shape: s, missing: false } : { missing: true };
  }
  return { point: vec(e.x, e.y), missing: false };
}

function sideTowards(s: Shape, target: Vec): Side {
  const c = center(s);
  const dx = (target.x - c.x) / Math.max(s.w, 1);
  const dy = (target.y - c.y) / Math.max(s.h, 1);
  return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top');
}

function sideOfUV(uv: [number, number]): Side {
  const [u, v] = uv;
  const d = { left: u, right: 1 - u, top: v, bottom: 1 - v };
  return (Object.entries(d).sort((a, b) => a[1] - b[1])[0][0]) as Side;
}

/** Resolve a connector to a polyline (straight: 2 points; elbow: orthogonal; curve: 2 points + control via the renderer). */
export function connectorPath(c: Shape, get: ShapeLookup): ConnectorPath {
  const a = endRef(c.from, get);
  const b = endRef(c.to, get);
  const fb = c.fallback;
  const fallbackStart = fb ? vec(fb[0], fb[1]) : vec(c.x, c.y);
  const fallbackEnd = fb ? vec(fb[2], fb[3]) : vec(c.x + c.w, c.y + c.h);
  const refA = a.shape ? center(a.shape) : a.point ?? fallbackStart;
  const refB = b.shape ? center(b.shape) : b.point ?? fallbackEnd;
  const route = c.route ?? 'elbow';
  const ua = c.from && isBound(c.from) && Array.isArray(c.from.anchor) ? c.from.anchor : null;
  const ub = c.to && isBound(c.to) && Array.isArray(c.to.anchor) ? c.to.anchor : null;

  if (route === 'elbow') {
    const sa: Side | null = a.shape ? (ua ? sideOfUV(ua) : sideTowards(a.shape, refB)) : null;
    const sb: Side | null = b.shape ? (ub ? sideOfUV(ub) : sideTowards(b.shape, refA)) : null;
    const start = a.shape ? anchorPoint(a.shape, ua ?? SIDE_UV[sa!]) : a.point ?? fallbackStart;
    const end = b.shape ? anchorPoint(b.shape, ub ?? SIDE_UV[sb!]) : b.point ?? fallbackEnd;
    const points = elbow(start, sa, end, sb);
    return { points, start, end, dangling: { start: a.missing, end: b.missing } };
  }
  const start = a.shape ? (ua ? anchorPoint(a.shape, ua) : boundaryPoint(a.shape, vec(refB.x - refA.x, refB.y - refA.y))) : a.point ?? fallbackStart;
  const end = b.shape ? (ub ? anchorPoint(b.shape, ub) : boundaryPoint(b.shape, vec(refA.x - refB.x, refA.y - refB.y))) : b.point ?? fallbackEnd;
  return { points: [start, end], start, end, dangling: { start: a.missing, end: b.missing } };
}

const GAP = 24;
/** An orthogonal route between two points leaving/entering through the given sides (null = free point). */
export function elbow(s: Vec, sa: Side | null, e: Vec, sb: Side | null): Vec[] {
  const horizontal = (side: Side | null) => side === 'left' || side === 'right';
  const da = sa ? SIDE_DIR[sa] : null;
  const db = sb ? SIDE_DIR[sb] : null;
  const s1 = da ? vec(s.x + da.x * GAP, s.y + da.y * GAP) : s;
  const e1 = db ? vec(e.x + db.x * GAP, e.y + db.y * GAP) : e;
  let mid: Vec[];
  const hA = sa ? horizontal(sa) : Math.abs(e.x - s.x) >= Math.abs(e.y - s.y);
  const hB = sb ? horizontal(sb) : hA;
  if (hA && hB) {
    const mx = (s.x + e.x) / 2;
    const facing = da && db ? (da.x > 0 ? s.x < e.x : s.x > e.x) && (db.x > 0 ? e.x < s.x : e.x > s.x) : true;
    mid = facing ? [vec(mx, s.y), vec(mx, e.y)] : [s1, vec(s1.x, (s.y + e.y) / 2), vec(e1.x, (s.y + e.y) / 2), e1];
  } else if (!hA && !hB) {
    const my = (s.y + e.y) / 2;
    const facing = da && db ? (da.y > 0 ? s.y < e.y : s.y > e.y) && (db.y > 0 ? e.y < s.y : e.y > s.y) : true;
    mid = facing ? [vec(s.x, my), vec(e.x, my)] : [s1, vec((s.x + e.x) / 2, s1.y), vec((s.x + e.x) / 2, e1.y), e1];
  } else if (hA) {
    mid = [vec(e.x, s.y)];
  } else {
    mid = [vec(s.x, e.y)];
  }
  return simplify([s, ...mid, e]);
}

/** Drops repeated and collinear middle points. */
export function simplify(pts: Vec[]): Vec[] {
  const out: Vec[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.x - p.x) < 0.01 && Math.abs(last.y - p.y) < 0.01) continue;
    if (out.length >= 2) {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      const cross = (b.x - a.x) * (p.y - b.y) - (b.y - a.y) * (p.x - b.x);
      if (Math.abs(cross) < 0.01) { out[out.length - 1] = p; continue; }
    }
    out.push(p);
  }
  return out;
}

/** World bounds of any shape (rotated box; a connector's route; a stroke's points). */
export function shapeBounds(s: Shape, get?: ShapeLookup): Box {
  if (s.type === 'connector' && get) return boundsOfPoints(connectorPath(s, get).points);
  if (s.type === 'draw') {
    const pts = decodePoints(s.pts).map(([x, y]) => vec(s.x + x, s.y + y));
    const b = boundsOfPoints(pts);
    const pad = (s.strokeW ?? 3) / 2;
    return { x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad };
  }
  return s.rot ? boundsOfPoints(corners(s)) : { x: s.x, y: s.y, w: s.w, h: s.h };
}

/** Frame title strip height (world px at zoom 1) above the frame box, where a frame is grabbed. */
export const FRAME_TITLE = 28;

/** Does world point `p` hit shape `s`? `tol` in world px. Frames hit on their title strip and edge only. */
export function hitShape(s: Shape, p: Vec, tol: number, get?: ShapeLookup, frameInterior = false): boolean {
  if (s.type === 'connector') return get ? distToPolyline(p, connectorPath(s, get).points) <= tol + (s.strokeW ?? 2) : false;
  if (s.type === 'draw') {
    const pts = decodePoints(s.pts).map(([x, y]) => vec(s.x + x, s.y + y));
    return pts.length > 0 && distToPolyline(p, pts) <= tol + (s.strokeW ?? 3) / 2;
  }
  const c = center(s);
  const l = rotate(p, c, -(s.rot || 0));
  const inBox = l.x >= s.x - tol && l.x <= s.x + s.w + tol && l.y >= s.y - tol && l.y <= s.y + s.h + tol;
  if (s.type === 'frame') {
    const title = l.x >= s.x && l.x <= s.x + Math.max(s.w, 120) && l.y >= s.y - FRAME_TITLE && l.y <= s.y;
    if (title) return true;
    if (!inBox) return false;
    if (frameInterior) return true;
    const inner = l.x > s.x + tol && l.x < s.x + s.w - tol && l.y > s.y + tol && l.y < s.y + s.h - tol;
    return !inner;
  }
  if (!inBox) return false;
  if (s.type === 'geo' && s.kind === 'ellipse') {
    const rx = s.w / 2 + tol; const ry = s.h / 2 + tol;
    return ((l.x - c.x) / rx) ** 2 + ((l.y - c.y) / ry) ** 2 <= 1;
  }
  if (s.type === 'geo' && s.kind === 'diamond') {
    const rx = s.w / 2 + tol; const ry = s.h / 2 + tol;
    return Math.abs(l.x - c.x) / rx + Math.abs(l.y - c.y) / ry <= 1;
  }
  return true;
}

/** The outline of a geo shape as an SVG path in its local box (0,0)-(w,h). */
export function geoPath(kind: string | undefined, w: number, h: number): string {
  switch (kind) {
    case 'ellipse':
      return `M ${w / 2} 0 A ${w / 2} ${h / 2} 0 1 1 ${w / 2} ${h} A ${w / 2} ${h / 2} 0 1 1 ${w / 2} 0 Z`;
    case 'diamond':
      return `M ${w / 2} 0 L ${w} ${h / 2} L ${w / 2} ${h} L 0 ${h / 2} Z`;
    case 'triangle':
      return `M ${w / 2} 0 L ${w} ${h} L 0 ${h} Z`;
    case 'hexagon': {
      const i = Math.min(w * 0.25, h * 0.5);
      return `M ${i} 0 L ${w - i} 0 L ${w} ${h / 2} L ${w - i} ${h} L ${i} ${h} L 0 ${h / 2} Z`;
    }
    case 'parallelogram': {
      const i = Math.min(w * 0.2, h);
      return `M ${i} 0 L ${w} 0 L ${w - i} ${h} L 0 ${h} Z`;
    }
    case 'cylinder': {
      const ry = Math.min(h * 0.15, 16);
      return `M 0 ${ry} A ${w / 2} ${ry} 0 0 1 ${w} ${ry} L ${w} ${h - ry} A ${w / 2} ${ry} 0 0 1 0 ${h - ry} Z M 0 ${ry} A ${w / 2} ${ry} 0 0 0 ${w} ${ry}`;
    }
    default: {
      const r = Math.min(8, w / 4, h / 4);
      return `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${h - r} Q ${w} ${h} ${w - r} ${h} H ${r} Q 0 ${h} 0 ${h - r} V ${r} Q 0 0 ${r} 0 Z`;
    }
  }
}

/** SVG path data for a polyline, rounding elbow corners by `r`. */
export function polylinePath(pts: Vec[], r = 0): string {
  if (!pts.length) return '';
  if (pts.length < 3 || r <= 0) return pts.map((p, i) => `${i ? 'L' : 'M'} ${fixed2(p.x)} ${fixed2(p.y)}`).join(' ');
  let d = `M ${fixed2(pts[0].x)} ${fixed2(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1]; const b = pts[i]; const c = pts[i + 1];
    const r1 = Math.min(r, Math.hypot(b.x - a.x, b.y - a.y) / 2, Math.hypot(c.x - b.x, c.y - b.y) / 2);
    const p1 = towards(b, a, r1);
    const p2 = towards(b, c, r1);
    d += ` L ${fixed2(p1.x)} ${fixed2(p1.y)} Q ${fixed2(b.x)} ${fixed2(b.y)} ${fixed2(p2.x)} ${fixed2(p2.y)}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L ${fixed2(last.x)} ${fixed2(last.y)}`;
}

/** A gentle curve between two points (for route `curve`). */
export function curvePath(a: Vec, b: Vec): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const c1 = horizontal ? vec(a.x + dx / 2, a.y) : vec(a.x, a.y + dy / 2);
  const c2 = horizontal ? vec(b.x - dx / 2, b.y) : vec(b.x, b.y - dy / 2);
  return `M ${fixed2(a.x)} ${fixed2(a.y)} C ${fixed2(c1.x)} ${fixed2(c1.y)} ${fixed2(c2.x)} ${fixed2(c2.y)} ${fixed2(b.x)} ${fixed2(b.y)}`;
}

function towards(from: Vec, to: Vec, d: number): Vec {
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return vec(from.x + ((to.x - from.x) / len) * d, from.y + ((to.y - from.y) / len) * d);
}

export const fixed2 = (n: number) => Math.round(n * 100) / 100;

/** Smooth freehand path (quadratic through midpoints). */
export function strokePath(pts: [number, number][]): string {
  if (!pts.length) return '';
  if (pts.length < 3) return pts.map(([x, y], i) => `${i ? 'L' : 'M'} ${fixed2(x)} ${fixed2(y)}`).join(' ') + (pts.length === 1 ? ` L ${fixed2(pts[0][0] + 0.1)} ${fixed2(pts[0][1])}` : '');
  let d = `M ${fixed2(pts[0][0])} ${fixed2(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    d += ` Q ${fixed2(x)} ${fixed2(y)} ${fixed2((x + nx) / 2)} ${fixed2((y + ny) / 2)}`;
  }
  const [lx, ly] = pts[pts.length - 1];
  return `${d} L ${fixed2(lx)} ${fixed2(ly)}`;
}
