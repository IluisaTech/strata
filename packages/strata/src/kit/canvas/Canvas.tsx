/**
 * `DiagramCanvas`: an infinite whiteboard on a `DiagramScene`. Sticky notes,
 * shapes, text, frames, freehand and connectors that stay attached; select,
 * move, resize, rotate and multi-select; snapping guides; undo/redo of your own
 * edits; copy, paste and duplicate; the keys people already know (V R O T S L X,
 * space-drag, Mod+Z); templates on an empty board; other people's cursors and
 * selections.
 *
 *   const scene = useMemo(() => new DiagramScene(doc), [doc]);
 *   <DiagramCanvas scene={scene} label="Release flow" peers={peers} onPresence={sendCursor} />
 *
 * The scene is the document: the canvas writes only through it, so the same
 * edits flow through the docs-engine and its validator. While you drag,
 * positions are drawn from a local overlay and written at most every 60 ms
 * (inside the engine's per-person update budget); one gesture is one undo step.
 *
 * Rendering is SVG in world space under one camera transform, with off-screen
 * shapes culled. Hit-testing is by geometry (`hitShape`), not the DOM, so it is
 * the same in a test, a browser and an agent's tool.
 *
 * The styles are plain CSS (`Canvas.css`, classes `strata-canvas*`).
 */
import {
  memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore,
  type CSSProperties, type ClipboardEvent as ReactClipboardEvent, type MouseEvent as ReactMouseEvent, type KeyboardEvent as ReactKeyboardEvent, type DragEvent as ReactDragEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
} from 'react';
import {
  DiagramScene, connectorPath, curvePath, decodePoints, describeShape, encodePoints, FONT_PX, FRAME_TITLE, geoPath,
  hitShape, insertTemplate, intersects, contains, isBound, normalizeBox, polylinePath, rotate, shapeBounds, snapBox,
  strokePath, unionBoxes, serializeSelection, pasteClip, parseClip, clipToText, TEMPLATES, STICKY_COLORS, COLORS,
  newShapeId, alignBoxes, distributeBoxes, tidyBoxes, findShapes, insertMermaid, isMermaidFlowchart, diagramFromSvg, diagramFromPng,
  insertDiagramJSON,
  type AlignHow, type Box, type ColorName, type DiagramJSON, type Endpoint, type Guide, type Shape, type ShapeInput, type TemplateId, type Vec,
} from '../canvas-core';
import { motionReduced } from '../motion';
import { resolveShortcut, TOOL_LABELS, SHORTCUT_ROWS, type CanvasTool } from './shortcuts';

export interface CanvasPeer {
  /** The person's (or agent's) id; the colour is drawn from it unless `color` is given. */
  id: string;
  name: string;
  /** A CSS colour; defaults to one of the chart tokens. */
  color?: string;
  /** World coordinates, or null when their pointer is off the board. */
  cursor?: Vec | null;
  selection?: string[];
}

export interface CanvasPresence { cursor: Vec | null; selection: string[] }

export interface Camera { x: number; y: number; z: number }

export interface DiagramCanvasProps {
  scene: DiagramScene;
  /** The board's accessible name, such as the diagram's title. */
  label: string;
  /** View only: pan (a drag on the empty board, the wheel, Space-drag), zoom and select; no edits. */
  readOnly?: boolean;
  /** Other people on this board. */
  peers?: CanvasPeer[];
  /** Your cursor and selection, at most ten times a second (for presence frames). */
  onPresence?: (p: CanvasPresence) => void;
  /** Offer the templates on an empty board (default true). */
  templates?: boolean;
  /** A link on a shape was opened (`iluisa:` or `https:`). */
  onOpenRef?: (ref: string) => void;
  /** Starting camera; the default fits the content. */
  initialCamera?: Camera;
  /**
   * The camera, steered by the app (following someone's view): each time it changes, the board moves there,
   * easing over 240 ms (a jump under reduced motion). The person can still pan and zoom away; that reaches
   * `onCameraChange` as `'user'`, so a follow can stop. Given, it is also the start (no fit on open).
   */
  camera?: Camera;
  /**
   * The camera moved, at most once an animation frame. `source` is `'user'` for the person's own pan, zoom, fit or
   * key, and `'program'` for a move to `camera` (each eased frame) and the fit on open. A frame with both is `'user'`.
   */
  onCameraChange?: (camera: Camera, source: 'user' | 'program') => void;
  /** Starting tool. */
  initialTool?: CanvasTool;
  /** Your selection changed (export selection, a details panel). Ids, groups expanded. */
  onSelectionChange?: (ids: string[]) => void;
  className?: string;
}

type Drag =
  | { kind: 'pan'; sx: number; sy: number; cam: Camera }
  | { kind: 'move'; start: Vec; ids: string[]; orig: Map<string, Shape>; moved: boolean; others: Box[]; box: Box; targets: (Box & { id: string })[] }
  | { kind: 'resize'; handle: string; start: Vec; orig: Map<string, Shape>; box: Box }
  | { kind: 'rotate'; id: string; start: Vec; orig: Shape }
  | { kind: 'marquee'; start: Vec; base: string[] }
  | { kind: 'create'; tool: CanvasTool; start: Vec }
  | { kind: 'connect'; from: Endpoint; route: 'straight' | 'elbow'; start: Vec; moved: boolean }
  | { kind: 'endpoint'; id: string; end: 'from' | 'to' }
  | { kind: 'draw'; points: Vec[] };

const MIN_Z = 0.1;
/** How long a move to the `camera` prop eases (ms). */
const CAMERA_MS = 240;
const MAX_Z = 4;
const WRITE_MS = 60;
const PRESENCE_MS = 100;
const SNAP_PX = 6;
const HANDLE_PX = 8;
/** The square just outside each corner of a selected shape that rotates it. */
const ROTATE_ZONE = 16;
/** Section chips are one size on screen down to this zoom, then scale with the board. */
const CHIP_MIN_Z = 0.75;
/** Space around the content when the board fits it to the view (screen px). */
const FIT_PAD = 40;
/** Zoom to fit may enlarge a small diagram up to this, never further. */
const FIT_MAX_Z = 1.5;
/** Fit keeps the content clear of the toolbar along the bottom edge. */
const FIT_PAD_BOTTOM = 88;
const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const clampZ = (z: number) => Math.min(MAX_Z, Math.max(MIN_Z, z));
// Green is for status and blue (chart-1) is the selection, so neither is a person's colour.
const PEER_TINTS = ['var(--chart-2)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)', 'var(--chart-7)'];
const TAG_H = 22;
/**
 * Where a peer's name tag goes below the cursor (screen px, relative to it): just under the arrow, unless that
 * would sit across an edge of the outline round what they have selected; then it moves clear of that edge.
 */
export function peerTagY(cursor: Vec, name: string, outlines: Box[]): number {
  const w = Math.min(200, name.length * 7 + 20);
  let y = 22;
  for (let pass = 0; pass < 3; pass += 1) {
    const top = cursor.y + y;
    const hit = outlines.find((o) => cursor.x + 16 < o.x + o.w && cursor.x + 16 + w > o.x
      && [o.y, o.y + o.h].some((edge) => edge > top - 4 && edge < top + TAG_H + 4));
    if (!hit) break;
    const edge = [hit.y, hit.y + hit.h].find((e) => e > top - 4 && e < top + TAG_H + 4)!;
    y = edge - cursor.y + 6;
  }
  return y;
}

export function peerColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return PEER_TINTS[Math.abs(h) % PEER_TINTS.length];
}

const MINIMAP_KEY = 'strata-canvas:minimap';
/** A remembered view preference; storage can be missing or blocked (a private window), so it never throws. */
function readPref(k: string): string | null { try { return typeof localStorage === 'undefined' ? null : localStorage.getItem(k); } catch { return null; } }
function writePref(k: string, v: string): void { try { localStorage.setItem(k, v); } catch { /* the toggle still works for this visit */ } }
/** Per-item outlines on a multi-selection stop above this many (one box reads better than hundreds; FigJam). */
const ITEM_OUTLINES_MAX = 200;
/** A wheel/pinch step zooms by at most this much (tldraw and FigJam move about 10 % a mouse notch). */
const WHEEL_STEP = 0.1;

const CREATE_TOOLS: CanvasTool[] = ['sticky', 'rect', 'ellipse', 'diamond', 'text', 'frame'];
const TOOLBAR: CanvasTool[] = ['select', 'hand', 'sticky', 'rect', 'ellipse', 'diamond', 'text', 'elbow', 'line', 'draw', 'frame'];

/** "Section 1", "Section 2"…: the next number after the board's existing numbered sections (FigJam names them so). */
export function nextSectionName(shapes: readonly Shape[]): string {
  let n = 0;
  for (const s of shapes) {
    const m = s.type === 'frame' ? /^Section (\d+)$/.exec(s.text ?? '') : null;
    if (m) n = Math.max(n, Number(m[1]));
  }
  return `Section ${n + 1}`;
}

/**
 * Where a shape added beside `s` (the "+" handles, Mod+Enter) goes: the next spot on that side, or, when something is
 * there already, the nearest free spot along that side (a second branch fans out beside the first), then one step
 * further out (FigJam, Lucid). Never on top of another shape.
 */
export function freeSlot(s: Shape, side: 'top' | 'right' | 'bottom' | 'left', gap: number, all: readonly Shape[]): Vec {
  const margin = 12;
  const others = all.filter((o) => o.id !== s.id && o.type !== 'connector' && o.type !== 'frame').map((o) => shapeBounds(o));
  const free = (x: number, y: number) => !others.some((o) => intersects(o, { x: x - margin, y: y - margin, w: s.w + margin * 2, h: s.h + margin * 2 }));
  const across = side === 'left' || side === 'right';
  for (let dist = 1; dist <= 3; dist++) {
    const bx = side === 'right' ? s.x + (s.w + gap) * dist : side === 'left' ? s.x - (s.w + gap) * dist : s.x;
    const by = side === 'bottom' ? s.y + (s.h + gap) * dist : side === 'top' ? s.y - (s.h + gap) * dist : s.y;
    for (const k of [0, 1, -1, 2, -2, 3, -3]) {
      const x = across ? bx : bx + k * (s.w + gap / 2);
      const y = across ? by + k * (s.h + gap / 2) : by;
      if (free(x, y)) return { x: Math.round(x), y: Math.round(y) };
    }
  }
  return { x: side === 'right' ? s.x + s.w + gap : side === 'left' ? s.x - s.w - gap : s.x, y: side === 'bottom' ? s.y + s.h + gap : side === 'top' ? s.y - s.h - gap : s.y };
}

function inputFor(tool: CanvasTool, box: Box | null, at: Vec, existing: readonly Shape[] = []): ShapeInput {
  const base: Record<string, { type: ShapeInput['type']; kind?: ShapeInput['kind']; w: number; h: number }> = {
    sticky: { type: 'sticky', w: 200, h: 200 },
    rect: { type: 'geo', kind: 'rect', w: 160, h: 96 },
    ellipse: { type: 'geo', kind: 'ellipse', w: 140, h: 140 },
    diamond: { type: 'geo', kind: 'diamond', w: 160, h: 120 },
    text: { type: 'text', w: 240, h: 32 },
    frame: { type: 'frame', w: 640, h: 400 },
  };
  const b = base[tool];
  const r = box && box.w > 4 && box.h > 4 && tool !== 'sticky' ? box : { x: at.x - b.w / 2, y: at.y - b.h / 2, w: b.w, h: b.h };
  return { type: b.type, kind: b.kind, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h), text: tool === 'frame' ? nextSectionName(existing) : '' };
}

/** Sticky text shrinks to fit, the way FigJam's does. */
/** Wrapped line count for `text` at `fs` px in a box `width` wide (an estimate: average glyph is ~0.56 em). */
function linesAt(text: string, fs: number, width: number): number {
  const perLine = Math.max(1, Math.floor(width / (fs * 0.56)));
  let lines = 0;
  for (const para of text.split('\n')) {
    let n = 0;
    let cur = 0;
    for (const word of para.split(/\s+/)) {
      const len = word.length;
      if (cur === 0) { n += 1; cur = Math.min(len, perLine); if (len > perLine) { n += Math.ceil(len / perLine) - 1; cur = len % perLine || perLine; } }
      else if (cur + 1 + len <= perLine) cur += 1 + len;
      else { n += Math.ceil(len / perLine); cur = len % perLine || perLine; }
    }
    lines += Math.max(1, n);
  }
  return lines;
}

/** Sticky type shrinks to fit the note, as in FigJam: the size picks the largest step, never below 10 px. */
function stickyFont(s: Shape): number {
  const max = s.size === 's' ? 14 : s.size === 'l' ? 28 : s.size === 'xl' ? 40 : 20;
  if (!s.text) return max;
  const w = Math.max(1, s.w - 32);
  const h = Math.max(1, s.h - 32);
  for (let fs = max; fs > 10; fs -= 1) if (linesAt(s.text, fs, w) * fs * 1.3 <= h) return fs;
  return 10;
}

/**
 * A shape's label shrinks to fit: the size picks the largest step whose lines fit, never below 10 px. An ellipse,
 * diamond or hexagon has less room inside than its box.
 */
function geoFont(s: Shape): number {
  const max = FONT_PX[s.size ?? 'm'];
  if (!s.text) return max;
  const inner = s.kind && s.kind !== 'rect' && s.kind !== 'cylinder' ? 0.72 : 1;
  const w = Math.max(1, s.w * inner - 20);
  const h = Math.max(1, s.h * inner - 20);
  for (let fs = max; fs > 10; fs -= 1) if (linesAt(s.text, fs, w) * fs * 1.3 <= h) return fs;
  return 10;
}

function textFont(s: Shape): number {
  return s.type === 'sticky' ? stickyFont(s) : s.type === 'geo' ? geoFont(s) : FONT_PX[s.size ?? 'm'];
}

/** A connector label's pill: as wide as its words (up to 240), wrapping onto more lines rather than cutting them. */
export function labelBox(text: string, room = 240): { w: number; h: number } {
  // Generous: the pill shrinks to its words inside the box, so a wide box costs nothing and a narrow one breaks words.
  const longest = Math.max(...text.split('\n').map((l) => l.length));
  // On a short connector the pill wraps to the line's length, so it does not cover the shapes at either end.
  const w = Math.min(240, Math.max(80, room), Math.max(56, longest * 8.6 + 32));
  return { w, h: 8 + 20 * Math.min(6, linesAt(text, 14, w - 32)) };
}

function arrowHead(tip: Vec, from: Vec, size: number): string {
  const a = Math.atan2(tip.y - from.y, tip.x - from.x);
  const l = rotate({ x: tip.x - size, y: tip.y - size * 0.55 }, tip, a);
  const r = rotate({ x: tip.x - size, y: tip.y + size * 0.55 }, tip, a);
  return `M ${l.x} ${l.y} L ${tip.x} ${tip.y} L ${r.x} ${r.y} Z`;
}

