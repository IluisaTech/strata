/**
 * Rendering a page tree: `PageProvider` holds the page's content (from the
 * server render, the bootstrap, client navigation or the code seed) and
 * `Region` draws a region's blocks. In an edit session (the bootstrap says
 * `edit: true`), `PageProvider` also exposes `window.__iluisaBlocks` so the
 * canvas agent can swap the tree without a reload (CONTRACTS §6.1).
 *
 * `render` is a pure function of props: the server, the frame and hydration
 * draw the same markup from the same tree.
 */
import { createContext, memo, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HeadingLevel } from '../kit/Surfaces';
import {
  BLOCK_ATTR, EMPTY_ATTR, ITEM_ATTR, MISSING_ATTR, PAGE_BOOTSTRAP_ID, PROP_ATTR, REGION_ATTR, TYPE_ATTR,
  canonicalJson, checkValue, contentPathFor, parsePageBootstrap,
  type BlockNode, type BlocksManifest, type ItemPropSchema, type ListItem, type PageBootstrap, type PageContent, type PageTree,
  type PartTree, type PropSchema, type PropValue, type RegionSchema, type Subject,
} from './contract';
import type { BlockContext, BlocksRegistry, ResolvedImage } from './define';
import { renderRich } from './rich';

// ---------------------------------------------------------------- content --

/** The code seed of a route as content (no stored version yet). */
export function seedContent(registry: BlocksRegistry, route: string): PageContent | null {
  const page = registry.page(route);
  if (!page) return null;
  const parts: Record<string, PartTree> = {};
  for (const key of page.parts ?? []) {
    const part = registry.part(key);
    if (part) parts[key] = { v: 1, id: '', key, regions: structuredCloneJson(part.seed) };
  }
  const tree: PageTree = { v: 1, id: '', route, template: page.template, regions: structuredCloneJson(page.seed), ...(page.title ? { title: page.title } : {}) };
  return { page: tree, parts };
}

const structuredCloneJson = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

let bootCache: { doc: Document; value: PageBootstrap | null } | null = null;
/** This document's page bootstrap, read once. */
export function readPageBootstrap(doc: Document | undefined = typeof document === 'undefined' ? undefined : document): PageBootstrap | null {
  if (!doc) return null;
  if (bootCache?.doc === doc) return bootCache.value;
  const value = parsePageBootstrap(doc.getElementById(PAGE_BOOTSTRAP_ID)?.textContent);
  // Only a found bootstrap is kept: one read before the element exists must not hide it.
  if (value) bootCache = { doc, value };
  return value;
}
export function resetPageBootstrap(): void { bootCache = null; }

