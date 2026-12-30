/**
 * Code registers blocks with typed props.
 *
 *   export const Hero = defineBlock({
 *     type: 'home.hero', label: 'Hero', category: 'Headers',
 *     props: { title: text({ max: 48, default: 'Secure the frontier.' }), cta: link({ default: { label: 'Request access', href: '/access' } }) },
 *     render: (p, ctx) => <h1 {...ctx.prop('title')}>{p.title}</h1>,
 *   });
 *
 * The `type`, a page's `route` and a part's `key` are string literals: the Vite
 * plugin reads them from the source to point `blocks.json` at the line.
 */
import type { ReactNode } from 'react';
import {
  BLOCK_TYPE, KEY, ITEM_ATTR, PROP_ATTR, manifestSha, seedId,
  type AssetRef, type BlockNode, type BlockSchema, type BlocksManifest, type ChoiceSchema, type ImageSchema, type ImageValue,
  type ItemPropSchema, type LinkValue, type ListItem, type ListSchema, type PageSchema, type PartSchema, type PropSchema,
  type PropValue, type RegionSchema, type RichBlock, type RichMark, type SourceRef,
} from './contract';

// ------------------------------------------------------------ prop builders --

/** A prop declaration; `R` is the value the block's `render` receives. */
export interface Prop<R = unknown> {
  readonly schema: PropSchema;
  /** Type-only. */
  readonly __r?: R;
}
/** A nested region declared among a block's props; `render` receives its blocks. */
export interface RegionProp {
  readonly region: RegionSchema;
  readonly __r?: ReactNode;
}
export type ItemProp<R = unknown> = Prop<R> & { readonly schema: ItemPropSchema };

interface Common<D> { label?: string; default?: D; advanced?: boolean; placeholder?: string }

export interface RichHtml { __html: string }
export type ResolvedImage = (ImageValue & { src: string }) | null;

export function text(o: Common<string> & { max?: number; multiline?: boolean } = {}): ItemProp<string> {
  return { schema: { kind: 'text', default: o.default ?? '', ...pick(o, ['label', 'advanced', 'placeholder', 'max', 'multiline']) } };
}
export function rich(o: Common<string> & { marks?: RichMark[]; blocks?: RichBlock[]; max?: number } = {}): ItemProp<RichHtml> {
  const blocks = o.blocks ?? ['paragraph'];
  return { schema: { kind: 'rich', default: o.default ?? '', marks: o.marks ?? ['bold', 'italic', 'link'], blocks: blocks.includes('paragraph') ? blocks : ['paragraph', ...blocks], ...pick(o, ['label', 'advanced', 'placeholder', 'max']) } };
}
export function link(o: Common<LinkValue> = {}): ItemProp<LinkValue> {
  return { schema: { kind: 'link', default: o.default ?? { label: '', href: '/' }, ...pick(o, ['label', 'advanced', 'placeholder']) } };
}
/** E1: a picture from this build's own assets (`blocks.json` `assets`). */
export function image(o: Common<ImageValue | null> & { ratio?: string } = {}): ItemProp<ResolvedImage> {
  return { schema: { kind: 'image', default: o.default ?? null, ...pick(o, ['label', 'advanced', 'placeholder', 'ratio']) } as ImageSchema };
}
export function choice<const O extends string>(options: readonly (O | { value: O; label?: string })[], o: Common<O> = {}): ItemProp<O> {
  const opts = options.map((x) => (typeof x === 'string' ? { value: x } : { ...x }));
  return { schema: { kind: 'choice', options: opts, default: o.default ?? opts[0]?.value ?? '', ...pick(o, ['label', 'advanced']) } as ChoiceSchema };
}
export function boolean(o: Common<boolean> = {}): ItemProp<boolean> {
  return { schema: { kind: 'boolean', default: o.default ?? false, ...pick(o, ['label', 'advanced']) } };
}
export function number(o: Common<number> & { min?: number; max?: number; step?: number } = {}): ItemProp<number> {
  return { schema: { kind: 'number', default: o.default ?? o.min ?? 0, ...pick(o, ['label', 'advanced', 'min', 'max', 'step']) } };
}

type ResolvedItems<I extends Record<string, ItemProp>> = { [K in keyof I]: I[K] extends Prop<infer R> ? R : never };
type ItemDefault<I extends Record<string, ItemProp>> = Partial<{ [K in keyof I]: PropValue }> & { id?: string };

export function list<const I extends Record<string, ItemProp>>(
  item: I, o: { label?: string; default?: ItemDefault<I>[]; min?: number; max?: number; advanced?: boolean } = {},
): Prop<Array<{ id: string } & ResolvedItems<I>>> {
  const schemaItem: Record<string, ItemPropSchema> = {};
  for (const [k, v] of Object.entries(item)) schemaItem[k] = v.schema;
  return {
    schema: {
      kind: 'list', item: schemaItem, default: (o.default ?? []) as ListItem[],
      ...pick(o, ['label', 'advanced', 'min', 'max']),
    } as ListSchema,
  };
}

