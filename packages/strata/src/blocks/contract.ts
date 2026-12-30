/**
 * The editable-site wire contract, as code: page and part trees, the
 * `blocks.json` manifest, validation, tree operations and the edit-session
 * protocol between the editor and the framed site.
 *
 * Where a written copy of the contract disagrees with this module, this
 * module wins. Change it only additively.
 *
 * No React, no platform API: a server port, the editor, the canvas agent and
 * the site's server all read the same rules from here.
 */
import { isSafeHref } from '../slots/core';
import { sha256Hex } from './sha256';

export { isSafeHref };

// ------------------------------------------------------------------ bounds --

export const BOUNDS = {
  /** UTF-8 bytes of `JSON.stringify(regions)` per page or part. */
  treeBytes: 262_144,
  /** Blocks per page or part, nested ones included. */
  blocks: 400,
  /** A block in a page region is depth 1. */
  depth: 4,
  /** Items in a list prop (and the prop's own `max`). */
  listItems: 50,
  textMax: 2_000,
  richMax: 20_000,
  linkLabel: 200,
  href: 2_048,
  /** Render request body bytes. */
  renderBody: 5 * 1024 * 1024,
  /** Render time, ms. */
  renderMs: 2_000,
} as const;

/** DOM attributes the canvas agent reads (CONTRACTS §5). */
export const BLOCK_ATTR = 'data-iluisa-block';
export const TYPE_ATTR = 'data-iluisa-type';
export const PROP_ATTR = 'data-iluisa-prop';
export const ITEM_ATTR = 'data-iluisa-item';
export const REGION_ATTR = 'data-iluisa-region';
export const EMPTY_ATTR = 'data-iluisa-empty';
export const MISSING_ATTR = 'data-iluisa-missing';
/** The page bootstrap element's id (CONTRACTS §4.1). */
export const PAGE_BOOTSTRAP_ID = '__iluisa_page';
/** The render endpoint path (CONTRACTS §4). */
export const RENDER_PATH = '/.iluisa/render';
/** The manifest's path in the build. */
export const BLOCKS_MANIFEST_PATH = '.iluisa/blocks.json';
/** Edit-session protocol version (CONTRACTS §6.2). */
export const PROTOCOL_VERSION = 2;

// ------------------------------------------------------------------- names --

/** Block types: the slot-id grammar. */
export const BLOCK_TYPE = /^[a-z][a-z0-9-]*(\.[a-z0-9-]+){0,3}$/;
/** Prop, region and choice keys. */
export const KEY = /^[a-z][a-zA-Z0-9_-]{0,63}$/;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isBlockType = (t: unknown): t is string => typeof t === 'string' && BLOCK_TYPE.test(t);
export const isKey = (k: unknown): k is string => typeof k === 'string' && KEY.test(k);
export const isUuid = (id: unknown): id is string => typeof id === 'string' && UUID.test(id);

/**
 * A deterministic id for a block or item seeded from code: a UUIDv8 hashed from
 * its scope (`page:/pricing/main/0`, `part:header/main/nav`, `…#plans/2`), so a
 * rebuild yields the same seed ids.
 */