function midpoint(pts: Vec[]): Vec {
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

// ---- shapes ---------------------------------------------------------------------------------------------------

const ShapeText = memo(function ShapeText({ s, hidden }: { s: Shape; hidden: boolean }) {
  if (!s.text || hidden) return null;
  const fs = textFont(s);
  const pad = s.type === 'text' ? 0 : s.type === 'sticky' ? 16 : 10;
  // A sticky saved before `align` defaulted to middle centres too.
  const align = s.align ?? (s.type === 'sticky' ? 'middle' : undefined);
  const style: CSSProperties = { fontSize: fs, padding: pad, textAlign: s.type === 'geo' || align === 'middle' ? 'center' : align === 'end' ? 'right' : 'left' };
  return (
    <foreignObject x={0} y={0} width={Math.max(1, s.w)} height={Math.max(1, s.h)} className="strata-canvas__fo">
      <div className="strata-canvas__text" data-type={s.type} data-align={align} style={style}>{s.text}</div>
    </foreignObject>
  );
});

/** Under this zoom words are a few pixels tall: they are not drawn (tldraw, Miro), which keeps a big board smooth at fit. */
const BARE_Z = 0.22;

const BoxShape = memo(function BoxShape({ s, editing, zoom, bare = false }: { s: Shape; editing: boolean; zoom: number; bare?: boolean }) {
  const deg = (s.rot * 180) / Math.PI;
  const tf = `translate(${s.x} ${s.y})${s.rot ? ` rotate(${deg} ${s.w / 2} ${s.h / 2})` : ''}`;
  let body: ReactNode = null;
  if (s.type === 'sticky') {
    body = (
      <>
        <rect className="strata-canvas__sticky-shadow" x={1} y={3} width={s.w} height={s.h} rx={3} />
        <rect className="strata-canvas__sticky" x={0} y={0} width={s.w} height={s.h} rx={3} />
      </>
    );
  } else if (s.type === 'geo') {
    body = <path className="strata-canvas__geo" d={geoPath(s.kind, s.w, s.h)} strokeWidth={s.strokeW ?? 2} strokeDasharray={s.dash === 'dashed' ? '8 6' : s.dash === 'dotted' ? '2 5' : undefined} />;
  } else if (s.type === 'frame') {
    body = (
      <>
        <rect className="strata-canvas__frame" x={0} y={0} width={s.w} height={s.h} rx={8} />
        {/* The name is a chip at the top-left, one size on screen at any zoom, as FigJam's section titles. */}
        {editing ? null : (
          // Below 75 % the chip shrinks with the board, so it never grows into the first row of notes.
          <g transform={`scale(${1 / Math.max(zoom, CHIP_MIN_Z)})`}>
            <foreignObject x={8} y={8} width={Math.max(24, s.w * Math.max(zoom, CHIP_MIN_Z) - 16)} height={26} className="strata-canvas__fo">
              <div className="strata-canvas__frame-chip">{s.text ? <span>{s.text}</span> : <span data-placeholder="">Section</span>}</div>
            </foreignObject>
          </g>
        )}
      </>
    );
    return <g transform={tf} data-color={s.color} data-shape={s.id}>{body}</g>;
  }
  return (
    <g transform={tf} data-color={s.color} data-shape={s.id}>
      {body}
      {bare && !editing ? null : <ShapeText s={s} hidden={editing} />}
      {s.ref ? <circle className="strata-canvas__ref" cx={s.w - 10} cy={10} r={4} /> : null}
    </g>
  );
});

const DrawShape = memo(function DrawShape({ s }: { s: Shape }) {
  return <path className="strata-canvas__draw" data-color={s.color} data-shape={s.id} transform={`translate(${s.x} ${s.y})`} d={strokePath(decodePoints(s.pts))} strokeWidth={s.strokeW ?? 3} />;
});

const ConnectorShape = memo(function ConnectorShape({ s, d, start, end, startFrom, endFrom, label, editing, bare = false }: {
  s: Shape; d: string; start: Vec; end: Vec; startFrom: Vec; endFrom: Vec; label: Vec; editing: boolean; bare?: boolean;
}) {
  const w = s.strokeW ?? 2;
  const size = 7 + w * 1.5;
  return (
    <g data-color={s.color} data-shape={s.id} className="strata-canvas__connector">
      <path className="strata-canvas__connector-hit" d={d} />
      <path className="strata-canvas__connector-line" d={d} strokeWidth={w} strokeDasharray={s.dash === 'dashed' ? '8 6' : s.dash === 'dotted' ? '2 5' : undefined} />
      {s.arrowEnd === 'arrow' ? <path className="strata-canvas__arrow" d={arrowHead(end, endFrom, size)} /> : s.arrowEnd === 'dot' ? <circle className="strata-canvas__arrow" cx={end.x} cy={end.y} r={w + 2} /> : null}
      {s.arrowStart === 'arrow' ? <path className="strata-canvas__arrow" d={arrowHead(start, startFrom, size)} /> : s.arrowStart === 'dot' ? <circle className="strata-canvas__arrow" cx={start.x} cy={start.y} r={w + 2} /> : null}
      {s.text && !editing && !bare ? (() => {
        const lb = labelBox(s.text, Math.hypot(end.x - start.x, end.y - start.y) - 24);
        return (
          <foreignObject x={label.x - lb.w / 2} y={label.y - lb.h / 2} width={lb.w} height={lb.h} className="strata-canvas__fo">
            <div className="strata-canvas__label"><span>{s.text}</span></div>
          </foreignObject>
        );
      })() : null}
    </g>
  );
});

// ---- icons (16px, stroke) --------------------------------------------------------------------------------------

const ICONS: Record<string, ReactNode> = {
  select: <path d="M4 2l9 6-4 1 2.5 4.5-1.6.9L7.4 10 4 13z" />,
  hand: <path d="M5 8V3.5a1 1 0 012 0V7m0-4a1 1 0 012 0v4m0-3a1 1 0 012 0v4m0-2a1 1 0 012 0v4c0 2.8-2 4.5-4.5 4.5S5 14 4 12.5L2.5 10a1 1 0 011.6-1.2L5 10" />,
  sticky: <path d="M3 3h10v6.5L9.5 13H3zM9.5 13V9.5H13" />,
  rect: <rect x="2.5" y="4" width="11" height="8" rx="1.5" />,
  ellipse: <ellipse cx="8" cy="8" rx="5.5" ry="5.5" />,
  diamond: <path d="M8 2l6 6-6 6-6-6z" />,
  text: <path d="M3.5 4V3h9v1M8 3v10m-2 0h4" />,
  line: <path d="M3 13L13 3m0 0H8.5M13 3v4.5" />,
  elbow: <path d="M3 13V7h10m0 0l-3-3m3 3l-3 3" />,
  draw: <path d="M2.5 12c2-4 3.5-8 5-8s0 6 2 6 2-3 4-4" />,
  frame: <path d="M5 2v12M11 2v12M2 5h12M2 11h12" />,
  undo: <path d="M5 4L2 7l3 3M2 7h7.5a4 4 0 010 8H7" />,
  redo: <path d="M11 4l3 3-3 3m3-3H6.5a4 4 0 000 8H9" />,
  minus: <path d="M3.5 8h9" />,
  plus: <path d="M8 3.5v9M3.5 8h9" />,
  fit: <path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" />,
  front: <path d="M5 5h8v8H5zM3 11V3h8" />,
  back: <path d="M3 3h8v8H3zM13 5v8H5" />,
  trash: <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 9h5.6l.7-9" />,
  help: <path d="M6 6a2 2 0 114 0c0 1.5-2 1.5-2 3M8 11.5v.5" />,
  alignLeft: <path d="M2.5 2v12M5 4.5h8v2.5H5zM5 9h5v2.5H5z" />,
  alignHCenter: <path d="M8 2v12M3.5 4.5h9v2.5h-9zM5.5 9h5v2.5h-5z" />,
  alignRight: <path d="M13.5 2v12M3 4.5h8v2.5H3zM6 9h5v2.5H6z" />,
  alignTop: <path d="M2 2.5h12M4.5 5v8h2.5V5zM9 5v5h2.5V5z" />,
  alignVCenter: <path d="M2 8h12M4.5 3.5v9h2.5v-9zM9 5.5v5h2.5v-5z" />,
  alignBottom: <path d="M2 13.5h12M4.5 3v8h2.5V3zM9 6v5h2.5V6z" />,
  distH: <path d="M2.5 2v12M13.5 2v12M6.5 5h3v6h-3z" />,
  distV: <path d="M2 2.5h12M2 13.5h12M5 6.5h6v3H5z" />,
  tidy: <path d="M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z" />,
  group: <path d="M2 4.5V2h2.5M11.5 2H14v2.5M14 11.5V14h-2.5M4.5 14H2v-2.5M5 5h4v4H5zM7.5 7.5H11V11H7.5" />,
  ungroup: <path d="M3 3h4.5v4.5H3zM8.5 8.5H13V13H8.5" />,
  lock: <path d="M4 7.5h8v6H4zM5.5 7.5V5a2.5 2.5 0 015 0v2.5" />,
  unlock: <path d="M4 7.5h8v6H4zM5.5 7.5V5a2.5 2.5 0 014.8-1" />,
  search: <path d="M7 12A5 5 0 107 2a5 5 0 000 10zM10.6 10.6L14 14" />,
  up: <path d="M4 10l4-4 4 4" />,
  down: <path d="M4 6l4 4 4-4" />,
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  map: <path d="M2 4l4-1.5 4 1.5 4-1.5v9.5L10 13.5 6 12 2 13.5zM6 2.5V12M10 4v9.5" />,
};
function Icon({ name }: { name: string }) {
  return (
    <svg className="strata-canvas__icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  );
}

// ---- the canvas -----------------------------------------------------------------------------------------------

export function DiagramCanvas({
  scene, label, readOnly = false, peers = [], onPresence, templates = true, onOpenRef, initialCamera, camera, onCameraChange, initialTool = 'select',
  onSelectionChange, className,
}: DiagramCanvasProps) {
  const version = useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  /** The board's size, and how much of its top the host covers with floating chrome (`--strata-canvas-inset-top`). */
  const [size, setSize] = useState({ w: 1280, h: 800, measured: false, inset: 0 });
  const [cam, setCam] = useState<Camera>(() => camera ?? initialCamera ?? { x: -640, y: -400, z: 1 });
  const camRef = useRef(cam);
  camRef.current = cam;
  /** The cameras the board set itself (a move to `camera`, the fit on open); any other came from the person. */
  const programCams = useRef(new WeakSet<Camera>());
  const setProgramCam = useCallback((c: Camera) => { programCams.current.add(c); setCam(c); }, []);
  const [tool, setToolState] = useState<CanvasTool>(readOnly ? 'select' : initialTool);
  const [selection, setSelectionState] = useState<string[]>([]);
  const selRef = useRef<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Map<string, Partial<Shape>>>(() => new Map());
  const overridesRef = useRef(overrides);
  overridesRef.current = overrides;
  const [guides, setGuides] = useState<Guide[]>([]);
  /** The section a dragged shape would land in (highlighted while moving). */
  const [dropFrame, setDropFrame] = useState<string | null>(null);
  const [blank, setBlank] = useState(false);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [preview, setPreview] = useState<{ kind: 'box'; box: Box; tool: CanvasTool } | { kind: 'line'; a: Vec; b: Vec; target: string | null } | { kind: 'draw'; pts: Vec[] } | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);
  const [help, setHelp] = useState(false);
  const [announce, setAnnounce] = useState('');
  /** Find on the board (Mod+F): the query and which match is current. */
  const [find, setFind] = useState<{ q: string; i: number } | null>(null);
  /** The right-click menu, at screen coordinates in the board. */
  const [menu, setMenu] = useState<{ x: number; y: number; onShape: boolean } | null>(null);
  /** The arrange menu (align, distribute, tidy up) open from the selection bar. */
  const [arrangeOpen, setArrangeOpen] = useState(false);
  const [minimap, setMinimapState] = useState<boolean>(() => readPref(MINIMAP_KEY) === '1');
  const setMinimap = useCallback((on: boolean) => { setMinimapState(on); writePref(MINIMAP_KEY, on ? '1' : '0'); }, []);
  const dragRef = useRef<Drag | null>(null);
  const lastWrite = useRef(0);
  const lastPresence = useRef(0);
  const pointerWorld = useRef<Vec | null>(null);
  const pasteCount = useRef(0);
  const memClip = useRef<string | null>(null);
  /** Notes made in this session and not yet typed in: left empty, they are removed on blur. */
  const fresh = useRef(new Set<string>());
  const findInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  /** A short line over the tools after an import or a refused drop ("Imported 12 shapes"). */
  const [flash, setFlashState] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setFlash = useCallback((m: string) => {
    setFlashState(m);
    setAnnounce(m);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashState(null), 3200);
  }, []);
  useEffect(() => () => { if (flashTimer.current) clearTimeout(flashTimer.current); }, []);
  const fitted = useRef(!!(initialCamera || camera));
  const mac = useMemo(isMac, []);

  const setTool = useCallback((t: CanvasTool) => setToolState(readOnly && t !== 'select' && t !== 'hand' ? 'select' : t), [readOnly]);

  // ---- derived scene -------------------------------------------------------------------------------------------
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const base = useMemo(() => scene.all(), [scene, version]);
  const shapes = useMemo(() => {
    if (!overrides.size) return base;
    return base.map((s) => { const o = overrides.get(s.id); return o ? ({ ...s, ...o } as Shape) : s; });
  }, [base, overrides]);
  const byId = useMemo(() => new Map(shapes.map((s) => [s.id, s])), [shapes]);
  const look = useCallback((id: string) => byId.get(id), [byId]);
  // Handlers read the latest scene (a remote edit may land between renders).
  const liveShapes = (): Shape[] => {
    if (!overridesRef.current.size) return scene.all();
    return scene.all().map((s) => { const o = overridesRef.current.get(s.id); return o ? ({ ...s, ...o } as Shape) : s; });
  };

  const onSelectionChangeRef = useRef(onSelectionChange);
  onSelectionChangeRef.current = onSelectionChange;
  const setSelection = useCallback((ids: string[]) => {
    const live = ids.filter((id) => scene.has(id));
    const same = live.length === selRef.current.length && live.every((id, i) => id === selRef.current[i]);
    selRef.current = live;
    setSelectionState(live);
    if (!same) onSelectionChangeRef.current?.(live);
    if (live.length === 1) { const s = scene.get(live[0]); if (s) setAnnounce(`Selected ${describeShape(s, scene.lookup)}`); }
    else if (live.length > 1) setAnnounce(`${live.length} shapes selected`);
    else setAnnounce('');
  }, [scene]);

  // Drop selected ids that a peer deleted.
  useEffect(() => {
    if (selRef.current.some((id) => !scene.has(id))) setSelection(selRef.current);
    if (editing && !scene.has(editing)) setEditing(null);
  }, [version, scene, setSelection, editing]);

  // The board takes the keys as soon as it opens (S, R, V… work at once), unless something else has focus.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const a = document.activeElement;
    if (!a || a === document.body) {
      // Focus given on open is not keyboard navigation: no ring until the person tabs.
      rootRef.current?.setAttribute('data-pointer', '');
      rootRef.current?.focus({ preventScroll: true });
    }
  }, []);

  // ---- size and first fit --------------------------------------------------------------------------------------
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const inset = parseFloat(typeof getComputedStyle === 'function' ? getComputedStyle(el).getPropertyValue('--strata-canvas-inset-top') : '') || 0;
      if (r.width && r.height) setSize({ w: r.width, h: r.height, measured: true, inset });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitTo = useCallback((box: Box | null, maxZ = FIT_MAX_Z, program = false) => {
    // The fit on open lands at once; a fit the person asks for eases there (FigJam), so the jump does not disorient.
    const put = program ? setProgramCam : (c: Camera) => easeToRef.current(c, false);
    if (!box) { put({ x: -size.w / 2, y: -size.h / 2, z: 1 }); return; }
    // The fit clears the host's chrome over the top edge too, so the first shape never sits under the header island.
    const pad = FIT_PAD;
    const top = pad + size.inset;
    const tall = Math.max(1, size.h - top - FIT_PAD_BOTTOM);
    const z = clampZ(Math.min(maxZ, (size.w - pad * 2) / Math.max(1, box.w), tall / Math.max(1, box.h)));
    put({ x: box.x + box.w / 2 - size.w / 2 / z, y: box.y + box.h / 2 - (top + tall / 2) / z, z });
  }, [size, setProgramCam]);

  const contentBox = useCallback(() => unionBoxes(scene.all().map((s) => {
    const b = shapeBounds(s, scene.lookup);
    return s.type === 'frame' ? { ...b, y: b.y - FRAME_TITLE, h: b.h + FRAME_TITLE } : b;
  })), [scene]);

  useEffect(() => {
    if (fitted.current || !size.measured) return;
    fitted.current = true;
    fitTo(contentBox(), FIT_MAX_Z, true);
  }, [size, fitTo, contentBox]);

  // ---- the camera, steered and reported -------------------------------------------------------------------------
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const tween = useRef(0);
  /** The frames of an eased move the person asked for (a fit, a zoom step, find): theirs, but not a move that stops the ease. */
  const tweenCams = useRef(new WeakSet<Camera>());
  const stopTween = useCallback(() => { if (tween.current && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(tween.current); tween.current = 0; }, []);
  /** Ease the camera to `to` over CAMERA_MS (a jump under reduced motion); `program` marks the frames as the app's. */
  const easeTo = useCallback((target: Camera, program: boolean) => {
    const to: Camera = { ...target, z: clampZ(target.z) };
    const from = camRef.current;
    stopTween();
    if (from.x === to.x && from.y === to.y && from.z === to.z) return;
    const put = (c: Camera) => { (program ? programCams : tweenCams).current.add(c); camRef.current = c; setCam(c); };
    if (motionReduced() || typeof requestAnimationFrame !== 'function') { put(to); return; }
    // Eased about the view's centre, so a zoom does not swing the board sideways on the way.
    const { w, h } = sizeRef.current;
    const fc = { x: from.x + w / 2 / from.z, y: from.y + h / 2 / from.z };
    const tc = { x: to.x + w / 2 / to.z, y: to.y + h / 2 / to.z };
    const t0 = performance.now();
    let last = from;
    const step = () => {
      // The person moved the board since the last frame: their move wins.
      if (camRef.current !== last) { tween.current = 0; return; }
      // One clock for start and frame (a frame's own timestamp can be on another origin).
      const k = Math.min(1, Math.max(0, (performance.now() - t0) / CAMERA_MS));
      const e = 1 - (1 - k) ** 3;
      const z = from.z + (to.z - from.z) * e;
      const c = { x: fc.x + (tc.x - fc.x) * e, y: fc.y + (tc.y - fc.y) * e };
      last = k >= 1 ? to : { x: c.x - w / 2 / z, y: c.y - h / 2 / z, z };
      put(last);
      tween.current = k < 1 ? requestAnimationFrame(step) : 0;
    };
    tween.current = requestAnimationFrame(step);
  }, [stopTween]);
  const easeToRef = useRef(easeTo);
  easeToRef.current = easeTo;
  const cx = camera?.x;
  const cy = camera?.y;
  const cz = camera?.z;
  useEffect(() => {
    if (cx === undefined || cy === undefined || cz === undefined) return undefined;
    easeTo({ x: cx, y: cy, z: cz }, true);
    return stopTween;
  }, [cx, cy, cz, easeTo, stopTween]);

  const onCameraChangeRef = useRef(onCameraChange);
  onCameraChangeRef.current = onCameraChange;
  /** The camera last reported (the starting one is not). */
  const camSent = useRef(cam);
  const camFrame = useRef(0);
  const camByUser = useRef(false);
  useEffect(() => {
    if (cam === camSent.current) return;
    const user = !programCams.current.has(cam);
    if (user && !tweenCams.current.has(cam)) stopTween();
    camByUser.current ||= user;
    if (camFrame.current) return;
    const flush = () => {
      camFrame.current = 0;
      const c = camRef.current;
      if (c === camSent.current) return;
      camSent.current = c;
      const source = camByUser.current ? 'user' : 'program';
      camByUser.current = false;
      onCameraChangeRef.current?.(c, source);
    };
    if (typeof requestAnimationFrame !== 'function') flush();
    else camFrame.current = requestAnimationFrame(flush);
  }, [cam, stopTween]);
  useEffect(() => () => {
    if (camFrame.current && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(camFrame.current);
    camFrame.current = 0;
    stopTween();
  }, [stopTween]);

  // ---- coordinates ---------------------------------------------------------------------------------------------
  const toWorld = useCallback((clientX: number, clientY: number): Vec => {
    const r = svgRef.current?.getBoundingClientRect();
    const c = camRef.current;
    return { x: (clientX - (r?.left ?? 0)) / c.z + c.x, y: (clientY - (r?.top ?? 0)) / c.z + c.y };
  }, []);
  const toScreen = useCallback((p: Vec): Vec => ({ x: (p.x - cam.x) * cam.z, y: (p.y - cam.y) * cam.z }), [cam]);

  const zoomAt = useCallback((factor: number, at?: Vec, ease = false) => {
    const next = (c: Camera): Camera => {
      const z = clampZ(c.z * factor);
      const sx = at ? (at.x - c.x) * c.z : size.w / 2;
      const sy = at ? (at.y - c.y) * c.z : size.h / 2;
      const wx = c.x + sx / c.z;
      const wy = c.y + sy / c.z;
      return { x: wx - sx / z, y: wy - sy / z, z };
    };
    // A button or key step eases (FigJam); the wheel and a pinch already move in small steps.
    if (ease) easeToRef.current(next(camRef.current), false);
    else setCam(next);
  }, [size]);

  // Wheel: Ctrl/Cmd (and trackpad pinch) zooms about the pointer; otherwise pans.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        // One mouse notch (about 100 px) is a 10 % step, not 2.7×; a trackpad pinch sends many small deltas and stays smooth.
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        zoomAt(Math.exp(-Math.max(-WHEEL_STEP, Math.min(WHEEL_STEP, dy * 0.01))), toWorld(e.clientX, e.clientY));
      } else {
        const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
        const dy = e.shiftKey && !e.deltaX ? 0 : e.deltaY;
        setCam((c) => ({ ...c, x: c.x + dx / c.z, y: c.y + dy / c.z }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt, toWorld]);

  // ---- presence ------------------------------------------------------------------------------------------------
  const presenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendPresence = useCallback((cursor: Vec | null, force = false) => {
    if (!onPresence) return;
    const emit = () => {
      presenceTimer.current = null;
      lastPresence.current = Date.now();
      const c = pointerWorld.current;
      onPresence({ cursor: c ? { x: Math.round(c.x), y: Math.round(c.y) } : null, selection: selRef.current });
    };
    pointerWorld.current = cursor;
    const wait = PRESENCE_MS - (Date.now() - lastPresence.current);
    if (force || wait <= 0) { if (presenceTimer.current) clearTimeout(presenceTimer.current); emit(); return; }
    // Throttled, never dropped: the last position goes out when the window ends.
    if (!presenceTimer.current) presenceTimer.current = setTimeout(emit, wait);
  }, [onPresence]);
  useEffect(() => () => { if (presenceTimer.current) clearTimeout(presenceTimer.current); }, []);
  useEffect(() => { sendPresence(pointerWorld.current, true); }, [selection, sendPresence]);

  // ---- hit testing ---------------------------------------------------------------------------------------------
  const hitAt = useCallback((p: Vec, opts: { frameInterior?: boolean; skip?: Set<string>; noConnectors?: boolean } = {}): Shape | null => {
    const tol = 4 / camRef.current.z;
    const all = liveShapes();
    const m = new Map(all.map((s) => [s.id, s]));
    const get = (id: string) => m.get(id);
    for (let i = all.length - 1; i >= 0; i--) {
      const s = all[i];
      if (opts.skip?.has(s.id)) continue;
      if (opts.noConnectors && s.type === 'connector') continue;
      if (hitShape(s, p, tol, get, opts.frameInterior)) return s;
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  /** The shape a connector end would bind to under `p` (no connectors, no frames' empty interiors, not `skip`). */
  const bindTarget = useCallback((p: Vec, skip?: string): Shape | null => {
    const s = hitAt(p, { noConnectors: true, skip: skip ? new Set([skip]) : undefined });
    return s && s.type !== 'draw' ? s : null;
  }, [hitAt]);

  // ---- writes --------------------------------------------------------------------------------------------------
  const flush = useCallback((final: boolean) => {
    const o = overridesRef.current;
    if (!o.size) return;
    const patches: Record<string, Partial<Shape>> = {};
    for (const [id, p] of o) if (scene.has(id)) patches[id] = p;
    scene.updateMany(patches);
    lastWrite.current = Date.now();
    if (final) { overridesRef.current = new Map(); setOverrides(overridesRef.current); }
  }, [scene]);

  const putOverrides = useCallback((m: Map<string, Partial<Shape>>) => {
    overridesRef.current = m;
    setOverrides(m);
    if (Date.now() - lastWrite.current >= WRITE_MS) flush(false);
  }, [flush]);

  const selectionBox = useMemo((): Box | null => {
    const boxes = selection.map((id) => byId.get(id)).filter((s): s is Shape => !!s).map((s) => shapeBounds(s, look));
    return unionBoxes(boxes);
  }, [selection, byId, look]);

  const startEditing = useCallback((id: string) => {
    if (readOnly) return;
    const s = scene.get(id);
    if (!s || s.type === 'draw' || s.locked) return;
    setSelection([id]);
    setEditing(id);
  }, [readOnly, scene, setSelection]);

  /** Reparent moved shapes into the frame their centre now sits in (or out to the page). */
  const settleParents = useCallback((ids: string[]) => {
    const frames = scene.all().filter((s) => s.type === 'frame' && !ids.includes(s.id)).reverse();
    const into = new Map<string | null, string[]>();
    for (const id of ids) {
      const s = scene.get(id);
      if (!s || s.type === 'connector' || s.type === 'frame' && ids.includes(s.parent ?? '')) continue;
      if (s.parent && ids.includes(s.parent)) continue;
      const c = { x: s.x + s.w / 2, y: s.y + s.h / 2 };
      const f = frames.find((fr) => fr.id !== id && c.x >= fr.x && c.x <= fr.x + fr.w && c.y >= fr.y && c.y <= fr.y + fr.h && !scene.descendants(id).includes(fr.id));
      const next = f ? f.id : null;
      if ((s.parent ?? null) !== next) into.set(next, [...(into.get(next) ?? []), id]);
    }
    for (const [parent, list] of into) scene.reparent(list, parent);
  }, [scene]);

  // ---- actions -------------------------------------------------------------------------------------------------
  const removeSelection = useCallback(() => {
    // A locked shape stays put through a delete too (FigJam); unlock it first.
    const ids = selRef.current.filter((id) => !scene.get(id)?.locked);
    if (readOnly || !ids.length) return;
    scene.stopCapturing();
    scene.remove(ids);
    scene.stopCapturing();
    setSelection(selRef.current.filter((id) => !ids.includes(id)));
  }, [readOnly, scene, setSelection]);

  /** `ids` with every other member of any group they touch: a group selects and moves as one (FigJam, Figma). */
  const withGroups = useCallback((ids: string[]): string[] => {
    const groups = new Set<string>();
    for (const id of ids) { const g = scene.get(id)?.group; if (g) groups.add(g); }
    if (!groups.size) return ids;
    const out = [...ids];
    const seen = new Set(ids);
    for (const s of scene.all()) if (s.group && groups.has(s.group) && !seen.has(s.id)) { out.push(s.id); seen.add(s.id); }
    return out;
  }, [scene]);

  const group = useCallback(() => {
    const ids = selRef.current.filter((id) => !scene.get(id)?.locked);
    if (readOnly || ids.length < 2) return;
    const g = newShapeId();
    scene.stopCapturing();
    scene.updateMany(Object.fromEntries(ids.map((id) => [id, { group: g }])));
    scene.stopCapturing();
    setAnnounce(`Grouped ${ids.length} shapes`);
  }, [readOnly, scene]);

  const ungroup = useCallback(() => {
    const ids = selRef.current.filter((id) => scene.get(id)?.group);
    if (readOnly || !ids.length) return;
    scene.stopCapturing();
    scene.updateMany(Object.fromEntries(ids.map((id) => [id, { group: undefined }])));
    scene.stopCapturing();
    setAnnounce('Ungrouped');
  }, [readOnly, scene]);

  /** Lock the selection, or unlock it when every shape in it is locked already. */
  const toggleLock = useCallback(() => {
    const ids = selRef.current;
    if (readOnly || !ids.length) return;
    const lock = ids.some((id) => !scene.get(id)?.locked);
    scene.stopCapturing();
    scene.updateMany(Object.fromEntries(ids.map((id) => [id, { locked: lock ? true : undefined }])));
    scene.stopCapturing();
    setAnnounce(lock ? 'Locked' : 'Unlocked');
  }, [readOnly, scene]);

  /**
   * Align, distribute or tidy the selection. A group, and a section with its contents, moves as one unit; a shape
   * whose section is selected moves with it; locked shapes and connectors stay (bound ends follow). One undo step.
   */
  const arrange = useCallback((how: (items: { id: string; box: Box }[]) => Record<string, { dx: number; dy: number }>) => {
    if (readOnly) return;
    const sel = new Set(selRef.current);
    const units = new Map<string, string[]>();
    for (const id of selRef.current) {
      const s = scene.get(id);
      if (!s || s.type === 'connector' || s.locked || (s.parent && sel.has(s.parent))) continue;
      const key = s.group ? `group:${s.group}` : id;
      const members = s.type === 'frame' ? [id, ...scene.descendants(id)] : [id];
      units.set(key, [...(units.get(key) ?? []), ...members]);
    }
    const items = [...units].flatMap(([id, members]) => {
      const box = unionBoxes(members.flatMap((m) => { const s = scene.get(m); return s && s.type !== 'connector' ? [shapeBounds(s)] : []; }));
      return box ? [{ id, box }] : [];
    });
    if (items.length < 2) return;
    const deltas = how(items);
    const patches: Record<string, Partial<Shape>> = {};
    for (const [key, members] of units) {
      const d = deltas[key];
      if (!d || (!d.dx && !d.dy)) continue;
      for (const m of members) {
        const s = scene.get(m);
        if (s && s.type !== 'connector') patches[m] = { x: Math.round(s.x + d.dx), y: Math.round(s.y + d.dy) };
      }
    }
    if (!Object.keys(patches).length) return;
    scene.stopCapturing();
    scene.updateMany(patches);
    scene.stopCapturing();
  }, [readOnly, scene]);
  const align = useCallback((how: AlignHow) => arrange((items) => alignBoxes(items, how)), [arrange]);
  const distribute = useCallback((axis: 'x' | 'y') => arrange((items) => distributeBoxes(items, axis)), [arrange]);
  const tidy = useCallback(() => arrange((items) => tidyBoxes(items)), [arrange]);

  const duplicate = useCallback(() => {
    if (readOnly || !selRef.current.length) return;
    const ids = pasteClip(scene, serializeSelection(scene, selRef.current), 24, 24);
    setSelection(ids);
  }, [readOnly, scene, setSelection]);

  /** Add a shape beside `id` (the "+" handles, Mod+Enter); geo shapes get a connector to it. */
  const addBeside = useCallback((id: string, side: 'top' | 'right' | 'bottom' | 'left') => {
    const s = scene.get(id);
    if (!s || readOnly) return;
    const gap = s.type === 'sticky' ? 24 : 80;
    const { x, y } = freeSlot(s, side, gap, scene.all());
    const input: ShapeInput[] = [{ id: 'n', type: s.type, kind: s.kind, color: s.color, size: s.size, w: s.w, h: s.h, x, y, parent: s.parent, text: '' }];
    if (s.type === 'geo') input.push({ id: 'c', type: 'connector', from: { shape: id, anchor: 'auto' }, to: { shape: 'n', anchor: 'auto' } });
    const ids = scene.createMany(input);
    const created = ids.get('n');
    if (created) { fresh.current.add(created); startEditing(created); }
  }, [readOnly, scene, startEditing]);

  const frameSelection = useCallback(() => {
    const box = selectionBox;
    if (readOnly || !box) return;
    const pad = 40;
    scene.stopCapturing();
    const f = scene.create({ type: 'frame', x: Math.round(box.x - pad), y: Math.round(box.y - pad - 16), w: Math.round(box.w + pad * 2), h: Math.round(box.h + pad * 2 + 16), text: nextSectionName(scene.all()), index: scene.bottomIndex(null) });
    scene.reparent(selRef.current.filter((id) => scene.get(id)?.type !== 'connector'), f);
    scene.stopCapturing();
    setSelection([f]);
  }, [readOnly, scene, selectionBox, setSelection]);

  const doTemplate = useCallback((id: TemplateId) => {
    const c = camRef.current;
    const at = { x: Math.round(c.x + size.w / 2 / c.z), y: Math.round(c.y + size.h / 2 / c.z) };
    const ids = insertTemplate(scene, id, at);
    setSelection([]);
    requestAnimationFrame?.(() => fitTo(contentBox()));
    return ids;
  }, [scene, size, fitTo, contentBox, setSelection]);

  // ---- pointer -------------------------------------------------------------------------------------------------
  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    setMenu(null);
    setArrangeOpen(false);
    if (e.button === 2) return;
    rootRef.current?.setAttribute('data-pointer', '');
    rootRef.current?.focus({ preventScroll: true });
    if (editing) { setEditing(null); }
    const p = toWorld(e.clientX, e.clientY);
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const handleEl = (e.target as Element).closest?.('[data-handle]');
    const handle = handleEl?.getAttribute('data-handle') ?? null;

    if (e.button === 1 || spaceDown || tool === 'hand') {
      dragRef.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, cam: camRef.current };
      return;
    }
    if (handle && !readOnly) {
      const sel = selRef.current;
      if (handle === 'rotate' && sel.length === 1) {
        const s = scene.get(sel[0]);
        if (s && !s.locked) { scene.beginGesture(); dragRef.current = { kind: 'rotate', id: s.id, start: p, orig: s }; }
        return;
      }
      if (handle.startsWith('end:')) {
        scene.beginGesture();
        dragRef.current = { kind: 'endpoint', id: sel[0], end: handle === 'end:from' ? 'from' : 'to' };
        return;
      }
      if (handle.startsWith('add:')) {
        const id = sel[0];
        dragRef.current = { kind: 'connect', from: { shape: id, anchor: 'auto' }, route: 'elbow', start: p, moved: false };
        (dragRef.current as { addSide?: string }).addSide = handle.slice(4);
        return;
      }
      if (selectionBox) {
        const orig = new Map<string, Shape>();
        for (const id of sel) { const s = scene.get(id); if (s && !s.locked) orig.set(id, s); }
        if (!orig.size) return;
        scene.beginGesture();
        dragRef.current = { kind: 'resize', handle, start: p, orig, box: selectionBox };
      }
      return;
    }

    if (!readOnly && CREATE_TOOLS.includes(tool)) { dragRef.current = { kind: 'create', tool, start: p }; return; }
    if (!readOnly && (tool === 'line' || tool === 'elbow')) {
      const t = bindTarget(p);
      dragRef.current = { kind: 'connect', from: t ? { shape: t.id, anchor: 'auto' } : { x: Math.round(p.x), y: Math.round(p.y) }, route: tool === 'line' ? 'straight' : 'elbow', start: p, moved: false };
      return;
    }
    if (!readOnly && tool === 'draw') { dragRef.current = { kind: 'draw', points: [p] }; return; }

    // select
    const hit = hitAt(p);
    if (!hit && readOnly && !e.shiftKey) {
      // View only: a drag on the empty board moves it (FigJam's and Miro's view-only boards); Shift-drag still selects.
      setSelection([]);
      dragRef.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, cam: camRef.current };
      return;
    }
    if (!hit) {
      dragRef.current = { kind: 'marquee', start: p, base: e.shiftKey ? selRef.current : [] };
      if (!e.shiftKey) setSelection([]);
      return;
    }
    let sel = selRef.current;
    const unit = withGroups([hit.id]);
    if (e.shiftKey) {
      const had = sel.includes(hit.id);
      sel = had ? sel.filter((id) => !unit.includes(id)) : [...sel, ...unit.filter((id) => !sel.includes(id))];
      setSelection(sel);
      if (had) return;
    } else if (!sel.includes(hit.id)) {
      sel = unit;
      setSelection(sel);
    }
    if (readOnly) return;
    if (e.altKey) {
      sel = pasteClip(scene, serializeSelection(scene, sel), 0, 0);
      setSelection(sel);
    }
    const moving = new Set<string>();
    for (const id of sel) {
      const s = scene.get(id);
      if (!s || s.locked) continue;
      moving.add(id);
      if (s.type === 'frame') for (const d of scene.descendants(id)) moving.add(d);
    }
    const orig = new Map<string, Shape>();
    for (const id of moving) { const s = scene.get(id); if (s) orig.set(id, s); }
    const ids = [...moving];
    const box = unionBoxes(ids.map((id) => shapeBounds(orig.get(id)!, scene.lookup))) ?? { x: p.x, y: p.y, w: 0, h: 0 };
    const c = camRef.current;
    const view = { x: c.x, y: c.y, w: size.w / c.z, h: size.h / c.z };
    const others = scene.all()
      .filter((s) => !moving.has(s.id) && s.type !== 'connector' && s.type !== 'draw')
      .map((s) => shapeBounds(s))
      .filter((b) => intersects(b, view));
    // Frames a dragged note could drop into: not moving, not inside what moves. Moving only frames drops nowhere.
    const tops = ids.filter((id) => { const s = orig.get(id)!; return s.type !== 'connector' && !(s.parent && moving.has(s.parent)); });
    const targets = tops.some((id) => orig.get(id)!.type !== 'frame')
      ? scene.all().filter((s) => s.type === 'frame' && !moving.has(s.id)).reverse().map((s) => ({ id: s.id, x: s.x, y: s.y, w: s.w, h: s.h }))
      : [];
    scene.beginGesture();
    dragRef.current = { kind: 'move', start: p, ids, orig, moved: false, others, box, targets };
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = toWorld(e.clientX, e.clientY);
    pointerWorld.current = p;
    sendPresence(p);
    const d = dragRef.current;
    if (!d) return;
    switch (d.kind) {
      case 'pan': {
        setCam({ ...d.cam, x: d.cam.x - (e.clientX - d.sx) / d.cam.z, y: d.cam.y - (e.clientY - d.sy) / d.cam.z });
        return;
      }
      case 'move': {
        let dx = p.x - d.start.x;
        let dy = p.y - d.start.y;
        if (!d.moved && Math.hypot(dx, dy) * camRef.current.z < 3) return;
        d.moved = true;
        if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
        let g: Guide[] = [];
        if (!(e.metaKey || e.ctrlKey)) {
          const moved = { ...d.box, x: d.box.x + dx, y: d.box.y + dy };
          const r = snapBox(moved, d.others, SNAP_PX / camRef.current.z, { x: !e.shiftKey || dx !== 0, y: !e.shiftKey || dy !== 0 });
          dx += r.dx; dy += r.dy; g = r.guides;
        }
        setGuides(g);
        {
          const cx = d.box.x + dx + d.box.w / 2;
          const cy = d.box.y + dy + d.box.h / 2;
          const f = d.targets.find((t) => cx >= t.x && cx <= t.x + t.w && cy >= t.y && cy <= t.y + t.h);
          setDropFrame(f ? f.id : null);
        }
        const m = new Map<string, Partial<Shape>>();
        for (const [id, s] of d.orig) {
          if (s.type === 'connector') {
            const patch: Partial<Shape> = {};
            if (s.from && !isBound(s.from)) patch.from = { x: Math.round(s.from.x + dx), y: Math.round(s.from.y + dy) };
            if (s.to && !isBound(s.to)) patch.to = { x: Math.round(s.to.x + dx), y: Math.round(s.to.y + dy) };
            if (patch.from || patch.to) m.set(id, patch);
          } else {
            m.set(id, { x: Math.round(s.x + dx), y: Math.round(s.y + dy) });
          }
        }
        putOverrides(m);
        return;
      }
      case 'resize': {
        const m = new Map<string, Partial<Shape>>();
        if (d.orig.size === 1) {
          const s = [...d.orig.values()][0];
          const c0 = { x: s.x + s.w / 2, y: s.y + s.h / 2 };
          const l = rotate(p, c0, -(s.rot || 0));
          let x0 = s.x; let y0 = s.y; let x1 = s.x + s.w; let y1 = s.y + s.h;
          if (d.handle.includes('w')) x0 = Math.min(l.x, x1 - 8);
          if (d.handle.includes('e')) x1 = Math.max(l.x, x0 + 8);
          if (d.handle.includes('n')) y0 = Math.min(l.y, y1 - 8);
          if (d.handle.includes('s')) y1 = Math.max(l.y, y0 + 8);
          if ((e.shiftKey || s.type === 'sticky') && d.handle.length === 2) {
            const ratio = s.w / s.h;
            const w = x1 - x0; const h = y1 - y0;
            if (w / h > ratio) { const nh = w / ratio; if (d.handle.includes('n')) y0 = y1 - nh; else y1 = y0 + nh; }
            else { const nw = h * ratio; if (d.handle.includes('w')) x0 = x1 - nw; else x1 = x0 + nw; }
          }
          const nc = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
          const wc = rotate(nc, c0, s.rot || 0);
          const w = x1 - x0; const h = y1 - y0;
          m.set(s.id, { x: Math.round(wc.x - w / 2), y: Math.round(wc.y - h / 2), w: Math.round(w), h: Math.round(h) });
        } else {
          const b = d.box;
          let x0 = b.x; let y0 = b.y; let x1 = b.x + b.w; let y1 = b.y + b.h;
          if (d.handle.includes('w')) x0 = Math.min(p.x, x1 - 8);
          if (d.handle.includes('e')) x1 = Math.max(p.x, x0 + 8);
          if (d.handle.includes('n')) y0 = Math.min(p.y, y1 - 8);
          if (d.handle.includes('s')) y1 = Math.max(p.y, y0 + 8);
          let sx = (x1 - x0) / Math.max(1, b.w);
          let sy = (y1 - y0) / Math.max(1, b.h);
          if (e.shiftKey || d.handle.length === 2) { const k = d.handle.length === 2 ? Math.max(sx, sy) : sx; sx = k; sy = k; }
          const ax = d.handle.includes('w') ? b.x + b.w : b.x;
          const ay = d.handle.includes('n') ? b.y + b.h : b.y;
          for (const [id, s] of d.orig) {
            if (s.type === 'connector') continue;
            m.set(id, { x: Math.round(ax + (s.x - ax) * sx), y: Math.round(ay + (s.y - ay) * sy), w: Math.max(8, Math.round(s.w * sx)), h: Math.max(8, Math.round(s.h * sy)) });
          }
        }
        putOverrides(m);
        return;
      }
      case 'rotate': {
        const s = d.orig;
        const c = { x: s.x + s.w / 2, y: s.y + s.h / 2 };
        let a = (s.rot || 0) + Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(d.start.y - c.y, d.start.x - c.x);
        const step = Math.PI / 12;
        if (e.shiftKey) a = Math.round(a / step) * step;
        a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        putOverrides(new Map([[s.id, { rot: Math.round(a * 1000) / 1000 }]]));
        return;
      }
      case 'marquee': {
        const box = normalizeBox(d.start, p);
        setMarquee(box);
        // A locked shape (a background, a sketch under the work) is never swept up by a marquee (FigJam).
        const hits = scene.all().filter((s) => {
          if (s.locked) return false;
          const b = shapeBounds(s, scene.lookup);
          return s.type === 'frame' ? contains(box, b) : intersects(box, b) && (s.type !== 'connector' || contains(box, b));
        }).map((s) => s.id);
        setSelection(withGroups([...new Set([...d.base, ...hits])]));
        return;
      }
      case 'create': {
        const box = normalizeBox(d.start, p);
        if (e.shiftKey) { const k = Math.max(box.w, box.h); box.w = k; box.h = k; }
        setPreview({ kind: 'box', box, tool: d.tool });
        return;
      }
      case 'connect': {
        if (!d.moved && Math.hypot(p.x - d.start.x, p.y - d.start.y) * camRef.current.z < 4) return;
        d.moved = true;
        const t = bindTarget(p, isBound(d.from) ? d.from.shape : undefined);
        const a = isBound(d.from) ? (() => { const s = scene.get((d.from as { shape: string }).shape); return s ? { x: s.x + s.w / 2, y: s.y + s.h / 2 } : d.start; })() : (d.from as Vec);
        setPreview({ kind: 'line', a, b: p, target: t?.id ?? null });
        return;
      }
      case 'endpoint': {
        const c = scene.get(d.id);
        if (!c) return;
        const other = d.end === 'from' ? c.to : c.from;
        const t = bindTarget(p, isBound(other) ? other.shape : undefined);
        const ep: Endpoint = t ? { shape: t.id, anchor: 'auto' } : { x: Math.round(p.x), y: Math.round(p.y) };
        setPreview(t ? { kind: 'line', a: p, b: p, target: t.id } : null);
        putOverrides(new Map([[d.id, { [d.end]: ep }]]));
        return;
      }
      case 'draw': {
        const last = d.points[d.points.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) * camRef.current.z < 2) return;
        if (d.points.length < 3990) d.points.push(p);
        setPreview({ kind: 'draw', pts: [...d.points] });
        return;
      }
    }
  };

  const endDrag = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    (e.currentTarget as Element).releasePointerCapture?.(e.pointerId);
    if (!d) return;
    const p = toWorld(e.clientX, e.clientY);
    setGuides([]);
    setDropFrame(null);
    setMarquee(null);
    setPreview(null);
    switch (d.kind) {
      case 'move':
        if (d.moved) { flush(true); settleParents(d.ids); }
        scene.endGesture();
        if (d.moved) return;
        if (!e.shiftKey && selRef.current.length > 1) {
          const hit = hitAt(p);
          if (hit && !hit.group) setSelection([hit.id]);
        }
        return;
      case 'resize':
      case 'rotate':
      case 'endpoint':
        flush(true);
        scene.endGesture();
        return;
      case 'create': {
        const box = normalizeBox(d.start, p);
        const dragged = box.w * camRef.current.z > 6 || box.h * camRef.current.z > 6;
        const input = inputFor(d.tool, dragged ? box : null, d.start, d.tool === 'frame' ? scene.all() : []);
        const frame = d.tool === 'frame' ? null : scene.all().filter((s) => s.type === 'frame').reverse()
          .find((f) => input.x! + input.w! / 2 >= f.x && input.x! + input.w! / 2 <= f.x + f.w && input.y! + input.h! / 2 >= f.y && input.y! + input.h! / 2 <= f.y + f.h);
        scene.stopCapturing();
        const id = scene.create({ ...input, parent: frame ? frame.id : null, ...(d.tool === 'frame' ? { index: scene.bottomIndex(null) } : {}) });
        if (d.tool === 'frame') {
          const inside = scene.all().filter((s) => s.id !== id && !s.parent && s.type !== 'connector' && contains(input as Box, shapeBounds(s)));
          if (inside.length) scene.reparent(inside.map((s) => s.id), id);
        }
        scene.stopCapturing();
        setTool('select');
        // A note or text is made empty and dropped if left so; a shape is kept, and you can type its label at once (FigJam).
        if (d.tool === 'sticky' || d.tool === 'text') { fresh.current.add(id); startEditing(id); }
        else if (d.tool !== 'frame') startEditing(id);
        else setSelection([id]);
        return;
      }
      case 'connect': {
        const side = (d as { addSide?: string }).addSide as 'top' | 'right' | 'bottom' | 'left' | undefined;
        if (!d.moved) { if (side && isBound(d.from)) addBeside(d.from.shape, side); return; }
        const t = bindTarget(p, isBound(d.from) ? d.from.shape : undefined);
        scene.stopCapturing();
        let to: Endpoint = t ? { shape: t.id, anchor: 'auto' } : { x: Math.round(p.x), y: Math.round(p.y) };
        if (!t && side && isBound(d.from)) {
          // Dropped on empty board from a "+" handle: make the next shape there (FigJam).
          const src = scene.get(d.from.shape);
          if (src) {
            const nid = scene.create({ type: src.type, kind: src.kind, color: src.color, w: src.w, h: src.h, x: Math.round(p.x - src.w / 2), y: Math.round(p.y - src.h / 2), parent: src.parent, text: '' });
            to = { shape: nid, anchor: 'auto' };
          }
        }
        const id = scene.create({ type: 'connector', route: d.route, from: d.from, to });
        scene.stopCapturing();
        setTool('select');
        setSelection([id]);
        return;
      }
      case 'draw': {
        if (d.points.length < 2) return;
        const minX = Math.min(...d.points.map((q) => q.x));
        const minY = Math.min(...d.points.map((q) => q.y));
        const rel = d.points.map((q) => [q.x - minX, q.y - minY] as [number, number]);
        const maxX = Math.max(...rel.map((q) => q[0]));
        const maxY = Math.max(...rel.map((q) => q[1]));
        scene.create({ type: 'draw', x: Math.round(minX), y: Math.round(minY), w: Math.round(maxX), h: Math.round(maxY), pts: encodePoints(rel) });
        return;
      }
      default:
        return;
    }
  };

  const onDoubleClick = (e: ReactMouseEvent<SVGSVGElement>) => {
    const p = toWorld(e.clientX, e.clientY);
    if (readOnly) {
      // Read-only: nothing to edit, so a double-click on a linked shape opens its link.
      const linked = hitAt(p);
      if (linked?.ref && /^(iluisa:|https:\/\/)/.test(linked.ref)) onOpenRef?.(linked.ref);
      return;
    }
    // A section's name chip is drawn without pointer events; a double-click on it renames the section (FigJam).
    const zc = Math.max(camRef.current.z, CHIP_MIN_Z);
    const chipOf = liveShapes().filter((f) => f.type === 'frame').reverse()
      .find((f) => p.x >= f.x + 8 / zc && p.x <= f.x + Math.min(f.w, 200 / zc) && p.y >= f.y + 8 / zc && p.y <= f.y + 34 / zc);
    if (chipOf) { startEditing(chipOf.id); return; }
    const hit = hitAt(p);
    if (hit) {
      if (hit.ref && /^(iluisa:|https:\/\/)/.test(hit.ref) && (e.metaKey || e.ctrlKey)) { onOpenRef?.(hit.ref); return; }
      startEditing(hit.id);
      return;
    }
    const id = scene.create({ ...inputFor('text', null, p), x: Math.round(p.x), y: Math.round(p.y - 16) });
    startEditing(id);
  };

  // ---- keys ----------------------------------------------------------------------------------------------------
  const zoomSelection = useCallback(() => {
    if (selectionBox) fitTo(selectionBox, 2);
  }, [selectionBox, fitTo]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.closest('[data-canvas-chrome]') && e.key !== 'Escape' && !(e.metaKey || e.ctrlKey)) return;
    if (e.key === 'Tab') rootRef.current?.removeAttribute('data-pointer');
    if (e.key === ' ' && !e.repeat) { setSpaceDown(true); e.preventDefault(); return; }
    // Alt+Enter on one selected linked shape opens its link (the keyboard's Mod+double-click); read-only, Enter does.
    if (e.key === 'Enter' && (e.altKey || (readOnly && !e.metaKey && !e.ctrlKey && !e.shiftKey)) && selRef.current.length === 1) {
      const linked = scene.get(selRef.current[0]);
      if (linked?.ref && /^(iluisa:|https:\/\/)/.test(linked.ref) && onOpenRef) { e.preventDefault(); onOpenRef(linked.ref); return; }
    }
    const a = resolveShortcut(e, mac);
    if (!a) return;
    if (readOnly && !['tool', 'escape', 'zoomFit', 'zoomSelection', 'zoomReset', 'zoomIn', 'zoomOut', 'selectAll', 'help', 'find', 'minimap'].includes(a.kind)) return;
    e.preventDefault();
    switch (a.kind) {
      case 'tool': setTool(a.tool); return;
      case 'undo': scene.undo(); return;
      case 'redo': scene.redo(); return;
      case 'delete': removeSelection(); return;
      case 'escape':
        if (menu) setMenu(null); else if (arrangeOpen) setArrangeOpen(false); else if (help) setHelp(false);
        else if (tool !== 'select') setTool('select'); else setSelection([]);
        return;
      case 'edit': if (selRef.current.length === 1) startEditing(selRef.current[0]); return;
      case 'selectAll': setSelection(scene.all().map((s) => s.id)); return;
      case 'duplicate': duplicate(); return;
      case 'frameSelection': frameSelection(); return;
      case 'nextSticky': { const s = selRef.current.length === 1 ? scene.get(selRef.current[0]) : undefined; if (s && (s.type === 'sticky' || s.type === 'geo')) addBeside(s.id, 'right'); return; }
      case 'order': if (selRef.current.length) scene.reorder(selRef.current, a.how); return;
      case 'nudge': {
        const patches: Record<string, Partial<Shape>> = {};
        for (const id of selRef.current) {
          const s = scene.get(id);
          if (!s || s.locked || s.type === 'connector') continue;
          patches[id] = { x: s.x + a.dx, y: s.y + a.dy };
          if (s.type === 'frame') for (const k of scene.descendants(id)) { const c = scene.get(k); if (c && c.type !== 'connector') patches[k] = { x: c.x + a.dx, y: c.y + a.dy }; }
        }
        scene.updateMany(patches);
        return;
      }
      case 'zoomFit': fitTo(contentBox()); return;
      case 'zoomSelection': zoomSelection(); return;
      case 'zoomReset': zoomAt(1 / camRef.current.z, undefined, true); return;
      case 'zoomIn': zoomAt(1.25, undefined, true); return;
      case 'zoomOut': zoomAt(0.8, undefined, true); return;
      case 'help': setHelp((h) => !h); return;
      case 'group': group(); return;
      case 'ungroup': ungroup(); return;
      case 'lock': toggleLock(); return;
      case 'align': align(a.how); return;
      case 'distribute': distribute(a.axis); return;
      case 'tidy': tidy(); return;
      case 'find': setFind((f) => f ?? { q: '', i: 0 }); requestAnimationFrame?.(() => findInputRef.current?.select()); return;
      case 'minimap': setMinimap(!minimap); return;
    }
  };
  const onKeyUp = (e: ReactKeyboardEvent<HTMLDivElement>) => { if (e.key === ' ') setSpaceDown(false); };

  // ---- clipboard -----------------------------------------------------------------------------------------------
  const onCopy = (e: ReactClipboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'INPUT' || !selRef.current.length) return;
    const text = clipToText(serializeSelection(scene, selRef.current));
    memClip.current = text;
    pasteCount.current = 0;
    e.clipboardData?.setData('text/plain', text);
    e.preventDefault();
  };
  const onCut = (e: ReactClipboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).tagName === 'TEXTAREA' || !selRef.current.length || readOnly) return;
    onCopy(e);
    removeSelection();
  };
  const viewCentre = (): Vec => { const c = camRef.current; return { x: c.x + size.w / 2 / c.z, y: c.y + (size.inset + (size.h - size.inset) / 2) / c.z }; };

  /** Select what an import made and bring it into view when any of it is off screen. */
  const showImported = (ids: string[], what: string) => {
    setSelection(ids);
    const box = unionBoxes(ids.flatMap((id) => { const s = scene.get(id); return s ? [shapeBounds(s, scene.lookup)] : []; }));
    const c = camRef.current;
    if (box && !contains({ x: c.x, y: c.y + size.inset / c.z, w: size.w / c.z, h: (size.h - size.inset) / c.z }, box)) fitTo(box, Math.max(c.z, 1));
    setFlash(`Imported ${what}`);
  };
  const putDiagram = (json: DiagramJSON | null, at: Vec): boolean => {
    if (!json || !json.shapes?.length) return false;
    const ids = insertDiagramJSON(scene, json, at);
    showImported(ids, `${ids.length} ${ids.length === 1 ? 'shape' : 'shapes'}`);
    return true;
  };

  /**
   * Paste text: our own clip, an exported Iluisa SVG (its diagram comes back editable), a Mermaid flowchart (shapes
   * and connectors, laid out, one undo step), or plain words (a note, or a text block when long).
   */
  const pasteText = (text: string, at: Vec) => {
    const clip = parseClip(text);
    if (clip) {
      pasteCount.current += 1;
      setSelection(pasteClip(scene, clip, 24 * pasteCount.current, 24 * pasteCount.current));
      return;
    }
    if (/^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/.test(text) && putDiagram(diagramFromSvg(text), at)) return;
    if (isMermaidFlowchart(text)) {
      const ids = insertMermaid(scene, text, at);
      if (ids?.length) { showImported(ids, `a flowchart (${ids.length} shapes)`); return; }
    }
    const trimmed = text.slice(0, 2000);
    const id = scene.create(trimmed.length > 80 || trimmed.includes('\n')
      ? { type: 'text', x: Math.round(at.x), y: Math.round(at.y), w: 400, h: 32 * Math.min(20, trimmed.split('\n').length), text: trimmed }
      : { type: 'sticky', x: Math.round(at.x - 100), y: Math.round(at.y - 100), text: trimmed });
    setSelection([id]);
  };

  /** A dropped or pasted file: a PNG or SVG exported from a board (editable again, like draw.io and Excalidraw), or `.iluisa-diagram.json`. */
  const importFiles = async (files: File[], at: Vec): Promise<boolean> => {
    const file = files.find((f) => /png|svg|json/.test(f.type) || /\.(png|svg|json)$/i.test(f.name));
    if (!file) return false;
    try {
      if (file.type === 'image/png' || /\.png$/i.test(file.name)) {
        if (putDiagram(diagramFromPng(new Uint8Array(await file.arrayBuffer())), at)) return true;
      } else if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
        if (putDiagram(diagramFromSvg(await file.text()), at)) return true;
      } else {
        const json = JSON.parse(await file.text()) as DiagramJSON;
        if (json?.format === 'iluisa-diagram' && putDiagram(json, at)) return true;
      }
    } catch {
      // Unreadable or not ours: said below.
    }
    setFlash('Only pictures exported from a board can be dropped here');
    return true;
  };

  const onPaste = (e: ReactClipboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'INPUT' || readOnly) return;
    const at = pointerWorld.current ?? viewCentre();
    const files = Array.from(e.clipboardData?.files ?? []);
    if (files.length) { e.preventDefault(); void importFiles(files, at); return; }
    const text = e.clipboardData?.getData('text/plain') || memClip.current || '';
    if (!text) return;
    e.preventDefault();
    pasteText(text, at);
  };
  const onDragOver = (e: ReactDragEvent<HTMLDivElement>) => { if (!readOnly && e.dataTransfer?.types?.includes('Files')) e.preventDefault(); };
  const onDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    const files = Array.from(e.dataTransfer?.files ?? []);
    if (readOnly || !files.length) return;
    e.preventDefault();
    void importFiles(files, toWorld(e.clientX, e.clientY));
  };

  // ---- the right-click menu and its clipboard -------------------------------------------------------------------
  const copySelection = (cut: boolean) => {
    if (!selRef.current.length) return;
    const text = clipToText(serializeSelection(scene, selRef.current));
    memClip.current = text;
    pasteCount.current = 0;
    void navigator.clipboard?.writeText(text).catch(() => undefined);
    if (cut) removeSelection();
  };
  const pasteFromMenu = async (at: Vec) => {
    let text = '';
    try { text = (await navigator.clipboard?.readText()) ?? ''; } catch { /* blocked: fall back to what this board copied */ }
    text ||= memClip.current ?? '';
    if (text) pasteText(text, at);
  };
  const onContextMenu = (e: ReactMouseEvent<SVGSVGElement>) => {
    e.preventDefault();
    if (dragRef.current) return;
    const p = toWorld(e.clientX, e.clientY);
    const hit = hitAt(p);
    if (hit && !selRef.current.includes(hit.id)) setSelection(withGroups([hit.id]));
    if (!hit) setSelection([]);
    pointerWorld.current = p;
    const r = rootRef.current?.getBoundingClientRect();
    setArrangeOpen(false);
    setMenu({ x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0), onShape: !!hit });
  };
  // The menu stays whole inside the board: it flips left or up near an edge.
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el || !menu) return;
    const w = el.offsetWidth; const h = el.offsetHeight;
    el.style.left = `${Math.max(8, menu.x + w + 8 > size.w ? menu.x - w : menu.x)}px`;
    el.style.top = `${Math.max(8, menu.y + h + 8 > size.h ? menu.y - h : menu.y)}px`;
    (el.querySelector('[role="menuitem"]:not(:disabled)') as HTMLElement | null)?.focus({ preventScroll: true });
  }, [menu, size]);

  // ---- find on the board ---------------------------------------------------------------------------------------
  const findQuery = find?.q ?? '';
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const matches = useMemo(() => (findQuery.trim() ? findShapes(base, findQuery) : []), [findQuery, base]);
  /** Select match `i` and ease the board to it, at a zoom you can read it at (FigJam). */
  const goToMatch = useCallback((i: number) => {
    const id = matches[i];
    const s = id ? scene.get(id) : undefined;
    if (!s) return;
    setSelection([id]);
    const b = shapeBounds(s, scene.lookup);
    const room = { w: size.w - 160, h: size.h - size.inset - 160 };
    const z = clampZ(Math.min(Math.max(camRef.current.z, 1), room.w / Math.max(1, b.w), room.h / Math.max(1, b.h)));
    easeTo({ x: b.x + b.w / 2 - size.w / 2 / z, y: b.y + b.h / 2 - (size.inset + (size.h - size.inset) / 2) / z, z }, false);
  }, [matches, scene, size, easeTo, setSelection]);
  const lastFound = useRef('');
  useEffect(() => {
    if (!find || findQuery === lastFound.current) return;
    lastFound.current = findQuery;
    if (matches.length) goToMatch(0);
    // Only a new query jumps; edits to the board while finding leave the view alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [findQuery, matches]);
  const stepFind = (by: number) => {
    if (!find || !matches.length) return;
    const i = (find.i + by + matches.length) % matches.length;
    setFind({ ...find, i });
    goToMatch(i);
  };
  const closeFind = () => { setFind(null); lastFound.current = ''; rootRef.current?.focus({ preventScroll: true }); };

  // ---- rendering -----------------------------------------------------------------------------------------------
  const view: Box = { x: cam.x, y: cam.y, w: size.w / cam.z, h: size.h / cam.z };
  const visible = shapes.filter((s) => {
    if (s.type === 'connector') return true;
    const b = shapeBounds(s);
    return intersects(view, s.type === 'frame' ? { ...b, y: b.y - FRAME_TITLE, h: b.h + FRAME_TITLE } : b);
  });

  const sel1 = selection.length === 1 ? byId.get(selection[0]) : undefined;
  const editShape = editing ? byId.get(editing) : undefined;
  const peerSelections = peers.flatMap((pr) => (pr.selection ?? []).map((id) => ({ id, color: pr.color ?? peerColor(pr.id), name: pr.name })));

  const bare = cam.z < BARE_Z;
  const renderShape = (s: Shape) => {
    if (s.type === 'connector') {
      const p = connectorPath(s, look);
      const pts = p.points;
      if (pts.length < 2) return null;
      const d = s.route === 'curve' ? curvePath(p.start, p.end) : polylinePath(pts, s.route === 'elbow' ? 10 : 0);
      const endFrom = s.route === 'curve' ? (Math.abs(p.end.x - p.start.x) >= Math.abs(p.end.y - p.start.y) ? { x: p.end.x - (p.end.x - p.start.x) / 2, y: p.end.y } : { x: p.end.x, y: p.end.y - (p.end.y - p.start.y) / 2 }) : pts[pts.length - 2];
      const startFrom = s.route === 'curve' ? (Math.abs(p.end.x - p.start.x) >= Math.abs(p.end.y - p.start.y) ? { x: p.start.x + (p.end.x - p.start.x) / 2, y: p.start.y } : { x: p.start.x, y: p.start.y + (p.end.y - p.start.y) / 2 }) : pts[1];
      return <ConnectorShape key={s.id} s={s} d={d} start={p.start} end={p.end} startFrom={startFrom} endFrom={endFrom} label={midpoint(pts)} editing={editing === s.id} bare={bare} />;
    }
    if (s.type === 'draw') return <DrawShape key={s.id} s={s} />;
    return <BoxShape key={s.id} s={s} editing={editing === s.id} zoom={s.type === 'frame' ? cam.z : 1} bare={bare} />;
  };

  const handles: ReactNode[] = [];
  const movingNow = dragRef.current?.kind === 'move' && dragRef.current.moved;
  // While a group moves it shows one box with its handles (FigJam, Excalidraw); one shape moving shows none.
  if (!readOnly && selection.length && !editing && dragRef.current?.kind !== 'rotate' && !(movingNow && selection.length === 1)) {
    if (sel1 && sel1.type === 'connector') {
      const p = connectorPath(sel1, look);
      for (const [end, pt] of [['from', p.start], ['to', p.end]] as const) {
        const sp = toScreen(pt);
        handles.push(<circle key={end} data-handle={`end:${end}`} className="strata-canvas__endpoint" cx={sp.x} cy={sp.y} r={6} />);
      }
    } else if (sel1 && sel1.locked) {
      // Locked: an outline and a lock, no handles to pull.
      const b = shapeBounds(sel1, look);
      const a = toScreen({ x: b.x, y: b.y });
      handles.push(
        <g key="box">
          <rect className="strata-canvas__selbox" data-locked="" x={a.x} y={a.y} width={b.w * cam.z} height={b.h * cam.z} />
          <g className="strata-canvas__lockmark" transform={`translate(${a.x + b.w * cam.z - 10} ${a.y - 10})`}><circle r={9} /><g transform="translate(-6 -6) scale(.75)">{ICONS.lock}</g></g>
        </g>,
      );
    } else if (sel1 && sel1.type !== 'draw') {
      const c = toScreen({ x: sel1.x + sel1.w / 2, y: sel1.y + sel1.h / 2 });
      const w = sel1.w * cam.z; const h = sel1.h * cam.z;
      const deg = (sel1.rot * 180) / Math.PI;
      const hs = HANDLE_PX;
      const pos: [string, number, number][] = [['nw', -w / 2, -h / 2], ['n', 0, -h / 2], ['ne', w / 2, -h / 2], ['e', w / 2, 0], ['se', w / 2, h / 2], ['s', 0, h / 2], ['sw', -w / 2, h / 2], ['w', -w / 2, 0]];
      handles.push(
        <g key="box" transform={`translate(${c.x} ${c.y}) rotate(${deg})`}>
          <rect className="strata-canvas__selbox" x={-w / 2} y={-h / 2} width={w} height={h} />
          {/* Rotate from just outside a corner (tldraw, Figma): no knob to collide with the add handles. */}
          {sel1.type !== 'frame' ? ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sy]) => (
            <rect key={`r${sx}${sy}`} data-handle="rotate" className="strata-canvas__rotate-zone" x={sx * w / 2 + (sx < 0 ? -ROTATE_ZONE : 0) + sx * 2} y={sy * h / 2 + (sy < 0 ? -ROTATE_ZONE : 0) + sy * 2} width={ROTATE_ZONE} height={ROTATE_ZONE} />
          )) : null}
          {pos.filter(([k]) => (w > 40 && h > 40) || k.length === 2).map(([k, x, y]) => (
            <rect key={k} data-handle={k} data-dir={k} className="strata-canvas__handle" x={x - hs / 2} y={y - hs / 2} width={hs} height={hs} rx={2} />
          ))}
          {(sel1.type === 'geo' || sel1.type === 'sticky') ? ([['top', 0, -h / 2 - 28], ['right', w / 2 + 28, 0], ['bottom', 0, h / 2 + 28], ['left', -w / 2 - 28, 0]] as const).map(([side, x, y]) => (
            <g key={side} data-handle={`add:${side}`} className="strata-canvas__add" transform={`translate(${x} ${y}) rotate(${-deg})`}>
              <title>{sel1.type === 'geo' ? 'Add a connected shape (drag to connect)' : 'Add a sticky note'}</title>
              <circle r={10} />
              <path d="M-4 0h8M0 -4v8" />
            </g>
          )) : null}
        </g>,
      );
    } else if (selectionBox) {
      const a = toScreen({ x: selectionBox.x, y: selectionBox.y });
      const w = selectionBox.w * cam.z; const h = selectionBox.h * cam.z;
      handles.push(<rect key="box" className="strata-canvas__selbox" x={a.x} y={a.y} width={w} height={h} />);
      for (const [k, x, y] of [['nw', 0, 0], ['ne', w, 0], ['se', w, h], ['sw', 0, h]] as const) {
        handles.push(<rect key={k} data-handle={k} data-dir={k} className="strata-canvas__handle" x={a.x + x - HANDLE_PX / 2} y={a.y + y - HANDLE_PX / 2} width={HANDLE_PX} height={HANDLE_PX} rx={2} />);
      }
    }
  }

  const empty = shapes.length === 0;
  const selbarRef = useRef<HTMLDivElement>(null);
  const selectionBar = !readOnly && selection.length > 0 && !editing && selectionBox && !dragRef.current ? (() => {
    const types = new Set(selection.map((id) => byId.get(id)?.type));
    const items = selection.map((id) => byId.get(id)).filter((x): x is Shape => !!x);
    const allLocked = items.every((x) => x.locked);
    const movable = items.filter((x) => x.type !== 'connector' && !x.locked);
    const units = new Set(movable.filter((x) => !(x.parent && selection.includes(x.parent))).map((x) => (x.group ? `g:${x.group}` : x.id)));
    const grouped = items.some((x) => x.group);
    // A connector's bar clears the shapes it joins too, so it never sits on top of them; with no room above the
    // selection the bar goes below it (FigJam), and "room" starts under the host's header island, never behind it.
    const ends = selection.flatMap((id) => {
      const c = byId.get(id);
      if (c?.type !== 'connector') return [];
      return [c.from, c.to].flatMap((t) => (isBound(t) && byId.get(t.shape) ? [shapeBounds(byId.get(t.shape)!, look)] : []));
    });
    const clear = unionBoxes([selectionBox, ...ends]) ?? selectionBox;
    const a = toScreen({ x: selectionBox.x + selectionBox.w / 2, y: clear.y });
    const roof = size.inset + 8;
    const BAR_H = 40;
    // The add handles stand 28 px out from a single shape and the rotate zones 18 px, so the bar clears both.
    const out = sel1 && (sel1.type === 'geo' || sel1.type === 'sticky') ? 44 : sel1?.type === 'frame' ? 40 : 14;
    const above = a.y - out - BAR_H;
    const below = toScreen({ x: 0, y: clear.y + clear.h }).y + out;
    const top = above >= roof ? above : below + BAR_H <= size.h - 72 ? below : Math.max(roof, Math.min(above, size.h - 72 - BAR_H));
    const palette: readonly ColorName[] = types.size === 1 && types.has('sticky') ? STICKY_COLORS : COLORS.filter((c) => c !== 'white' || !types.has('connector'));
    const first = byId.get(selection[0]);
    const setAll = (patch: Partial<Shape>) => scene.updateMany(Object.fromEntries(selection.filter((id) => !byId.get(id)?.locked).map((id) => [id, patch])));
    // Locked, the bar is one plain "Unlock" with its padlock: the one thing you can do, said in words.
    const lockBtn = allLocked ? (
      <button type="button" className="strata-canvas__chip strata-canvas__chip--text" title={`Unlock (${mac ? '⌘⇧' : 'Ctrl+Shift+'}L)`} onClick={toggleLock}>
        <Icon name="lock" /><span>Unlock</span>
      </button>
    ) : (
      <button type="button" className="strata-canvas__chip" title={`Lock (${mac ? '⌘⇧' : 'Ctrl+Shift+'}L)`} onClick={toggleLock}>
        <Icon name="unlock" /><span className="strata-canvas__sr">Lock</span>
      </button>
    );
    return (
      <div ref={selbarRef} className="strata-canvas__selbar" data-canvas-chrome="" role="toolbar" aria-label="Selection" data-cx={a.x} style={{ left: Math.min(Math.max(8, a.x), size.w - 8), top }}>
        {allLocked ? lockBtn : (
          <>
            <div className="strata-canvas__swatches" role="radiogroup" aria-label="Colour">
              {palette.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={first?.color === c} aria-label={c} title={c} className="strata-canvas__swatch" data-color={c} onClick={() => setAll({ color: c })} />
              ))}
            </div>
            {types.size === 1 && types.has('geo') ? (
              <>
                <span className="strata-canvas__sep" />
                {(['rect', 'ellipse', 'diamond', 'hexagon', 'cylinder'] as const).map((k) => (
                  <button key={k} type="button" className="strata-canvas__chip" aria-pressed={first?.kind === k} title={k} onClick={() => setAll({ kind: k })}>
                    <svg viewBox="0 0 20 14" aria-hidden="true"><path d={geoPath(k, 18, 12)} transform="translate(1 1)" /></svg>
                    <span className="strata-canvas__sr">{k}</span>
                  </button>
                ))}
              </>
            ) : null}
            {types.size === 1 && types.has('connector') ? (
              <>
                <span className="strata-canvas__sep" />
                {(['straight', 'elbow', 'curve'] as const).map((r) => (
                  <button key={r} type="button" className="strata-canvas__chip strata-canvas__chip--text" aria-pressed={first?.route === r} onClick={() => setAll({ route: r })}>{r === 'straight' ? 'Straight' : r === 'elbow' ? 'Elbow' : 'Curve'}</button>
                ))}
                <button type="button" className="strata-canvas__chip strata-canvas__chip--text" aria-pressed={first?.dash === 'dashed'} onClick={() => setAll({ dash: first?.dash === 'dashed' ? 'solid' : 'dashed' })}>Dashed</button>
              </>
            ) : null}
            <span className="strata-canvas__sep" />
            {units.size >= 2 ? (
              <span className="strata-canvas__popwrap">
                <button type="button" className="strata-canvas__chip" aria-haspopup="menu" aria-expanded={arrangeOpen} title="Align and arrange" onClick={() => setArrangeOpen((o) => !o)}>
                  <Icon name="alignLeft" /><span className="strata-canvas__sr">Align and arrange</span>
                </button>
                {arrangeOpen ? <ArrangeMenu mac={mac} count={units.size} onPick={(f) => { setArrangeOpen(false); f(); rootRef.current?.focus({ preventScroll: true }); }} align={align} distribute={distribute} tidy={tidy} /> : null}
              </span>
            ) : null}
            {movable.length >= 2 && !(grouped && units.size === 1) ? (
              <button type="button" className="strata-canvas__chip" title={`Group (${mac ? '⌘' : 'Ctrl+'}G)`} onClick={group}><Icon name="group" /><span className="strata-canvas__sr">Group</span></button>
            ) : null}
            {grouped ? (
              <button type="button" className="strata-canvas__chip" title={`Ungroup (${mac ? '⌘⇧' : 'Ctrl+Shift+'}G)`} onClick={ungroup}><Icon name="ungroup" /><span className="strata-canvas__sr">Ungroup</span></button>
            ) : null}
            <button type="button" className="strata-canvas__chip" title="Bring to front (])" onClick={() => scene.reorder(selection, 'front')}><Icon name="front" /><span className="strata-canvas__sr">Bring to front</span></button>
            <button type="button" className="strata-canvas__chip" title="Send to back ([)" onClick={() => scene.reorder(selection, 'back')}><Icon name="back" /><span className="strata-canvas__sr">Send to back</span></button>
            {lockBtn}
            <button type="button" className="strata-canvas__chip" title="Delete" onClick={removeSelection}><Icon name="trash" /><span className="strata-canvas__sr">Delete</span></button>
          </>
        )}
      </div>
    );
  })() : null;

  // The bar is centred over the selection but kept whole inside the board on both sides.
  useLayoutEffect(() => {
    const el = selbarRef.current;
    if (!el) return;
    const half = el.offsetWidth / 2;
    const cx = Number(el.dataset.cx);
    if (!half || !Number.isFinite(cx)) return;
    el.style.left = `${Math.min(Math.max(8 + half, cx), Math.max(8 + half, size.w - 8 - half))}px`;
  });

  const editor = editShape ? (() => {
    const s = editShape;
    const isConn = s.type === 'connector';
    const fs = (isConn ? 14 : textFont(s)) * cam.z;
    let box: Box;
    if (isConn) {
      const m = midpoint(connectorPath(s, look).points);
      const sp = toScreen(m);
      box = { x: sp.x - 100 * cam.z, y: sp.y - 14 * cam.z, w: 200 * cam.z, h: 28 * cam.z };
    } else {
      const sp = toScreen({ x: s.x, y: s.y });
      box = s.type === 'frame' ? { x: sp.x + 8, y: sp.y + 8, w: Math.max(160, s.w * cam.z - 16), h: 24 } : { x: sp.x, y: sp.y, w: s.w * cam.z, h: s.h * cam.z };
    }
    const pad = s.type === 'frame' ? 8 : (s.type === 'sticky' ? 16 : s.type === 'geo' ? 10 : 0) * cam.z;
    return (
      <TextEditor
        key={s.id}
        shape={s}
        style={{
          left: box.x, top: box.y, width: box.w, height: box.h, fontSize: s.type === 'frame' ? 13 : fs, padding: pad,
          transform: s.rot && !isConn ? `rotate(${(s.rot * 180) / Math.PI}deg)` : undefined,
          textAlign: s.type === 'geo' || isConn || s.align === 'middle' ? 'center' : s.align === 'end' ? 'right' : 'left',
        }}
        onChange={(t) => scene.setText(s.id, t)}
        onDone={(t) => {
          setEditing(null);
          rootRef.current?.focus({ preventScroll: true });
          const wasFresh = fresh.current.delete(s.id);
          // An empty text, or a note just made and left empty, is not kept (FigJam drops an abandoned sticky).
          if ((s.type === 'text' || (s.type === 'sticky' && wasFresh)) && !t.trim()) { scene.remove([s.id]); setSelection([]); return; }
          scene.stopCapturing();
        }}
        onNext={s.type === 'sticky' || s.type === 'geo' ? () => {
          fresh.current.delete(s.id);
          setEditing(null);
          scene.stopCapturing();
          addBeside(s.id, 'right');
        } : undefined}
        onGrow={(hpx) => { if (s.type === 'text') { const h = Math.max(32, Math.round(hpx / cam.z)); if (Math.abs(h - s.h) > 2) scene.update(s.id, { h }); } }}
      />
    );
  })() : null;

  const cursorClass = dragRef.current?.kind === 'pan' ? 'grabbing' : spaceDown || tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : tool === 'text' ? 'text' : 'crosshair';
  // Zoomed far out the dots would crowd into a texture: every fourth one is kept until they are 12 px apart.
  let gridSize = 24 * cam.z;
  while (gridSize < 12) gridSize *= 4;

  return (
    <div
      ref={rootRef}
      className={`strata-canvas${className ? ` ${className}` : ''}`}
      role="application"
      aria-roledescription="whiteboard"
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onCopy={onCopy}
      onCut={onCut}
      onPaste={onPaste}
      onDragOver={onDragOver}
      onDrop={onDrop}
      data-tool={tool}
      data-readonly={readOnly ? '' : undefined}
      style={{ '--strata-canvas-grid': `${gridSize}px`, '--strata-canvas-gx': `${-cam.x * cam.z}px`, '--strata-canvas-gy': `${-cam.y * cam.z}px` } as CSSProperties}
    >
      <svg
        ref={svgRef}
        className="strata-canvas__surface"
        data-cursor={cursorClass}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => sendPresence(null, true)}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
      >
        <g transform={`scale(${cam.z}) translate(${-cam.x} ${-cam.y})`}>
          {(() => {
            // While a move is under way the moving shapes (and a moved section's contents) draw above every
            // other shape, as FigJam raises them; the stored order is untouched and returns on drop.
            if (!movingNow) return visible.map(renderShape);
            const raised = new Set(selection.flatMap((id) => (byId.get(id)?.type === 'frame' ? [id, ...scene.descendants(id)] : [id])));
            return [...visible.filter((v) => !raised.has(v.id)), ...visible.filter((v) => raised.has(v.id))].map(renderShape);
          })()}
          {preview?.kind === 'box' ? (
            preview.tool === 'frame' || preview.tool === 'sticky' || preview.tool === 'text'
              ? <rect className="strata-canvas__preview" x={preview.box.x} y={preview.box.y} width={preview.box.w} height={preview.box.h} rx={4} />
              : <path className="strata-canvas__preview" transform={`translate(${preview.box.x} ${preview.box.y})`} d={geoPath(preview.tool === 'rect' ? 'rect' : preview.tool, preview.box.w, preview.box.h)} />
          ) : null}
          {preview?.kind === 'line' && preview.a !== preview.b ? <path className="strata-canvas__preview-line" d={`M ${preview.a.x} ${preview.a.y} L ${preview.b.x} ${preview.b.y}`} /> : null}
          {preview?.kind === 'draw' ? <path className="strata-canvas__draw" data-color="ink" d={strokePath(preview.pts.map((q) => [q.x, q.y]))} strokeWidth={3} /> : null}
        </g>
        {/* screen-space overlays: peers, target, guides, selection */}
        {peerSelections.map(({ id, color }) => {
          const s = byId.get(id);
          if (!s) return null;
          const b = shapeBounds(s, look);
          const a = toScreen({ x: b.x, y: b.y });
          return <rect key={`ps-${id}-${color}`} className="strata-canvas__peer-sel" x={a.x - 3} y={a.y - 3} width={b.w * cam.z + 6} height={b.h * cam.z + 6} rx={4} style={{ stroke: color }} />;
        })}
        {preview?.kind === 'line' && preview.target ? (() => {
          const s = byId.get(preview.target);
          if (!s) return null;
          const b = shapeBounds(s);
          const a = toScreen({ x: b.x, y: b.y });
          return <rect className="strata-canvas__target" x={a.x - 4} y={a.y - 4} width={b.w * cam.z + 8} height={b.h * cam.z + 8} rx={6} />;
        })() : null}
        {guides.map((g, i) => {
          const a = g.axis === 'x' ? toScreen({ x: g.at, y: g.from }) : toScreen({ x: g.from, y: g.at });
          const b = g.axis === 'x' ? toScreen({ x: g.at, y: g.to }) : toScreen({ x: g.to, y: g.at });
          return <line key={i} className="strata-canvas__guide" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
        })}
        {dropFrame ? (() => {
          const s = byId.get(dropFrame);
          if (!s) return null;
          const a = toScreen({ x: s.x, y: s.y });
          return <rect className="strata-canvas__drop" x={a.x - 4} y={a.y - 4} width={s.w * cam.z + 8} height={s.h * cam.z + 8} rx={8 * cam.z + 4} />;
        })() : null}
        {/* One box round a big selection, outlines only for a handful of shapes and never for connectors (FigJam). */}
        {movingNow || selection.length > ITEM_OUTLINES_MAX ? null : selection.filter((id) => id !== sel1?.id).map((id) => {
          const s = byId.get(id);
          if (!s || selection.length < 2 || s.type === 'connector') return null;
          const b = shapeBounds(s, look);
          const a = toScreen({ x: b.x, y: b.y });
          return <rect key={`s-${id}`} className="strata-canvas__selitem" x={a.x} y={a.y} width={b.w * cam.z} height={b.h * cam.z} />;
        })}
        {handles}
        {marquee ? (() => { const a = toScreen(marquee); return <rect className="strata-canvas__marquee" x={a.x} y={a.y} width={marquee.w * cam.z} height={marquee.h * cam.z} />; })() : null}
        {peers.map((pr) => {
          if (!pr.cursor) return null;
          const sp = toScreen(pr.cursor);
          if (sp.x < -20 || sp.y < -20 || sp.x > size.w + 20 || sp.y > size.h + 20) return null;
          const color = pr.color ?? peerColor(pr.id);
          const tagY = peerTagY(sp, pr.name, (pr.selection ?? []).flatMap((id) => {
            const sh = byId.get(id);
            if (!sh) return [];
            const bb = shapeBounds(sh, look);
            const a = toScreen({ x: bb.x, y: bb.y });
            return [{ x: a.x - 3, y: a.y - 3, w: bb.w * cam.z + 6, h: bb.h * cam.z + 6 }];
          }));
          return (
            <g key={pr.id} className="strata-canvas__peer" transform={`translate(${sp.x} ${sp.y})`} style={{ color }}>
              <path d="M0 0 L0 15 L4.2 11.2 L7 17.5 L9.6 16.4 L6.9 10.3 L12 10.3 Z" transform="scale(1.3)" />
              <foreignObject x={16} y={tagY} width={200} height={26} className="strata-canvas__fo">
                <div className="strata-canvas__peer-name"><span style={{ backgroundColor: color }}>{pr.name}</span></div>
              </foreignObject>
            </g>
          );
        })}
      </svg>

      {editor}
      {selectionBar}

      {menu ? (() => {
        const at = pointerWorld.current ?? viewCentre();
        const items = selection.map((id) => byId.get(id)).filter((x): x is Shape => !!x);
        const allLocked = items.length > 0 && items.every((x) => x.locked);
        const k = (m: string) => m.replace(/Mod\+/g, mac ? '⌘' : 'Ctrl+').replace(/Shift\+/g, mac ? '⇧' : 'Shift+');
        const rows: (MenuRow | 'sep')[] = menu.onShape && !readOnly ? [
          { label: 'Cut', keys: k('Mod+X'), run: () => copySelection(true), disabled: allLocked },
          { label: 'Copy', keys: k('Mod+C'), run: () => copySelection(false) },
          { label: 'Paste', keys: k('Mod+V'), run: () => void pasteFromMenu(at) },
          { label: 'Duplicate', keys: k('Mod+D'), run: duplicate },
          'sep',
          { label: 'Bring to front', keys: ']', run: () => scene.reorder(selRef.current, 'front') },
          { label: 'Send to back', keys: '[', run: () => scene.reorder(selRef.current, 'back') },
          'sep',
          ...(items.filter((x) => x.type !== 'connector').length >= 2 ? [{ label: 'Group', keys: k('Mod+G'), run: group }] : []),
          ...(items.some((x) => x.group) ? [{ label: 'Ungroup', keys: k('Mod+Shift+G'), run: ungroup }] : []),
          ...(items.length >= 2 ? [{ label: 'Tidy up', keys: mac ? '⌥⇧T' : 'Alt+Shift+T', run: tidy }, { label: 'Frame selection', keys: k(mac ? 'Mod+⌥G' : 'Mod+Alt+G'), run: frameSelection }] : []),
          { label: allLocked ? 'Unlock' : 'Lock', keys: k('Mod+Shift+L'), run: toggleLock },
          'sep',
          { label: 'Zoom to selection', keys: k('Shift+2'), run: zoomSelection },
          { label: 'Delete', keys: '⌫', run: removeSelection, disabled: allLocked, danger: true },
        ] : [
          ...(readOnly ? [] : [{ label: 'Paste', keys: k('Mod+V'), run: () => void pasteFromMenu(at) }]),
          { label: 'Select all', keys: k('Mod+A'), run: () => setSelection(scene.all().map((x) => x.id)) },
          'sep' as const,
          { label: 'Find on the board', keys: k('Mod+F'), run: () => { setFind({ q: '', i: 0 }); requestAnimationFrame?.(() => findInputRef.current?.focus()); } },
          { label: 'Zoom to fit', keys: k('Shift+1'), run: () => fitTo(contentBox()) },
          { label: minimap ? 'Hide minimap' : 'Show minimap', keys: k('Shift+M'), run: () => setMinimap(!minimap) },
        ];
        return (
          <div ref={menuRef} className="strata-canvas__menu" data-canvas-chrome="" role="menu" aria-label={menu.onShape ? 'Shape actions' : 'Board actions'} style={{ left: menu.x, top: menu.y }} onKeyDown={menuKeys}>
            {rows.map((r, i) => (r === 'sep'
              ? <div key={`s${i}`} className="strata-canvas__menusep" role="separator" />
              : (
                <button key={r.label} type="button" role="menuitem" className="strata-canvas__menuitem" data-danger={r.danger ? '' : undefined} disabled={r.disabled}
                  onClick={() => { setMenu(null); r.run(); if (document.activeElement === document.body || menuRef.current?.contains(document.activeElement)) rootRef.current?.focus({ preventScroll: true }); }}>
                  <span>{r.label}</span>{r.keys ? <kbd>{r.keys}</kbd> : null}
                </button>
              )))}
          </div>
        );
      })() : null}

      {find ? (
        <div className="strata-canvas__find" data-canvas-chrome="" role="search" aria-label="Find on the board">
          <Icon name="search" />
          <input
            ref={findInputRef}
            className="strata-canvas__find-input"
            aria-label="Find on the board"
            placeholder="Find on the board"
            value={find.q}
            autoFocus
            onChange={(e) => setFind({ q: e.target.value, i: 0 })}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') { e.preventDefault(); stepFind(e.shiftKey ? -1 : 1); }
              else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind(); }
              else if (e.key.toLowerCase() === 'f' && (mac ? e.metaKey : e.ctrlKey)) { e.preventDefault(); e.currentTarget.select(); }
            }}
          />
          <span className="strata-canvas__find-count" aria-live="polite">{find.q.trim() ? (matches.length ? `${Math.min(find.i, matches.length - 1) + 1} of ${matches.length}` : 'No matches') : ''}</span>
          <button type="button" className="strata-canvas__chip" title="Previous match (Shift+Enter)" disabled={matches.length < 2} onClick={() => stepFind(-1)}><Icon name="up" /><span className="strata-canvas__sr">Previous match</span></button>
          <button type="button" className="strata-canvas__chip" title="Next match (Enter)" disabled={matches.length < 2} onClick={() => stepFind(1)}><Icon name="down" /><span className="strata-canvas__sr">Next match</span></button>
          <button type="button" className="strata-canvas__chip" title="Close (Esc)" onClick={closeFind}><Icon name="close" /><span className="strata-canvas__sr">Close find</span></button>
        </div>
      ) : null}

      {minimap ? <Minimap shapes={base} cam={cam} size={size} onJump={(p) => setCam((c) => ({ ...c, x: p.x - size.w / 2 / c.z, y: p.y - size.h / 2 / c.z }))} /> : null}

      {flash ? <div className="strata-canvas__flash" role="status">{flash}</div> : null}

      {empty && templates && !readOnly && !blank ? (
        <div className="strata-canvas__empty" data-canvas-chrome="">
          <p className="strata-canvas__empty-title">Start with a template</p>
          <div className="strata-canvas__templates">
            <button type="button" className="strata-canvas__template" onClick={() => { setBlank(true); rootRef.current?.focus({ preventScroll: true }); }}>
              <TemplateThumb id="blank" />
              <span>Blank</span>
            </button>
            {TEMPLATES.map((t) => (
              <button key={t.id} type="button" className="strata-canvas__template" onClick={() => doTemplate(t.id)}>
                <TemplateThumb id={t.id} />
                <span>{t.name}</span>
              </button>
            ))}
          </div>
          <p className="strata-canvas__empty-hint">or press <kbd>S</kbd> for a sticky note, <kbd>R</kbd> for a shape</p>
        </div>
      ) : null}

      {!readOnly ? (
        <div className="strata-canvas__toolbar" data-canvas-chrome="" role="toolbar" aria-label="Tools">
          <button type="button" className="strata-canvas__tool" data-tip={`Undo · ${mac ? '⌘' : 'Ctrl+'}Z`} aria-keyshortcuts="Control+Z Meta+Z" disabled={!scene.canUndo()} onClick={() => scene.undo()}><Icon name="undo" /><span className="strata-canvas__sr">Undo</span></button>
          <button type="button" className="strata-canvas__tool" data-tip={`Redo · ${mac ? '⌘⇧' : 'Ctrl+Shift+'}Z`} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z" disabled={!scene.canRedo()} onClick={() => scene.redo()}><Icon name="redo" /><span className="strata-canvas__sr">Redo</span></button>
          <span className="strata-canvas__sep" />
          {TOOLBAR.map((t, i) => (
            <span key={t} className="strata-canvas__toolslot">
              {i === 2 || i === 7 || i === 9 ? <span className="strata-canvas__sep" /> : null}
              <button
                type="button"
                className="strata-canvas__tool"
                aria-pressed={tool === t}
                aria-keyshortcuts={TOOL_LABELS[t].key}
                data-tip={`${TOOL_LABELS[t].label} · ${TOOL_LABELS[t].key}`}
                onClick={() => { setTool(t); rootRef.current?.focus({ preventScroll: true }); }}
              >
                <Icon name={t} />
                <span className="strata-canvas__key" aria-hidden="true">{TOOL_LABELS[t].key}</span>
                <span className="strata-canvas__sr">{TOOL_LABELS[t].label}</span>
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="strata-canvas__corner strata-canvas__corner--right" data-canvas-chrome="">
        <button type="button" className="strata-canvas__tool" title="Zoom out" onClick={() => zoomAt(0.8, undefined, true)}><Icon name="minus" /><span className="strata-canvas__sr">Zoom out</span></button>
        <button type="button" className="strata-canvas__zoom" title="Zoom to 100%" onClick={() => zoomAt(1 / cam.z, undefined, true)}>{Math.round(cam.z * 100)}%</button>
        <button type="button" className="strata-canvas__tool" title="Zoom in" onClick={() => zoomAt(1.25, undefined, true)}><Icon name="plus" /><span className="strata-canvas__sr">Zoom in</span></button>
        <button type="button" className="strata-canvas__tool" title="Zoom to fit (Shift+1)" onClick={() => fitTo(contentBox())}><Icon name="fit" /><span className="strata-canvas__sr">Zoom to fit</span></button>
        <button type="button" className="strata-canvas__tool" title="Minimap (Shift+M)" aria-pressed={minimap} onClick={() => setMinimap(!minimap)}><Icon name="map" /><span className="strata-canvas__sr">Minimap</span></button>
        <button type="button" className="strata-canvas__tool" title="Keyboard shortcuts (?)" aria-expanded={help} onClick={() => setHelp((h) => !h)}><Icon name="help" /><span className="strata-canvas__sr">Keyboard shortcuts</span></button>
      </div>

      {help ? (
        <div className="strata-canvas__help" data-canvas-chrome="" role="dialog" aria-label="Keyboard shortcuts">
          <table>
            <tbody>
              {SHORTCUT_ROWS.map(([what, keys]) => (
                <tr key={what}><th scope="row">{what}</th><td>{keys.replace(/Mod/g, mac ? '⌘' : 'Ctrl')}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="strata-canvas__sr" aria-live="polite">{announce}</div>
    </div>
  );
}

function TextEditor({ shape, style, onChange, onDone, onGrow, onNext }: {
  shape: Shape; style: CSSProperties; onChange: (t: string) => void; onDone: (t: string) => void; onGrow: (h: number) => void;
  /** Mod+Enter while typing: commit and go straight on to the next note (FigJam), one press, still typing. */
  onNext?: (t: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState(shape.text);
  const done = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  const finish = () => { if (done.current) return; done.current = true; onDone(ref.current?.value ?? value); };
  return (
    <textarea
      ref={ref}
      className="strata-canvas__editor"
      data-type={shape.type}
      data-color={shape.color}
      aria-label={shape.type === 'connector' ? 'Connector label' : shape.type === 'frame' ? 'Section name' : 'Text'}
      value={value}
      style={style}
      maxLength={10000}
      onChange={(e) => { setValue(e.target.value); onChange(e.target.value); if (ref.current) onGrow(ref.current.scrollHeight); }}
      onBlur={finish}
      onKeyDown={(e) => {
        // Typing is typing: no key in the editor reaches the board's tools or a page-wide shortcut (the feedback C).
        e.stopPropagation();
        if (onNext && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          if (done.current) return;
          done.current = true;
          onNext(ref.current?.value ?? value);
          return;
        }
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) || (e.key === 'Enter' && !e.shiftKey && (shape.type === 'frame' || shape.type === 'connector'))) {
          e.preventDefault();
          e.stopPropagation();
          finish();
        }
      }}
    />
  );
}

type MenuRow = { label: string; keys?: string; run: () => void; disabled?: boolean; danger?: boolean };

/** Arrow keys walk a menu's items (wrapping), Home and End jump; Esc reaches the board's handler, which closes it. */
function menuKeys(e: ReactKeyboardEvent<HTMLDivElement>) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'));
  if (!items.length) return;
  const i = items.indexOf(document.activeElement as HTMLButtonElement);
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
  items[next].focus();
}

/** The selection bar's align and arrange menu (Figma's keys alongside). */
function ArrangeMenu({ mac, count, onPick, align, distribute, tidy }: {
  mac: boolean; count: number; onPick: (f: () => void) => void; align: (h: AlignHow) => void; distribute: (a: 'x' | 'y') => void; tidy: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { (ref.current?.querySelector('[role="menuitem"]') as HTMLElement | null)?.focus({ preventScroll: true }); }, []);
  const alt = mac ? '⌥' : 'Alt+';
  const rows: ([string, string, string, () => void, boolean?] | 'sep')[] = [
    ['alignLeft', 'Align left', `${alt}A`, () => align('left')],
    ['alignHCenter', 'Align centres', `${alt}H`, () => align('hcenter')],
    ['alignRight', 'Align right', `${alt}D`, () => align('right')],
    ['alignTop', 'Align tops', `${alt}W`, () => align('top')],
    ['alignVCenter', 'Align middles', `${alt}V`, () => align('vcenter')],
    ['alignBottom', 'Align bottoms', `${alt}S`, () => align('bottom')],
    'sep',
    ['distH', 'Distribute across', `${alt}⇧H`, () => distribute('x'), count < 3],
    ['distV', 'Distribute down', `${alt}⇧V`, () => distribute('y'), count < 3],
    ['tidy', 'Tidy up', `${alt}⇧T`, tidy],
  ];
  return (
    <div ref={ref} className="strata-canvas__menu strata-canvas__menu--pop" role="menu" aria-label="Align and arrange" onKeyDown={menuKeys}>
      {rows.map((r, i) => (r === 'sep' ? <div key={`s${i}`} className="strata-canvas__menusep" role="separator" /> : (
        <button key={r[1]} type="button" role="menuitem" className="strata-canvas__menuitem" disabled={r[4]} title={r[4] ? 'Select three or more to distribute' : undefined} onClick={() => onPick(r[3])}>
          <Icon name={r[0]} /><span>{r[1]}</span><kbd>{r[2]}</kbd>
        </button>
      )))}
    </div>
  );
}

const MINI_W = 200;
const MINI_H = 136;
/**
 * The minimap (Miro): every shape as a block, the view as a frame; a click or drag moves the board there. Drawn from
 * the stored scene, not the drag overlay, so a move does not repaint it every frame.
 */
const Minimap = memo(function Minimap({ shapes, cam, size, onJump }: {
  shapes: readonly Shape[]; cam: Camera; size: { w: number; h: number }; onJump: (p: Vec) => void;
}) {
  const content = useMemo(() => unionBoxes(shapes.filter((s) => s.type !== 'connector').map((s) => shapeBounds(s))), [shapes]);
  const blocks = useMemo(() => shapes.filter((s) => s.type !== 'connector' && s.type !== 'draw').map((s) => ({ id: s.id, b: shapeBounds(s), frame: s.type === 'frame', color: s.color })), [shapes]);
  const view = { x: cam.x, y: cam.y, w: size.w / cam.z, h: size.h / cam.z };
  const world = unionBoxes([view, ...(content ? [content] : [])])!;
  const k = Math.min(MINI_W / world.w, MINI_H / world.h);
  const ox = (MINI_W - world.w * k) / 2 - world.x * k;
  const oy = (MINI_H - world.h * k) / 2 - world.y * k;
  const dragging = useRef(false);
  const jump = (e: ReactPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onJump({ x: (e.clientX - r.left - ox) / k, y: (e.clientY - r.top - oy) / k });
  };
  return (
    <div className="strata-canvas__minimap" data-canvas-chrome="">
      <svg
        width={MINI_W}
        height={MINI_H}
        role="img"
        aria-label="Minimap"
        onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); jump(e); }}
        onPointerMove={(e) => { if (dragging.current) jump(e); }}
        onPointerUp={(e) => { dragging.current = false; e.currentTarget.releasePointerCapture?.(e.pointerId); }}
      >
        {blocks.map(({ id, b, frame, color }) => (
          <rect key={id} className={frame ? 'strata-canvas__mini-frame' : 'strata-canvas__mini-shape'} data-color={frame ? undefined : color} x={ox + b.x * k} y={oy + b.y * k} width={Math.max(1, b.w * k)} height={Math.max(1, b.h * k)} />
        ))}
        <rect className="strata-canvas__mini-view" x={ox + view.x * k} y={oy + view.y * k} width={view.w * k} height={view.h * k} />
      </svg>
    </div>
  );
});

function TemplateThumb({ id }: { id: TemplateId | 'blank' }) {
  const art: Record<TemplateId | 'blank', ReactNode> = {
    blank: <rect x="6" y="6" width="56" height="40" rx="3" className="strata-canvas__thumb-blank" />,
    whiteboard: <><rect x="6" y="8" width="16" height="16" rx="1" data-color="yellow" /><rect x="26" y="8" width="16" height="16" rx="1" data-color="blue" /><rect x="46" y="8" width="16" height="16" rx="1" data-color="pink" /><rect x="16" y="28" width="16" height="16" rx="1" data-color="teal" /><rect x="36" y="28" width="16" height="16" rx="1" data-color="violet" /></>,
    flowchart: <><rect x="24" y="4" width="20" height="9" rx="4.5" /><path d="M34 13v5M34 32v5" /><path d="M34 18l9 7-9 7-9-7z" /><rect x="24" y="37" width="20" height="9" rx="2" /><path d="M43 25h10v12" /></>,
    architecture: <><rect x="4" y="4" width="60" height="44" rx="3" className="strata-canvas__thumb-frame" /><rect x="9" y="20" width="12" height="10" rx="2" /><rect x="28" y="12" width="12" height="10" rx="2" /><rect x="28" y="30" width="12" height="10" rx="2" /><path d="M21 25h7M40 17h8M40 35h8" /><ellipse cx="54" cy="17" rx="5" ry="5" /><ellipse cx="54" cy="35" rx="5" ry="5" /></>,
    retro: <><rect x="4" y="6" width="18" height="40" rx="2" className="strata-canvas__thumb-frame" /><rect x="25" y="6" width="18" height="40" rx="2" className="strata-canvas__thumb-frame" /><rect x="46" y="6" width="18" height="40" rx="2" className="strata-canvas__thumb-frame" /><rect x="7" y="10" width="12" height="10" data-color="teal" /><rect x="28" y="10" width="12" height="10" data-color="orange" /><rect x="49" y="10" width="12" height="10" data-color="violet" /></>,
  };
  // Every picture sits on the same paper, so the five read as one row.
  return <svg className="strata-canvas__thumb" viewBox="0 0 68 52" aria-hidden="true">{id === 'blank' ? null : <rect width="68" height="52" rx="4" className="strata-canvas__thumb-paper" />}{art[id]}</svg>;
}