export function region(o: RegionSchema = {}): RegionProp {
  return { region: { ...o } };
}

function pick<T extends object>(o: T, keys: string[]): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const k of keys) if ((o as Record<string, unknown>)[k] !== undefined) out[k] = (o as Record<string, unknown>)[k];
  return out as Partial<T>;
}

// ------------------------------------------------------------------ blocks --

export type PropsDecl = Record<string, Prop | RegionProp>;
export type ResolvedProps<P extends PropsDecl> = { [K in keyof P]: P[K] extends RegionProp ? ReactNode : P[K] extends Prop<infer R> ? R : never };

/** What a block's `render` gets besides its props: the attributes the canvas reads. */
export interface BlockContext {
  id: string;
  type: string;
  /** In an edit session (the canvas frame). */
  edit: boolean;
  /** Spread on the element a text, rich, link or image prop renders into. */
  prop(name: string): { [PROP_ATTR]: string };
  /** Spread on a list item's element. */
  item(id: string): { [ITEM_ATTR]: string };
}

export interface BlockDef<P extends PropsDecl = PropsDecl> {
  readonly type: string;
  readonly schema: BlockSchema;
  readonly props: P;
  readonly render: (props: ResolvedProps<P>, ctx: BlockContext) => ReactNode;
}

export interface DefineBlock<P extends PropsDecl> {
  type: string;
  label: string;
  category?: string;
  icon?: string;
  description?: string;
  props: P;
  /** prop → slot id, copied once on the first sync (§2.4). */
  migrateFrom?: Partial<Record<keyof P & string, string>>;
  /** Old type keys this block answers to. */
  aliases?: string[];
  render: (props: ResolvedProps<P>, ctx: BlockContext) => ReactNode;
}

function assertKey(k: string, what: string) {
  if (!KEY.test(k)) throw new Error(`${what} "${k}" must match ${KEY}`);
}

export function defineBlock<const P extends PropsDecl>(def: DefineBlock<P>): BlockDef<P> {
  if (!BLOCK_TYPE.test(def.type)) throw new Error(`Block type "${def.type}" must match ${BLOCK_TYPE}`);
  const props: Record<string, PropSchema> = {};
  const regions: Record<string, RegionSchema> = {};
  const advanced: string[] = [];
  for (const [k, v] of Object.entries(def.props)) {
    assertKey(k, `${def.type}: prop`);
    if ('region' in v) regions[k] = v.region;
    else {
      const s = { ...v.schema };
      if (s.kind === 'list') s.default = s.default.map((it, i) => ({ ...it, id: it.id ?? seedId(`block:${def.type}#${k}/${i}`) }) as ListItem);
      props[k] = s;
      if (s.advanced) advanced.push(k);
    }
  }
  const schema: BlockSchema = {
    type: def.type, label: def.label, props,
    ...(def.category ? { category: def.category } : {}),
    ...(def.icon ? { icon: def.icon } : {}),
    ...(def.description ? { description: def.description } : {}),
    ...(Object.keys(regions).length ? { regions } : {}),
    ...(def.migrateFrom && Object.keys(def.migrateFrom).length ? { migrateFrom: def.migrateFrom as Record<string, string> } : {}),
    ...(def.aliases?.length ? { aliases: def.aliases } : {}),
    ...(advanced.length ? { advanced } : {}),
  };
  return { type: def.type, schema, props: def.props, render: def.render };
}

// ------------------------------------------------------------ pages, parts --

/** A block placed in a seed, before its id is known. */
export interface SeedBlock {
  readonly def: BlockDef;
  readonly props: Record<string, PropValue>;
  /** A stable name within the region (`'run'`), so the seed id survives reordering the seed. */
  readonly key?: string;
  readonly regions?: Record<string, SeedBlock[]>;
  readonly lock?: { move?: boolean; remove?: boolean };
}

export function block<P extends PropsDecl>(
  def: BlockDef<P>,
  props: Partial<{ [K in keyof P]: P[K] extends RegionProp ? never : PropValue }> = {},
  options: { key?: string; regions?: Partial<Record<keyof P, SeedBlock[]>>; lock?: { move?: boolean; remove?: boolean } } = {},
): SeedBlock {
  return {
    def: def as unknown as BlockDef, props: props as Record<string, PropValue>,
    ...(options.key ? { key: options.key } : {}),
    ...(options.regions ? { regions: options.regions as Record<string, SeedBlock[]> } : {}),
    ...(options.lock ? { lock: options.lock } : {}),
  };
}

function seedNodes(list: SeedBlock[], scope: string): BlockNode[] {
  return list.map((sb, i) => {
    const own = `${scope}/${sb.key ?? i}`;
    const props: Record<string, PropValue> = {};
    for (const [k, v] of Object.entries(sb.props)) {
      const ps = sb.def.schema.props[k];
      props[k] = ps?.kind === 'list' && Array.isArray(v)
        ? (v as Partial<ListItem>[]).map((it, j) => ({ ...it, id: it.id ?? seedId(`${own}#${k}/${j}`) }) as ListItem)
        : v;
    }
    const node: BlockNode = { id: seedId(own), type: sb.def.type, props };
    if (sb.regions) {
      node.regions = {};
      for (const [r, inner] of Object.entries(sb.regions)) node.regions[r] = seedNodes(inner, `${own}/${r}`);
    }
    if (sb.lock) node.lock = { ...sb.lock };
    return node;
  });
}