export function seedId(scope: string): string {
  const h = sha256Hex(scope).slice(0, 32).split('');
  h[12] = '8';
  h[16] = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  const s = h.join('');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20, 32)}`;
}

/** A fresh UUIDv4 (the editor's inserts and pastes). */
export function newId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const s = b.map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}

// ------------------------------------------------------------------ values --

export interface LinkValue { label: string; href: string }
export type ImageValue = { asset: string; alt: string; decorative?: false } | { asset: string; decorative: true; alt?: string };
export type ListItem = { id: string } & { [field: string]: PropValue };
export type PropValue = string | number | boolean | LinkValue | ImageValue | null | ListItem[];

export interface BlockNode {
  id: string;
  type: string;
  props: Record<string, PropValue>;
  regions?: Record<string, BlockNode[]>;
  lock?: { move?: boolean; remove?: boolean };
  meta?: { label?: string; hidden?: boolean };
}

export interface PageSeo { title?: string; description?: string; image?: ImageValue; noindex?: boolean; canonical?: string }

export interface PageTree {
  v: 1;
  id: string;
  route: string;
  template: string;
  title?: string;
  seo?: PageSeo;
  regions: Record<string, BlockNode[]>;
  version?: string;
}

export interface PartTree {
  v: 1;
  id: string;
  key: string;
  regions: Record<string, BlockNode[]>;
  version?: string;
}

export interface PageContent { page: PageTree; parts: Record<string, PartTree> }

// ----------------------------------------------------------------- schemas --

export type RichMark = 'bold' | 'italic' | 'link' | 'code';
export type RichBlock = 'paragraph' | 'list' | 'heading3' | 'heading4';
export const RICH_MARKS: readonly RichMark[] = ['bold', 'italic', 'link', 'code'];
export const RICH_BLOCKS: readonly RichBlock[] = ['paragraph', 'list', 'heading3', 'heading4'];

interface PropBase<D> {
  label?: string;
  default: D;
  /** Behind "More" in the Props panel. */
  advanced?: boolean;
  placeholder?: string;
}
export interface TextSchema extends PropBase<string> { kind: 'text'; max?: number; multiline?: boolean }
export interface RichSchema extends PropBase<string> { kind: 'rich'; marks: RichMark[]; blocks: RichBlock[]; max?: number }
export interface LinkSchema extends PropBase<LinkValue> { kind: 'link' }
export interface ImageSchema extends PropBase<ImageValue | null> { kind: 'image'; ratio?: string }
export interface ChoiceSchema extends PropBase<string> { kind: 'choice'; options: { value: string; label?: string }[] }
export interface BooleanSchema extends PropBase<boolean> { kind: 'boolean' }
export interface NumberSchema extends PropBase<number> { kind: 'number'; min?: number; max?: number; step?: number }
export type ItemPropSchema = TextSchema | RichSchema | LinkSchema | ImageSchema | ChoiceSchema | BooleanSchema | NumberSchema;
export interface ListSchema extends PropBase<ListItem[]> { kind: 'list'; item: Record<string, ItemPropSchema>; min?: number; max?: number }
export type PropSchema = ItemPropSchema | ListSchema;

export interface RegionSchema {
  allow?: string[];
  min?: number;
  max?: number;
  locked?: 'content';
  layout?: 'column' | 'row';
  label?: string;
  level?: 2 | 3 | 4 | 5 | 6;
}

export interface SourceRef { file: string; line: number }

export interface BlockSchema {
  type: string;
  label: string;
  category?: string;
  icon?: string;
  description?: string;
  props: Record<string, PropSchema>;
  regions?: Record<string, RegionSchema>;
  migrateFrom?: Record<string, string>;
  aliases?: string[];
  advanced?: string[];
  thumbnail?: string;
  source?: SourceRef;
}

export interface PageSchema {
  route: string;
  template: string;
  title?: string;
  regions: Record<string, RegionSchema>;
  parts?: string[];
  seed: Record<string, BlockNode[]>;
  source?: SourceRef;
}

export interface PartSchema {
  key: string;
  regions: Record<string, RegionSchema>;
  seed: Record<string, BlockNode[]>;
  source?: SourceRef;
}

export interface AssetRef { path: string; width?: number; height?: number }

export interface BlocksManifest {
  version: 1;
  sha?: string;
  blocks: BlockSchema[];
  pages: PageSchema[];
  parts: PartSchema[];
  assets?: AssetRef[];
}

/** Canonical JSON: object keys sorted, no spaces. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map((v) => (v === undefined ? 'null' : canonicalJson(v))).join(',')}]`;
  const o = value as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(',')}}`;
}

const stripLocal = <T extends { source?: SourceRef; thumbnail?: string }>(x: T): T => {
  const { source: _s, thumbnail: _t, ...rest } = x;
  return rest as T;
};

/**
 * `blocks.json`'s sha: canonical JSON of `{version, blocks, pages, parts}`
 * without `source` and `thumbnail` (the frame computes it from its registry,
 * which knows neither, nor the build's asset list).
 */
export function manifestSha(m: BlocksManifest): string {
  return sha256Hex(canonicalJson({
    version: m.version,
    blocks: m.blocks.map(stripLocal),
    pages: m.pages.map(stripLocal),
    parts: m.parts.map(stripLocal),
  }));
}

/** Whether `type` matches an allow list of globs (`home.*`, `common.cta`, `*`). */
export function allows(allow: readonly string[] | undefined, type: string): boolean {
  if (!allow || allow.length === 0) return true;
  return allow.some((g) => g === '*' || g === type || (g.endsWith('.*') && type.startsWith(g.slice(0, -1))));
}

export function blockSchema(m: BlocksManifest, type: string): BlockSchema | undefined {
  return m.blocks.find((b) => b.type === type) ?? m.blocks.find((b) => b.aliases?.includes(type));
}

// -------------------------------------------------------------- validation --

export type ProblemRule =
  | 'unknown_prop' | 'bad_value' | 'unknown_type' | 'unknown_region' | 'not_allowed' | 'too_many' | 'too_few'
  | 'depth' | 'block_count' | 'size' | 'duplicate_id' | 'bad_id' | 'alt_missing' | 'empty_label';

export interface Problem { rule: ProblemRule; path: string; message: string; blockId?: string }

/** Rules that refuse a write (`422 invalid_value`). `unknown_type` refuses only a block not already stored. */
export const BLOCKING_RULES: readonly ProblemRule[] = [
  'unknown_type', 'unknown_region', 'not_allowed', 'too_many', 'too_few', 'depth', 'block_count', 'size', 'duplicate_id', 'bad_id',
];
/** Rules that hold a publish but not a draft. */
export const PUBLISH_RULES: readonly ProblemRule[] = ['alt_missing', 'empty_label', 'unknown_type'];

export type Subject = { kind: 'page'; id: string } | { kind: 'part'; key: string };

const SAME_ORIGIN_PATH = /^\/(?!\/)[^\s\\]*$/;

/** A Markdown link's targets (`[x](href)`), for the scheme rule. */
function markdownHrefs(md: string): string[] {
  const out: string[] = [];
  const re = /\]\(\s*<?([^)\s>]*)>?(?:\s+"[^"]*")?\s*\)/g;
  for (let m = re.exec(md); m; m = re.exec(md)) out.push(m[1]);
  return out;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * A prop value checked against its schema: the value to keep (or `undefined`
 * to fall back to the default), and why not.
 */
export function checkValue(
  schema: PropSchema, value: unknown, path: string, m: BlocksManifest | null, problems: Problem[], blockId?: string,
): PropValue | undefined {
  const bad = (message: string) => { problems.push({ rule: 'bad_value', path, message, blockId }); return undefined; };
  const label = schema.label ?? path.split('/').pop() ?? 'Value';
  switch (schema.kind) {
    case 'text': {
      if (typeof value !== 'string') return bad(`${label} takes text`);
      const max = Math.min(schema.max ?? BOUNDS.textMax, BOUNDS.textMax);
      if (value.length > max) return bad(`${label} takes ${max} characters at most`);
      if (!schema.multiline && /[\r\n]/.test(value)) return bad(`${label} takes one line`);
      return value;
    }
    case 'rich': {
      if (typeof value !== 'string') return bad(`${label} takes Markdown text`);
      const max = Math.min(schema.max ?? BOUNDS.richMax, BOUNDS.richMax);
      if (value.length > max) return bad(`${label} takes ${max} characters at most`);
      if (markdownHrefs(value).some((h) => !isSafeHref(h))) return bad(`${label} has a link that isn't https, http, mailto or a path on this site`);
      return value;
    }
    case 'link': {
      if (!isObj(value) || typeof value.label !== 'string' || typeof value.href !== 'string') return bad(`${label} takes a label and an address`);
      if (value.label.length > BOUNDS.linkLabel) return bad(`${label}: the label takes ${BOUNDS.linkLabel} characters at most`);
      if (value.href.length > BOUNDS.href || !isSafeHref(value.href)) return bad(`${label}: the address must be https, http, mailto or a path on this site`);
      if (!value.label.trim()) problems.push({ rule: 'empty_label', path, message: `${label} needs a label`, blockId });
      return { label: value.label, href: value.href.trim() };
    }
    case 'image': {
      if (value === null) return null;
      if (!isObj(value) || typeof value.asset !== 'string' || !SAME_ORIGIN_PATH.test(value.asset)) return bad(`${label} takes a picture from this site`);
      if (m?.assets?.length && !m.assets.some((a) => a.path === value.asset)) return bad(`${label}: that picture isn't in this build`);
      if (value.decorative === true) return { asset: value.asset, decorative: true };
      const alt = typeof value.alt === 'string' ? value.alt : '';
      if (!alt.trim()) problems.push({ rule: 'alt_missing', path, message: `${label} needs alt text to publish`, blockId });
      return { asset: value.asset, alt };
    }
    case 'choice':
      if (typeof value !== 'string' || !schema.options.some((o) => o.value === value)) return bad(`${label} takes one of ${schema.options.map((o) => o.value).join(', ')}`);
      return value;
    case 'boolean':
      if (typeof value !== 'boolean') return bad(`${label} takes on or off`);
      return value;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) return bad(`${label} takes a number`);
      if (schema.min != null && value < schema.min) return bad(`${label} is ${schema.min} at least`);
      if (schema.max != null && value > schema.max) return bad(`${label} is ${schema.max} at most`);
      return value;
    case 'list': {
      if (!Array.isArray(value)) return bad(`${label} takes a list`);
      const max = Math.min(schema.max ?? BOUNDS.listItems, BOUNDS.listItems);
      if (value.length > max) {
        problems.push({ rule: 'too_many', path, message: `${label} holds ${max} items at most`, blockId });
      }
      if (schema.min != null && value.length < schema.min) {
        problems.push({ rule: 'too_few', path, message: `${label} needs ${schema.min} items at least`, blockId });
      }
      const seen = new Set<string>();
      const items: ListItem[] = [];
      value.forEach((raw, i) => {
        const ip = `${path}/${i}`;
        if (!isObj(raw) || !isUuid(raw.id)) { problems.push({ rule: 'bad_id', path: ip, message: `${label} item ${i + 1} has no id`, blockId }); return; }
        if (seen.has(raw.id)) { problems.push({ rule: 'duplicate_id', path: ip, message: `${label} item ${i + 1} repeats an id`, blockId }); return; }
        seen.add(raw.id);
        const item: ListItem = { id: raw.id };
        for (const [k, v] of Object.entries(raw)) {
          if (k === 'id') continue;
          const fs = schema.item[k];
          if (!fs) { problems.push({ rule: 'unknown_prop', path: `${ip}/${k}`, message: `${label} items have no "${k}"`, blockId }); continue; }
          const ok = checkValue(fs, v, `${ip}/${k}`, m, problems, blockId);
          if (ok !== undefined) item[k] = ok;
        }
        items.push(item);
      });
      return items;
    }
    default:
      return bad(`${label} has an unknown kind`);
  }
}