/** The published content of a route (client navigation), or null for "use the seed". */
export async function fetchPageContent(route: string, fetchImpl: typeof fetch = fetch): Promise<PageContent | null> {
  try {
    const res = await fetchImpl(contentPathFor(route), { headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    const data = (await res.json()) as { v?: number; page?: PageTree; parts?: Record<string, PartTree> };
    if (data?.v !== 1 || !data.page || data.page.route !== route) return null;
    return { page: data.page, parts: data.parts ?? {} };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- context --

interface PageCtx {
  registry: BlocksRegistry;
  content: PageContent;
  edit: boolean;
  readOnly: boolean;
}
const Ctx = createContext<PageCtx | null>(null);

interface OwnerCtx { subject: Subject; parent: string | null; depth: number }
const Owner = createContext<OwnerCtx | null>(null);

/** The host the canvas agent reads in an edit session (CONTRACTS §6.1). */
export interface BlocksHost {
  v: 1;
  route: string;
  pageId: string;
  blocksSha: string;
  manifest: BlocksManifest;
  getContent(): PageContent;
  setContent(content: PageContent, opts?: { readOnly?: boolean }): void;
}

declare global {
  interface Window { __iluisaBlocks?: BlocksHost }
}

export interface PageProviderProps {
  registry: BlocksRegistry;
  route: string;
  /** The content to draw: the server render's, or a client navigation's. Absent: the bootstrap's, else the seed. */
  content?: PageContent | null;
  /** An edit session (the server render's `mode: 'edit'`). Absent: the bootstrap's flag. */
  edit?: boolean;
  children: ReactNode;
}

/** The current page's content and mode, for a page shell (title, SEO). */
export function usePageContent(): { content: PageContent; edit: boolean } | null {
  const c = useContext(Ctx);
  return c ? { content: c.content, edit: c.edit } : null;
}

export function PageProvider({ registry, route, content, edit, children }: PageProviderProps) {
  const boot = typeof document === 'undefined' ? null : readPageBootstrap();
  const fromBoot = boot && boot.page.route === route ? { page: boot.page, parts: boot.parts } : null;
  const initial = content ?? fromBoot ?? seedContent(registry, route) ?? { page: { v: 1 as const, id: '', route, template: '', regions: {} }, parts: {} };
  const isEdit = edit ?? (!!fromBoot && boot?.edit === true);

  const [session, setSession] = useState<{ content: PageContent; readOnly: boolean } | null>(null);
  // A new route or new content from the host page replaces an edit session's tree.
  const shown = session && session.content.page.route === route ? session.content : initial;
  const latest = useRef(shown);
  latest.current = shown;

  useEffect(() => {
    if (!isEdit || typeof window === 'undefined') return undefined;
    const host: BlocksHost = {
      v: 1, route, pageId: latest.current.page.id,
      blocksSha: registry.manifest.sha ?? '',
      manifest: registry.manifest,
      getContent: () => latest.current,
      setContent: (next, opts) => setSession({ content: next, readOnly: !!opts?.readOnly }),
    };
    window.__iluisaBlocks = host;
    window.dispatchEvent(new CustomEvent('iluisa:blocks:ready', { detail: host }));
    return () => { if (window.__iluisaBlocks === host) delete window.__iluisaBlocks; };
  }, [isEdit, route, registry]);

  useEffect(() => {
    if (isEdit && session && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('iluisa:blocks:rendered', { detail: { content: session.content } }));
    }
  }, [isEdit, session]);

  const value = useMemo<PageCtx>(() => ({ registry, content: shown, edit: isEdit, readOnly: !!session?.readOnly }), [registry, shown, isEdit, session?.readOnly]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// ---------------------------------------------------------------- regions --

const CONTENTS: CSSProperties = { display: 'contents' };
const EMPTY_STYLE: CSSProperties = { minHeight: 48 };

/**
 * A region of the page (`<Region name="main" />`) or of a part
 * (`<Region part="header" name="main" />`), drawn from the current content.
 */
export function Region({ name, part }: { name: string; part?: string }) {
  const c = useContext(Ctx);
  if (!c) throw new Error('Region must be inside a PageProvider');
  const tree = part ? c.content.parts[part] ?? seedPart(c.registry, part) : c.content.page;
  const subject: Subject = part ? { kind: 'part', key: part } : { kind: 'page', id: c.content.page.id };
  const schema = part ? c.registry.part(part)?.regions[name] : c.registry.page(c.content.page.route)?.regions[name];
  return <RegionList list={tree?.regions[name] ?? []} schema={schema} owner={{ subject, parent: null, depth: 1 }} name={name} />;
}

function seedPart(registry: BlocksRegistry, key: string): PartTree | undefined {
  const p = registry.part(key);
  return p ? { v: 1, id: '', key, regions: p.seed } : undefined;
}

function subjectKey(s: Subject) { return s.kind === 'page' ? `page:${s.id}` : `part:${s.key}`; }

function RegionList({ list, schema, owner, name }: { list: BlockNode[]; schema: RegionSchema | undefined; owner: OwnerCtx; name: string }) {
  const c = useContext(Ctx)!;
  let body: ReactNode = list.map((node) => <BlockView key={node.id} node={node} />);
  if (c.edit && list.length === 0) body = <div {...{ [EMPTY_ATTR]: '' }} style={EMPTY_STYLE} />;
  body = <Owner.Provider value={owner}>{body}</Owner.Provider>;
  if (schema?.level) body = <HeadingLevel value={schema.level}>{body}</HeadingLevel>;
  if (!c.edit) return body as JSX.Element;
  return <div {...{ [REGION_ATTR]: `${subjectKey(owner.subject)}/${owner.parent ?? '-'}/${name}` }} style={CONTENTS}>{body}</div>;
}

// ----------------------------------------------------------------- blocks --

function resolveValue(schema: PropSchema, raw: PropValue | undefined, manifest: BlocksManifest): unknown {
  let v: PropValue | undefined = raw;
  if (v !== undefined) v = checkValue(schema, v, '', manifest, []);
  if (v === undefined) v = schema.default as PropValue;
  switch (schema.kind) {
    case 'rich':
      return { __html: renderRich(String(v ?? ''), { marks: schema.marks, blocks: schema.blocks }) };
    case 'image':
      return v ? ({ ...(v as object), src: (v as { asset: string }).asset } as ResolvedImage) : null;
    case 'list':
      return ((v as ListItem[]) ?? []).map((it) => {
        const out: Record<string, unknown> = { id: it.id };
        for (const [k, fs] of Object.entries(schema.item)) out[k] = resolveValue(fs as ItemPropSchema, it[k], manifest);
        return out;
      });
    default:
      return v;
  }
}

const propAttrs = (name: string) => ({ [PROP_ATTR]: name }) as { [PROP_ATTR]: string };
const itemAttrs = (id: string) => ({ [ITEM_ATTR]: id }) as { [ITEM_ATTR]: string };

const BlockView = memo(function BlockView({ node }: { node: BlockNode }) {
  const c = useContext(Ctx)!;
  const owner = useContext(Owner)!;
  if (node.meta?.hidden) return null;
  const def = c.registry.block(node.type);
  const wrap = { [BLOCK_ATTR]: node.id, [TYPE_ATTR]: node.type };
  if (!def) {
    if (!c.edit) return null;
    return <div {...wrap} {...{ [MISSING_ATTR]: '' }} style={MISSING_STYLE}>Not in the current build</div>;
  }
  const props: Record<string, unknown> = {};
  for (const [k, schema] of Object.entries(def.schema.props)) props[k] = resolveValue(schema, node.props[k], c.registry.manifest);
  for (const [k, rs] of Object.entries(def.schema.regions ?? {})) {
    props[k] = <RegionList list={node.regions?.[k] ?? []} schema={rs} owner={{ subject: owner.subject, parent: node.id, depth: owner.depth + 1 }} name={k} />;
  }
  const ctx: BlockContext = { id: node.id, type: def.type, edit: c.edit, prop: propAttrs, item: itemAttrs };
  return <div {...wrap} style={CONTENTS}>{def.render(props as never, ctx)}</div>;
}, (a, b) => a.node === b.node || canonicalJson(a.node) === canonicalJson(b.node));

const MISSING_STYLE: CSSProperties = {
  padding: 16, margin: '8px 0', border: '1px dashed currentColor', opacity: 0.6, fontSize: 14, textAlign: 'center',
};