export interface PageDef { readonly schema: PageSchema }
export interface PartDef { readonly schema: PartSchema }

function regionSchemas(regions: Record<string, RegionProp>): Record<string, RegionSchema> {
  const out: Record<string, RegionSchema> = {};
  for (const [k, v] of Object.entries(regions)) { assertKey(k, 'Region'); out[k] = v.region; }
  return out;
}

export function definePage(def: {
  route: string;
  template: string;
  title?: string;
  regions: Record<string, RegionProp>;
  /** The parts this page's template shows (header, footer). */
  parts?: string[];
  seed: Record<string, SeedBlock[]>;
}): PageDef {
  if (!def.route.startsWith('/')) throw new Error(`Page route "${def.route}" must start with /`);
  const seed: Record<string, BlockNode[]> = {};
  for (const [r, list] of Object.entries(def.seed)) seed[r] = seedNodes(list, `page:${def.route}/${r}`);
  return {
    schema: {
      route: def.route, template: def.template, regions: regionSchemas(def.regions), seed,
      ...(def.title ? { title: def.title } : {}),
      ...(def.parts?.length ? { parts: def.parts } : {}),
    },
  };
}

export function definePart(def: { key: string; regions: Record<string, RegionProp>; seed: Record<string, SeedBlock[]> }): PartDef {
  assertKey(def.key, 'Part key');
  const seed: Record<string, BlockNode[]> = {};
  for (const [r, list] of Object.entries(def.seed)) seed[r] = seedNodes(list, `part:${def.key}/${r}`);
  return { schema: { key: def.key, regions: regionSchemas(def.regions), seed } };
}

// ---------------------------------------------------------------- registry --

export interface BlocksRegistry {
  readonly manifest: BlocksManifest;
  block(type: string): BlockDef | undefined;
  page(route: string): PageSchema | undefined;
  part(key: string): PartSchema | undefined;
}

/**
 * The site's block registry: every block, page and part. Its `manifest` is
 * `blocks.json` without `source` (the Vite plugin adds those), with its sha.
 */
export function createRegistry(input: {
  blocks: BlockDef<any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  pages?: PageDef[];
  parts?: PartDef[];
  assets?: AssetRef[];
  sources?: Record<string, SourceRef>;
}): BlocksRegistry {
  const byType = new Map<string, BlockDef>();
  for (const b of input.blocks) {
    if (byType.has(b.type)) throw new Error(`Block type "${b.type}" is defined twice`);
    byType.set(b.type, b as BlockDef);
  }
  for (const b of input.blocks) for (const a of b.schema.aliases ?? []) if (!byType.has(a)) byType.set(a, b as BlockDef);
  const pages = (input.pages ?? []).map((p) => p.schema);
  const parts = (input.parts ?? []).map((p) => p.schema);
  const routes = new Set<string>();
  for (const p of pages) { if (routes.has(p.route)) throw new Error(`Page "${p.route}" is defined twice`); routes.add(p.route); }
  const keys = new Set<string>();
  for (const p of parts) { if (keys.has(p.key)) throw new Error(`Part "${p.key}" is defined twice`); keys.add(p.key); }
  const manifest: BlocksManifest = {
    version: 1,
    blocks: input.blocks.map((b) => b.schema),
    pages, parts,
    ...(input.assets ? { assets: input.assets } : {}),
  };
  manifest.sha = manifestSha(manifest);
  return {
    manifest,
    block: (t) => byType.get(t),
    page: (r) => pages.find((p) => p.route === r),
    part: (k) => parts.find((p) => p.key === k),
  };
}

/** `blocks.json`: the registry's manifest with `source` per entry (from the plugin's scan). */
export function buildBlocksManifest(
  registry: BlocksRegistry,
  sources: { blocks?: Record<string, SourceRef>; pages?: Record<string, SourceRef>; parts?: Record<string, SourceRef> } = {},
  assets?: AssetRef[],
): BlocksManifest {
  const m = registry.manifest;
  const out: BlocksManifest = {
    version: 1,
    blocks: m.blocks.map((b) => ({ ...b, ...(sources.blocks?.[b.type] ? { source: sources.blocks[b.type] } : {}) })),
    pages: m.pages.map((p) => ({ ...p, ...(sources.pages?.[p.route] ? { source: sources.pages[p.route] } : {}) })),
    parts: m.parts.map((p) => ({ ...p, ...(sources.parts?.[p.key] ? { source: sources.parts[p.key] } : {}) })),
    ...((assets ?? m.assets) ? { assets: assets ?? m.assets } : {}),
  };
  return { version: 1, sha: manifestSha(out), blocks: out.blocks, pages: out.pages, parts: out.parts, ...(out.assets ? { assets: out.assets } : {}) };
}