/** The region schemas of a subject (a page by route, or a part by key). */
export function subjectRegions(m: BlocksManifest, scope: { kind: 'page'; route: string } | { kind: 'part'; key: string }): Record<string, RegionSchema> | null {
  if (scope.kind === 'page') return m.pages.find((p) => p.route === scope.route)?.regions ?? null;
  return m.parts.find((p) => p.key === scope.key)?.regions ?? null;
}

export interface ValidateOptions {
  /** Ids of blocks already stored: an unknown type among them is kept without refusing the write. */
  storedIds?: ReadonlySet<string>;
}

/**
 * Validates a page's or part's regions against the manifest. Unknown props
 * are dropped, wrong values fall back to the default; structural problems are
 * reported and the structure is kept (the caller refuses the write).
 */
export function validateTree(
  regions: Record<string, BlockNode[]>,
  scope: { kind: 'page'; route: string } | { kind: 'part'; key: string },
  m: BlocksManifest,
  options: ValidateOptions = {},
): { regions: Record<string, BlockNode[]>; problems: Problem[] } {
  const problems: Problem[] = [];
  const ids = new Set<string>();
  let count = 0;
  const top = subjectRegions(m, scope);

  const size = new TextEncoder().encode(JSON.stringify(regions ?? {})).length;
  if (size > BOUNDS.treeBytes) problems.push({ rule: 'size', path: '', message: `The page is ${size} bytes; it takes ${BOUNDS.treeBytes} at most` });

  const walkRegion = (list: unknown, rs: RegionSchema | undefined, path: string, depth: number, name: string): BlockNode[] => {
    if (!Array.isArray(list)) { problems.push({ rule: 'bad_value', path, message: `${name} isn't a list of blocks` }); return []; }
    if (!rs) problems.push({ rule: 'unknown_region', path, message: `There is no region "${name}" here in this build` });
    const label = rs?.label ?? name;
    if (rs?.max != null && list.length > rs.max) problems.push({ rule: 'too_many', path, message: `${label} holds ${rs.max} blocks at most` });
    if (rs?.min != null && list.length < rs.min) problems.push({ rule: 'too_few', path, message: `${label} needs ${rs.min} blocks at least` });
    return list.map((raw, i) => walkBlock(raw, rs, `${path}/${i}`, depth, label)).filter((b): b is BlockNode => !!b);
  };

  const walkBlock = (raw: unknown, rs: RegionSchema | undefined, path: string, depth: number, regionLabel: string): BlockNode | null => {
    count++;
    if (!isObj(raw)) { problems.push({ rule: 'bad_value', path, message: 'Not a block' }); return null; }
    const id = raw.id;
    if (!isUuid(id)) problems.push({ rule: 'bad_id', path, message: 'A block has no valid id' });
    else if (ids.has(id)) problems.push({ rule: 'duplicate_id', path, message: 'Two blocks share an id', blockId: id });
    else ids.add(id);
    const blockId = isUuid(id) ? id : undefined;
    if (depth > BOUNDS.depth) problems.push({ rule: 'depth', path, message: `Blocks nest ${BOUNDS.depth} deep at most`, blockId });
    const type = typeof raw.type === 'string' ? raw.type : '';
    const schema = blockSchema(m, type);
    const node: BlockNode = { id: String(id ?? ''), type, props: {} };
    if (isObj(raw.lock)) node.lock = { ...(raw.lock.move === true ? { move: true } : {}), ...(raw.lock.remove === true ? { remove: true } : {}) };
    if (isObj(raw.meta)) {
      const meta: BlockNode['meta'] = {};
      if (typeof raw.meta.label === 'string' && raw.meta.label.trim()) meta.label = raw.meta.label.slice(0, 200);
      if (raw.meta.hidden === true) meta.hidden = true;
      if (Object.keys(meta).length) node.meta = meta;
    }
    if (!schema) {
      problems.push({ rule: 'unknown_type', path, message: `"${type || '?'}" is not in the current build`, blockId });
      // Kept as stored: its props and regions are not ours to judge.
      return { ...(raw as unknown as BlockNode), id: node.id, type };
    }
    if (schema.type !== type) node.type = schema.type; // an alias resolves to the current type
    if (rs && !allows(rs.allow, schema.type)) problems.push({ rule: 'not_allowed', path, message: `${regionLabel} doesn't take ${schema.label} blocks`, blockId });
    const props = isObj(raw.props) ? raw.props : {};
    for (const [k, v] of Object.entries(props)) {
      const ps = schema.props[k];
      if (!ps) { problems.push({ rule: 'unknown_prop', path: `${path}/props/${k}`, message: `${schema.label} has no "${k}"`, blockId }); continue; }
      const ok = checkValue(ps, v, `${path}/props/${k}`, m, problems, blockId);
      if (ok !== undefined) node.props[k] = ok;
    }
    const nested = isObj(raw.regions) ? raw.regions : {};
    const out: Record<string, BlockNode[]> = {};
    for (const [k, v] of Object.entries(nested)) {
      const nrs = schema.regions?.[k];
      if (!nrs) { problems.push({ rule: 'unknown_region', path: `${path}/regions/${k}`, message: `${schema.label} has no region "${k}"`, blockId }); continue; }
      out[k] = walkRegion(v, nrs, `${path}/regions/${k}`, depth + 1, nrs.label ?? k);
    }
    if (Object.keys(out).length) node.regions = out;
    return node;
  };

  const result: Record<string, BlockNode[]> = {};
  for (const [k, v] of Object.entries(isObj(regions) ? regions : {})) {
    result[k] = walkRegion(v, top?.[k], `/${k}`, 1, top?.[k]?.label ?? k);
  }
  if (top) {
    for (const [k, rs] of Object.entries(top)) {
      if (!(k in result) && rs.min) problems.push({ rule: 'too_few', path: `/${k}`, message: `${rs.label ?? k} needs ${rs.min} blocks at least` });
    }
  }
  if (count > BOUNDS.blocks) problems.push({ rule: 'block_count', path: '', message: `A page holds ${BOUNDS.blocks} blocks at most` });
  // An unknown type already stored doesn't refuse a write.
  const filtered = options.storedIds
    ? problems.filter((p) => !(p.rule === 'unknown_type' && p.blockId && options.storedIds!.has(p.blockId)))
    : problems;
  return { regions: result, problems: filtered };
}

