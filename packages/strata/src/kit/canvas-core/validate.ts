/**
 * `CanvasCore.validate`: what the docs-engine runs on every diagram update
 * before it is persisted, and what a snapshot must satisfy. A hostile client
 * must not grow side maps, plant script links, smuggle hex colours or nested
 * types, or push the document past its caps.
 */
import * as Y from 'yjs';
import { isOrderKey } from './fractional';
import {
  ALIGNS, ARROWS, COLORS, DASHES, GEO_KINDS, LIMITS, META_KEYS, PAGE_KEYS, POINTS_PATTERN, REQUIRED_KEYS, ROOTS, ROUTES, SHAPE_KEYS,
  SHAPE_TYPES, SIZES, isAllowedRef, type ShapeType,
} from './schema';

export type DiagramValidation = { ok: true } | { ok: false; reason: DiagramInvalidReason; message: string };
export type DiagramInvalidReason =
  | 'root_not_allowed' | 'undecodable' | 'invalid_update' | 'invalid_shape' | 'invalid_meta' | 'invalid_page' | 'doc_too_large';

const OK: DiagramValidation = { ok: true };
const bad = (reason: DiagramInvalidReason, message: string): DiagramValidation => ({ ok: false, reason, message });

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);
const finite = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;
const oneOf = (v: unknown, list: readonly string[]) => typeof v === 'string' && list.includes(v);

function validEndpoint(e: unknown): boolean {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return false;
  const o = e as Record<string, unknown>;
  const keys = Object.keys(o);
  if ('shape' in o) {
    if (!keys.every((k) => k === 'shape' || k === 'anchor')) return false;
    if (!isId(o.shape)) return false;
    if (o.anchor === undefined || o.anchor === 'auto') return true;
    return Array.isArray(o.anchor) && o.anchor.length === 2 && o.anchor.every((n) => typeof n === 'number' && n >= 0 && n <= 1);
  }
  return keys.length === 2 && finite(o.x, LIMITS.coord) && finite(o.y, LIMITS.coord);
}

/** One shape map, whole. */
export function validateShape(key: string, m: unknown): DiagramValidation {
  if (!(m instanceof Y.Map)) return bad('invalid_shape', `shape ${key} is not a map`);
  const type = m.get('type');
  if (!oneOf(type, SHAPE_TYPES)) return bad('invalid_shape', `shape ${key} has unknown type ${String(type)}`);
  const allowed = SHAPE_KEYS[type as ShapeType];
  for (const k of REQUIRED_KEYS) if (m.get(k) === undefined) return bad('invalid_shape', `shape ${key} is missing ${k}`);
  if (m.get('id') !== key || !isId(key)) return bad('invalid_shape', `shape id ${String(m.get('id'))} does not match its key`);
  for (const [k, v] of m.entries()) {
    if (!allowed.has(k)) return bad('invalid_shape', `shape ${key}: key ${k} is not allowed on a ${String(type)}`);
    const why = checkField(k, v);
    if (why) return bad('invalid_shape', `shape ${key}: ${why}`);
  }
  return OK;
}