/** Whether any problem refuses a write. */
export const blocksWrite = (problems: readonly Problem[]) => problems.some((p) => BLOCKING_RULES.includes(p.rule));

// -------------------------------------------------------------- operations --

export interface BlockLocation {
  subject: Subject;
  /** The block that owns the region, or null for a top-level region. */
  parent: string | null;
  region: string;
  /** The index in the target region after the block left its old place. */
  index: number;
}

export type TreeOp =
  | { op: 'move'; blockId: string; to: BlockLocation }
  | { op: 'insert'; block: BlockNode; at: BlockLocation }
  | { op: 'remove'; blockId: string }
  | { op: 'setProp'; blockId: string; prop: string; value: PropValue }
  | { op: 'setItem'; blockId: string; prop: string; itemId: string; field: string; value: PropValue }
  | { op: 'insertItem'; blockId: string; prop: string; item: ListItem; index: number }
  | { op: 'removeItem'; blockId: string; prop: string; itemId: string }
  | { op: 'moveItem'; blockId: string; prop: string; itemId: string; index: number }
  | { op: 'setMeta'; blockId: string; meta: { label?: string | null; hidden?: boolean | null } };

export type OpRule = 'not_found' | 'locked' | 'not_allowed' | 'too_many' | 'too_few' | 'depth' | 'bad_index' | 'cycle' | 'bad_value' | 'duplicate_id' | 'block_count' | 'size' | 'unknown_type';
export type OpResult = { content: PageContent; error?: undefined } | { content?: undefined; error: { rule: OpRule; message: string } };

/** Where a block sits: its container list and index, the location, its depth and the owning region's schema. */
export interface Found {
  node: BlockNode;
  list: BlockNode[];
  index: number;
  at: BlockLocation;
  depth: number;
}

function subjectTree(c: PageContent, s: Subject): PageTree | PartTree | undefined {
  return s.kind === 'page' ? (c.page.id === s.id ? c.page : undefined) : c.parts[s.key];
}

function subjectsOf(c: PageContent): { subject: Subject; tree: PageTree | PartTree }[] {
  return [
    { subject: { kind: 'page', id: c.page.id }, tree: c.page },
    ...Object.values(c.parts).map((p) => ({ subject: { kind: 'part', key: p.key } as Subject, tree: p })),
  ];
}

/** Finds a block anywhere in the content. */
export function findBlock(c: PageContent, id: string): Found | null {
  for (const { subject, tree } of subjectsOf(c)) {
    const walk = (regions: Record<string, BlockNode[]> | undefined, parent: string | null, depth: number): Found | null => {
      for (const [region, list] of Object.entries(regions ?? {})) {
        for (let i = 0; i < list.length; i++) {
          const n = list[i];
          if (n.id === id) return { node: n, list, index: i, at: { subject, parent, region, index: i }, depth };
          const inner = walk(n.regions, n.id, depth + 1);
          if (inner) return inner;
        }
      }
      return null;
    };
    const f = walk(tree.regions, null, 1);
    if (f) return f;
  }
  return null;
}

function regionSchemaAt(c: PageContent, m: BlocksManifest, at: BlockLocation): { schema: RegionSchema; list: BlockNode[] | null; depth: number } | null {
  if (at.parent) {
    const p = findBlock(c, at.parent);
    if (!p) return null;
    const rs = blockSchema(m, p.node.type)?.regions?.[at.region];
    if (!rs) return null;
    return { schema: rs, list: p.node.regions?.[at.region] ?? null, depth: p.depth + 1 };
  }
  const tree = subjectTree(c, at.subject);
  if (!tree) return null;
  const rs = at.subject.kind === 'page'
    ? m.pages.find((p) => p.route === (tree as PageTree).route)?.regions[at.region]
    : m.parts.find((p) => p.key === (at.subject as { key: string }).key)?.regions[at.region];
  if (!rs) return null;
  return { schema: rs, list: tree.regions[at.region] ?? null, depth: 1 };
}

function ensureList(c: PageContent, at: BlockLocation): BlockNode[] {
  if (at.parent) {
    const p = findBlock(c, at.parent)!;
    p.node.regions ??= {};
    return (p.node.regions[at.region] ??= []);
  }
  const tree = subjectTree(c, at.subject)!;
  return (tree.regions[at.region] ??= []);
}

function height(n: BlockNode): number {
  let h = 1;
  for (const list of Object.values(n.regions ?? {})) for (const b of list) h = Math.max(h, 1 + height(b));
  return h;
}

function contains(n: BlockNode, id: string): boolean {
  return Object.values(n.regions ?? {}).some((l) => l.some((b) => b.id === id || contains(b, id)));
}

function allIds(n: BlockNode, out: string[] = []): string[] {
  out.push(n.id);
  for (const l of Object.values(n.regions ?? {})) for (const b of l) allIds(b, out);
  return out;
}