function checkField(k: string, v: unknown): string | null {
  switch (k) {
    case 'id': case 'type': return null;
    case 'page': return isId(v) ? null : 'page must be an id';
    case 'parent': return v === null || isId(v) ? null : 'parent must be an id or null';
    case 'group': return isId(v) ? null : 'group must be an id';
    case 'index': return isOrderKey(v) ? null : 'index must be an order key';
    case 'x': case 'y': return finite(v, LIMITS.coord) ? null : `${k} out of range`;
    case 'w': case 'h': return finite(v, LIMITS.size) && (v as number) >= 0 ? null : `${k} out of range`;
    case 'rot': return finite(v, 100) ? null : 'rot out of range';
    case 'locked': case 'clip': return typeof v === 'boolean' ? null : `${k} must be a boolean`;
    case 'text': {
      if (!(v instanceof Y.Text)) return 'text must be shared text';
      if (v.length > LIMITS.textLength) return 'text too long';
      for (const op of v.toDelta() as { insert?: unknown; attributes?: unknown }[]) {
        if (typeof op.insert !== 'string' || op.attributes) return 'text must be plain';
      }
      return null;
    }
    case 'ref': return typeof v === 'string' && isAllowedRef(v) ? null : 'ref must be an iluisa: or https: link';
    case 'color': return oneOf(v, COLORS) ? null : 'color must be a token name';
    case 'size': return oneOf(v, SIZES) ? null : 'size must be s, m, l or xl';
    case 'align': return oneOf(v, ALIGNS) ? null : 'align must be start, middle or end';
    case 'kind': return oneOf(v, GEO_KINDS) ? null : 'unknown geo kind';
    case 'route': return oneOf(v, ROUTES) ? null : 'unknown route';
    case 'arrowStart': case 'arrowEnd': return oneOf(v, ARROWS) ? null : 'unknown arrow head';
    case 'dash': return oneOf(v, DASHES) ? null : 'unknown dash';
    case 'strokeW': return finite(v, LIMITS.strokeW) && (v as number) >= 0 ? null : 'strokeW out of range';
    case 'from': case 'to': return validEndpoint(v) ? null : `${k} must be a shape binding or a point`;
    case 'fallback': return Array.isArray(v) && v.length === 4 && v.every((n) => finite(n, LIMITS.coord)) ? null : 'fallback must be four numbers';
    case 'pts': {
      if (typeof v !== 'string' || v.length > LIMITS.points * 2 * 9) return 'pts too long';
      if (v && !POINTS_PATTERN.test(v)) return 'pts malformed';
      return v.split(' ').length <= LIMITS.points * 2 ? null : 'too many points';
    }
    default: return `unknown key ${k}`;
  }
}

export function validateMeta(meta: Y.Map<unknown>): DiagramValidation {
  for (const [k, v] of meta.entries()) {
    if (!META_KEYS.has(k)) return bad('invalid_meta', `meta key ${k} is not allowed`);
    if (k === 'schema' && v !== 1) return bad('invalid_meta', 'unknown schema version');
    if (k === 'grid' && v !== 'dots' && v !== 'none') return bad('invalid_meta', 'grid must be dots or none');
    if (k === 'background' && !oneOf(v, COLORS)) return bad('invalid_meta', 'background must be a token name');
    if (k === 'defaultPage' && !isId(v)) return bad('invalid_meta', 'defaultPage must be an id');
    if (k === 'title' && (typeof v !== 'string' || v.length > 300)) return bad('invalid_meta', 'title must be a short string');
  }
  return OK;
}

export function validatePage(key: string, p: unknown): DiagramValidation {
  if (!(p instanceof Y.Map)) return bad('invalid_page', `page ${key} is not a map`);
  if (!isId(key) || p.get('id') !== key) return bad('invalid_page', `page id does not match its key`);
  for (const [k, v] of p.entries()) {
    if (!PAGE_KEYS.has(k)) return bad('invalid_page', `page key ${k} is not allowed`);
    if (k === 'name' && (typeof v !== 'string' || v.length > LIMITS.pageName)) return bad('invalid_page', 'page name too long');
    if (k === 'index' && !isOrderKey(v)) return bad('invalid_page', 'page index must be an order key');
  }
  return OK;
}

/** A whole document (a snapshot, a seeded template). */
export function validateDiagramDoc(doc: Y.Doc): DiagramValidation {
  for (const name of doc.share.keys()) if (!(ROOTS as readonly string[]).includes(name)) return bad('root_not_allowed', `root type "${name}" is not part of the diagram schema`);
  const shapes = doc.getMap('shapes');
  if (shapes.size > LIMITS.hardShapes) return bad('doc_too_large', `more than ${LIMITS.hardShapes} shapes`);
  const pages = doc.getMap('pages');
  if (pages.size > LIMITS.pagesMax) return bad('invalid_page', 'too many pages');
  const m = validateMeta(doc.getMap('meta'));
  if (!m.ok) return m;
  for (const [k, p] of pages.entries()) { const v = validatePage(k, p); if (!v.ok) return v; }
  for (const [k, s] of shapes.entries()) { const v = validateShape(k, s); if (!v.ok) return v; }
  return OK;
}