function countBlocks(regions: Record<string, BlockNode[]>): number {
  let n = 0;
  for (const l of Object.values(regions)) for (const b of l) n += allIds(b).length;
  return n;
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const fail = (rule: OpRule, message: string): OpResult => ({ error: { rule, message } });
const sameList = (a: BlockLocation, b: BlockLocation) =>
  a.parent === b.parent && a.region === b.region && a.subject.kind === b.subject.kind
  && (a.subject.kind === 'page' ? a.subject.id === (b.subject as { id: string }).id : a.subject.key === (b.subject as { key: string }).key);

function typeLabel(m: BlocksManifest, type: string) { return blockSchema(m, type)?.label ?? type; }

function checkTarget(c: PageContent, m: BlocksManifest, node: BlockNode, at: BlockLocation, moving: boolean, from?: BlockLocation): OpResult | null {
  const target = regionSchemaAt(c, m, at);
  if (!target) return fail('not_found', 'That place is not on this page');
  const label = target.schema.label ?? at.region.charAt(0).toUpperCase() + at.region.slice(1);
  const same = !!from && sameList(from, at);
  if (target.schema.locked === 'content') return fail('locked', `${label} is locked by the page's template`);
  const schema = blockSchema(m, node.type);
  if (!schema) return fail('unknown_type', `"${node.type}" is not in the current build`);
  if (!allows(target.schema.allow, schema.type)) {
    const allowed = target.schema.allow?.map((g) => g.replace(/\.\*$/, '')).join(', ');
    return fail('not_allowed', `${label} doesn't take ${schema.label} blocks${allowed ? ` (it takes ${allowed})` : ''}`);
  }
  const len = (target.list?.length ?? 0) - (same ? 1 : 0);
  if (target.schema.max != null && len + 1 > target.schema.max) return fail('too_many', `${label} holds ${target.schema.max} blocks at most`);
  if (at.index < 0 || at.index > len || !Number.isInteger(at.index)) return fail('bad_index', 'That position is outside the region');
  if (target.depth + height(node) - 1 > BOUNDS.depth) return fail('depth', `Blocks nest ${BOUNDS.depth} deep at most`);
  if (moving && at.parent && (at.parent === node.id || contains(node, at.parent))) return fail('cycle', `${schema.label} can't go inside itself`);
  return null;
}

function checkLeave(c: PageContent, m: BlocksManifest, f: Found, to: BlockLocation | null, why: 'move' | 'remove'): OpResult | null {
  const name = typeLabel(m, f.node.type);
  if (why === 'move' && f.node.lock?.move) return fail('locked', `${name} is locked by the page's template`);
  if (why === 'remove' && f.node.lock?.remove) return fail('locked', `${name} is locked by the page's template`);
  const src = regionSchemaAt(c, m, f.at);
  if (src?.schema.locked === 'content') return fail('locked', `${src.schema.label ?? f.at.region} is locked by the page's template`);
  if (src && (!to || !sameList(f.at, to)) && src.schema.min != null && f.list.length - 1 < src.schema.min) {
    return fail('too_few', `${src.schema.label ?? f.at.region} needs ${src.schema.min} block${src.schema.min === 1 ? '' : 's'} at least`);
  }
  return null;
}

function checkBounds(c: PageContent, touched: Subject[]): OpResult | null {
  for (const s of touched) {
    const t = subjectTree(c, s);
    if (!t) continue;
    if (countBlocks(t.regions) > BOUNDS.blocks) return fail('block_count', `A page holds ${BOUNDS.blocks} blocks at most`);
    if (new TextEncoder().encode(JSON.stringify(t.regions)).length > BOUNDS.treeBytes) return fail('size', 'The page would be too large');
  }
  return null;
}

function listProp(m: BlocksManifest, f: Found, prop: string): ListSchema | null {
  const ps = blockSchema(m, f.node.type)?.props[prop];
  return ps?.kind === 'list' ? ps : null;
}

/**
 * Applies one operation. Pure and atomic: the input is never changed, and a
 * refused operation changes nothing (a move between a page and a part changes
 * both trees or neither).
 */
export function applyOp(content: PageContent, op: TreeOp, m: BlocksManifest): OpResult {
  const c = clone(content);
  switch (op.op) {
    case 'move': {
      const f = findBlock(c, op.blockId);
      if (!f) return fail('not_found', 'That block is no longer on the page');
      const leave = checkLeave(c, m, f, op.to, 'move');
      if (leave) return leave;
      const bad = checkTarget(c, m, f.node, op.to, true, f.at);
      if (bad) return bad;
      f.list.splice(f.index, 1);
      ensureList(c, op.to).splice(op.to.index, 0, f.node);
      return checkBounds(c, [f.at.subject, op.to.subject]) ?? { content: c };
    }
    case 'insert': {
      const node = clone(op.block);
      const existing = new Set<string>();
      for (const { tree } of subjectsOf(c)) for (const l of Object.values(tree.regions)) for (const b of l) allIds(b).forEach((x) => existing.add(x));
      const ids = allIds(node);
      if (ids.some((x) => !isUuid(x))) return fail('bad_value', 'A block has no valid id');
      if (ids.some((x) => existing.has(x)) || new Set(ids).size !== ids.length) return fail('duplicate_id', 'Two blocks would share an id');
      const bad = checkTarget(c, m, node, op.at, false);
      if (bad) return bad;
      const schema = blockSchema(m, node.type)!;
      const problems: Problem[] = [];
      const props: Record<string, PropValue> = {};
      for (const [k, v] of Object.entries(node.props ?? {})) {
        const ps = schema.props[k];
        if (!ps) continue;
        const ok = checkValue(ps, v, k, m, problems, node.id);
        if (ok !== undefined) props[k] = ok;
      }
      const hard = problems.find((p) => BLOCKING_RULES.includes(p.rule) || p.rule === 'bad_value');
      if (hard) return fail('bad_value', hard.message);
      node.props = props;
      ensureList(c, op.at).splice(op.at.index, 0, node);
      return checkBounds(c, [op.at.subject]) ?? { content: c };
    }
    case 'remove': {
      const f = findBlock(c, op.blockId);
      if (!f) return fail('not_found', 'That block is no longer on the page');
      const leave = checkLeave(c, m, f, null, 'remove');
      if (leave) return leave;
      f.list.splice(f.index, 1);
      return { content: c };
    }
    case 'setProp': {
      const f = findBlock(c, op.blockId);
      if (!f) return fail('not_found', 'That block is no longer on the page');
      const schema = blockSchema(m, f.node.type);
      const ps = schema?.props[op.prop];
      if (!schema || !ps) return fail('not_found', `${schema?.label ?? 'This block'} has no "${op.prop}"`);
      const problems: Problem[] = [];
      const ok = checkValue(ps, op.value, op.prop, m, problems, f.node.id);
      const hard = problems.find((p) => p.rule === 'bad_value' || p.rule === 'too_many' || p.rule === 'too_few' || p.rule === 'bad_id' || p.rule === 'duplicate_id');
      if (ok === undefined || hard) return fail(hard?.rule === 'too_many' ? 'too_many' : hard?.rule === 'too_few' ? 'too_few' : 'bad_value', hard?.message ?? 'That value is not allowed');
      f.node.props[op.prop] = ok;
      return checkBounds(c, [f.at.subject]) ?? { content: c };
    }
    case 'setItem': {
      const f = findBlock(c, op.blockId);
      if (!f) return fail('not_found', 'That block is no longer on the page');
      const ls = listProp(m, f, op.prop);
      const fs = ls?.item[op.field];
      if (!ls || !fs) return fail('not_found', `No "${op.prop}.${op.field}" here`);
      const items = (f.node.props[op.prop] as ListItem[] | undefined) ?? clone(ls.default);
      const item = items.find((x) => x.id === op.itemId);
      if (!item) return fail('not_found', 'That item is no longer in the list');
      const problems: Problem[] = [];
      const ok = checkValue(fs, op.value, op.field, m, problems, f.node.id);
      if (ok === undefined) return fail('bad_value', problems[0]?.message ?? 'That value is not allowed');
      item[op.field] = ok;
      f.node.props[op.prop] = items;
      return checkBounds(c, [f.at.subject]) ?? { content: c };
    }
    case 'insertItem': {
      const f = findBlock(c, op.blockId);
      if (!f) return fail('not_found', 'That block is no longer on the page');
      const ls = listProp(m, f, op.prop);
      if (!ls) return fail('not_found', `No list "${op.prop}" here`);
      const items = (f.node.props[op.prop] as ListItem[] | undefined) ?? clone(ls.default);
      const max = Math.min(ls.max ?? BOUNDS.listItems, BOUNDS.listItems);
      if (items.length + 1 > max) return fail('too_many', `${ls.label ?? op.prop} holds ${max} items at most`);
      if (op.index < 0 || op.index > items.length) return fail('bad_index', 'That position is outside the list');
      if (!isUuid(op.item?.id)) return fail('bad_value', 'The item has no valid id');
      if (items.some((x) => x.id === op.item.id)) return fail('duplicate_id', 'Two items would share an id');
      const problems: Problem[] = [];
      const checked = checkValue(ls, [op.item], op.prop, m, problems, f.node.id) as ListItem[] | undefined;
      if (!checked?.[0]) return fail('bad_value', problems[0]?.message ?? 'That item is not allowed');
      items.splice(op.index, 0, checked[0]);
      f.node.props[op.prop] = items;
      return checkBounds(c, [f.at.subject]) ?? { content: c };
    }
    case 'removeItem': {
      const f = findBlock(c, op.blockId);
      if (!f) return fail('not_found', 'That block is no longer on the page');
      const ls = listProp(m, f, op.prop);
      if (!ls) return fail('not_found', `No list "${op.prop}" here`);
      const items = (f.node.props[op.prop] as ListItem[] | undefined) ?? clone(ls.default);
      const i = items.findIndex((x) => x.id === op.itemId);
      if (i < 0) return fail('not_found', 'That item is no longer in the list');
      if (ls.min != null && items.length - 1 < ls.min) return fail('too_few', `${ls.label ?? op.prop} needs ${ls.min} items at least`);
      items.splice(i, 1);
      f.node.props[op.prop] = items;
      return { content: c };
    }
    case 'moveItem': {
      const f = findBlock(c, op.blockId);
      if (!f) return fail('not_found', 'That block is no longer on the page');
      const ls = listProp(m, f, op.prop);
      if (!ls) return fail('not_found', `No list "${op.prop}" here`);
      const items = (f.node.props[op.prop] as ListItem[] | undefined) ?? clone(ls.default);
      const i = items.findIndex((x) => x.id === op.itemId);
      if (i < 0) return fail('not_found', 'That item is no longer in the list');
      if (op.index < 0 || op.index >= items.length) return fail('bad_index', 'That position is outside the list');
      const [it] = items.splice(i, 1);
      items.splice(op.index, 0, it);
      f.node.props[op.prop] = items;
      return { content: c };
    }
    case 'setMeta': {
      const f = findBlock(c, op.blockId);
      if (!f) return fail('not_found', 'That block is no longer on the page');
      const meta = { ...(f.node.meta ?? {}) };
      if (op.meta.label === null || (typeof op.meta.label === 'string' && !op.meta.label.trim())) delete meta.label;
      else if (typeof op.meta.label === 'string') meta.label = op.meta.label.slice(0, 200);
      if (op.meta.hidden === null || op.meta.hidden === false) delete meta.hidden;
      else if (op.meta.hidden === true) meta.hidden = true;
      if (Object.keys(meta).length) f.node.meta = meta; else delete f.node.meta;
      return { content: c };
    }
    default:
      return fail('not_found', 'Unknown operation');
  }
}

/** The operation that undoes `op` on `content` (computed before applying it), or null when `op` would not apply. */
export function invertOp(content: PageContent, op: TreeOp, m: BlocksManifest): TreeOp | null {
  const defaultOf = (f: Found, prop: string): PropValue => clone(blockSchema(m, f.node.type)?.props[prop]?.default ?? null) as PropValue;
  switch (op.op) {
    case 'move': {
      const f = findBlock(content, op.blockId);
      return f ? { op: 'move', blockId: op.blockId, to: f.at } : null;
    }
    case 'insert':
      return { op: 'remove', blockId: op.block.id };
    case 'remove': {
      const f = findBlock(content, op.blockId);
      return f ? { op: 'insert', block: clone(f.node), at: f.at } : null;
    }
    case 'setProp': {
      const f = findBlock(content, op.blockId);
      if (!f) return null;
      return { op: 'setProp', blockId: op.blockId, prop: op.prop, value: op.prop in f.node.props ? clone(f.node.props[op.prop]) : defaultOf(f, op.prop) };
    }
    case 'setItem': {
      const f = findBlock(content, op.blockId);
      if (!f) return null;
      const items = (f.node.props[op.prop] as ListItem[] | undefined) ?? (defaultOf(f, op.prop) as ListItem[]);
      const item = items?.find((x) => x.id === op.itemId);
      if (!item) return null;
      const ls = listProp(m, f, op.prop);
      return { op: 'setItem', blockId: op.blockId, prop: op.prop, itemId: op.itemId, field: op.field, value: op.field in item ? clone(item[op.field]) : clone(ls?.item[op.field]?.default ?? null) as PropValue };
    }
    case 'insertItem':
      return { op: 'removeItem', blockId: op.blockId, prop: op.prop, itemId: op.item.id };
    case 'removeItem': {
      const f = findBlock(content, op.blockId);
      if (!f) return null;
      const items = (f.node.props[op.prop] as ListItem[] | undefined) ?? (defaultOf(f, op.prop) as ListItem[]);
      const i = items?.findIndex((x) => x.id === op.itemId) ?? -1;
      return i < 0 ? null : { op: 'insertItem', blockId: op.blockId, prop: op.prop, item: clone(items[i]), index: i };
    }
    case 'moveItem': {
      const f = findBlock(content, op.blockId);
      if (!f) return null;
      const items = (f.node.props[op.prop] as ListItem[] | undefined) ?? (defaultOf(f, op.prop) as ListItem[]);
      const i = items?.findIndex((x) => x.id === op.itemId) ?? -1;
      return i < 0 ? null : { op: 'moveItem', blockId: op.blockId, prop: op.prop, itemId: op.itemId, index: i };
    }
    case 'setMeta': {
      const f = findBlock(content, op.blockId);
      if (!f) return null;
      return { op: 'setMeta', blockId: op.blockId, meta: { label: f.node.meta?.label ?? null, hidden: f.node.meta?.hidden ?? null } };
    }
    default:
      return null;
  }
}

// ------------------------------------------------------------- the session --

export type ConsoleMessage =
  | { type: 'tree'; content: PageContent; pageVersion?: string; readOnly?: boolean }
  | { type: 'select'; blockId: string | null }
  | { type: 'hover'; blockId: string | null }
  | { type: 'scrollTo'; blockId: string }
  | { type: 'editText'; blockId: string; prop: string; itemId?: string; field?: string };

export interface Rect { x: number; y: number; width: number; height: number }

export type FrameMessage =
  | { type: 'ready'; blocksSha: string; route: string; pageId: string }
  | { type: 'hover'; blockId: string | null }
  | { type: 'select'; blockId: string | null; path: string[] }
  | { type: 'geometry'; viewport: { width: number; height: number; scrollY: number }; blocks: { blockId: string; rect: Rect }[] }
  | { type: 'textCommit'; blockId: string; prop: string; itemId?: string; field?: string; markdown: string }
  | { type: 'move'; blockId: string; to: BlockLocation }
  | { type: 'insertAt'; at: BlockLocation }
  | { type: 'request'; kind: 'undo' | 'redo' | 'insert' | 'delete' | 'duplicate' | 'props' | 'comment' };

export type Envelope<T> = T & { v: 2; n: string };

const CONSOLE_TYPES = ['tree', 'select', 'hover', 'scrollTo', 'editText'];
const FRAME_TYPES = ['ready', 'hover', 'select', 'geometry', 'textCommit', 'move', 'insertAt', 'request'];

/**
 * Whether `data` is a protocol message for this session: v2, the session's
 * nonce, a known type for that direction. The caller checks `event.origin` and
 * `event.source` against its pins first; anything else is dropped silently.
 */
export function isMessage(data: unknown, nonce: string, from: 'console' | 'frame'): data is Envelope<ConsoleMessage | FrameMessage> {
  if (!isObj(data) || data.v !== PROTOCOL_VERSION || typeof nonce !== 'string' || nonce.length < 16 || data.n !== nonce) return false;
  return typeof data.type === 'string' && (from === 'console' ? CONSOLE_TYPES : FRAME_TYPES).includes(data.type);
}

export function envelope<T extends ConsoleMessage | FrameMessage>(nonce: string, msg: T): Envelope<T> {
  return { ...msg, v: 2, n: nonce };
}

/** The published-content JSON path for a route (CONTRACTS §4.2). */
export function contentPathFor(route: string): string {
  const name = route.replace(/^\/+|\/+$/g, '') || 'index';
  return `/_iluisa/content/pages/${name}.json`;
}

// ---------------------------------------------------------- render request --

export interface RenderRequest {
  v: 1;
  route: string;
  mode: 'live' | 'edit';
  page: PageTree;
  parts: Record<string, PartTree>;
  variant?: { experiment: string; arm: string };
}

/** The page bootstrap (CONTRACTS §4.1). */
export interface PageBootstrap { v: 1; page: PageTree; parts: Record<string, PartTree>; edit?: true }

/** The bootstrap as an inline script, safe in HTML. */
export function pageBootstrapHtml(content: PageContent, options: { edit?: boolean } = {}): string {
  const body: PageBootstrap = { v: 1, page: content.page, parts: content.parts, ...(options.edit ? { edit: true as const } : {}) };
  return `<script type="application/json" id="${PAGE_BOOTSTRAP_ID}">${escapeJsonForHtml(JSON.stringify(body))}</script>`;
}

export function escapeJsonForHtml(json: string): string {
  return json.replace(/[<>&\u2028\u2029]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

/** A bootstrap's text read back; anything malformed is no bootstrap. */
export function parsePageBootstrap(text: string | null | undefined): PageBootstrap | null {
  if (!text) return null;
  try {
    const d = JSON.parse(text) as Partial<PageBootstrap>;
    if (!d || d.v !== 1 || !isObj(d.page) || !isObj(d.page.regions) || typeof d.page.route !== 'string') return null;
    return { v: 1, page: d.page as PageTree, parts: isObj(d.parts) ? (d.parts as Record<string, PartTree>) : {}, ...(d.edit === true ? { edit: true as const } : {}) };
  } catch {
    return null;
  }
}