/** Root type names an update writes to. Throws on an undecodable update. */
export function rootsOfUpdate(update: Uint8Array): Set<string> {
  const roots = new Set<string>();
  for (const s of Y.decodeUpdate(update).structs) {
    const parent = (s as { parent?: unknown }).parent;
    if (typeof parent === 'string') roots.add(parent);
  }
  return roots;
}

type YStore = { pendingStructs: unknown; pendingDs: unknown };

function copyOf(committed: Y.Doc, pending: Uint8Array[]): Y.Doc {
  const d = new Y.Doc({ gc: true });
  Y.applyUpdate(d, Y.encodeStateAsUpdate(committed));
  for (const u of pending) Y.applyUpdate(d, u);
  return d;
}

/**
 * The engine's per-diagram judge: the committed document plus every admitted update, so an update that builds on
 * a pending one is judged against what it builds on. Only the shapes an update touched are re-checked, so the
 * cost is proportional to the update, not the board.
 */
export class DiagramCandidate {
  private doc: Y.Doc;

  constructor(committed: Y.Doc) {
    this.doc = copyOf(committed, []);
  }

  get shapeCount(): number { return this.doc.getMap('shapes').size; }

  admit(update: Uint8Array): DiagramValidation {
    try {
      for (const r of rootsOfUpdate(update)) {
        if (!(ROOTS as readonly string[]).includes(r)) return bad('root_not_allowed', `root type "${r}" is not part of the diagram schema`);
      }
    } catch (e) {
      return bad('undecodable', (e as Error).message);
    }
    const shapes = this.doc.getMap('shapes');
    const pages = this.doc.getMap('pages');
    const meta = this.doc.getMap('meta');
    const before = shapes.size;
    const touchedShapes = new Set<string>();
    const touchedPages = new Set<string>();
    let metaTouched = false;
    const origin = Symbol('admit');
    const onTx = (tr: Y.Transaction) => {
      if (tr.origin !== origin) return;
      for (const [t, keys] of tr.changed) {
        const tt = t as unknown;
        if (tt === shapes) { for (const k of keys) if (k) touchedShapes.add(k); continue; }
        if (tt === pages) { for (const k of keys) if (k) touchedPages.add(k); continue; }
        if (tt === meta) { metaTouched = true; continue; }
        let cur = t as Y.AbstractType<unknown>;
        while (cur._item && cur._item.parent !== shapes && cur._item.parent !== pages) cur = cur._item.parent as Y.AbstractType<unknown>;
        const item = cur._item;
        if (!item || item.deleted) continue;
        if (item.parent === shapes && item.parentSub) touchedShapes.add(item.parentSub);
        else if (item.parent === pages && item.parentSub) touchedPages.add(item.parentSub);
      }
    };
    this.doc.on('afterTransaction', onTx);
    try {
      Y.applyUpdate(this.doc, update, origin);
    } catch (e) {
      return bad('invalid_update', (e as Error).message);
    } finally {
      this.doc.off('afterTransaction', onTx);
    }
    const store = this.doc.store as unknown as YStore;
    if (store.pendingStructs || store.pendingDs) return bad('invalid_update', 'the update builds on changes the stored state does not have');
    if (shapes.size > LIMITS.hardShapes && shapes.size > before) return bad('doc_too_large', `more than ${LIMITS.hardShapes} shapes`);
    if (pages.size > LIMITS.pagesMax) return bad('invalid_page', 'too many pages');
    if (metaTouched) { const v = validateMeta(meta); if (!v.ok) return v; }
    for (const k of touchedPages) { const p = pages.get(k); if (p !== undefined) { const v = validatePage(k, p); if (!v.ok) return v; } }
    for (const k of touchedShapes) { const s = shapes.get(k); if (s !== undefined) { const v = validateShape(k, s); if (!v.ok) return v; } }
    return OK;
  }

  /** After a refusal or a failed append: rebuild from the committed document plus what is still pending. */
  rebuild(committed: Y.Doc, pending: Uint8Array[]): void {
    this.doc.destroy();
    this.doc = copyOf(committed, pending);
  }

  destroy(): void { this.doc.destroy(); }
}
