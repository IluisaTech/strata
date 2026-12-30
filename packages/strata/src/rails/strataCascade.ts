/**
 * The cascade helper for the compiled stylesheet (`@iluisa/strata/styles.css`).
 *
 * `strataCascadeFor(html)` is `tailwindFor`'s contract without Tailwind: the
 * rules of the kit's shipped sheet that can match the rendered markup, each
 * with its cascade layer. Resolve them with `resolvedValue` / `resolvedPx`
 * from the same module set; a rule's `layer` is ranked before its
 * specificity, as the browser does.
 *
 * To prove that your own class outranks the kit (the caller wins), put your
 * rules after the kit's: a rule without a `layer` is unlayered and beats
 * every `strata.*` layer, whatever its specificity.
 *
 *   const rules = [...await strataCascadeFor(document.body.innerHTML), ...await tailwindFor(document.body.innerHTML)];
 *   expect(resolvedValue(rules, el, 'width', 1280)).toBe('100%');
 */
import type { Rule } from './tailwindCascade';
import { decodeClass } from './tailwindCascade';

export interface StrataCascadeOptions {
  /** A stylesheet path to read instead of the package's `dist/css/styles.css`. */
  css?: string;
}

const CLASS = /\.((?:\\[0-9a-fA-F]{1,6}\s?|\\[^0-9a-fA-F]|[\w-])+)/g;

type Node = { type: string; name?: string; params?: string; parent?: Node; selectors?: string[]; nodes?: Node[] };

/**
 * Every style rule of `css` as a `Rule`, with `layer` set to the rank of its
 * cascade layer (declaration order; nested names flattened to `a.b`, ranked
 * by first appearance) or left out for an unlayered rule. Rules inside
 * `@keyframes` are skipped; `@supports` is taken as supported.
 */
export async function rulesFromCss(css: string): Promise<Rule[]> {
  const { default: postcss } = await import('postcss');
  const root = postcss.parse(css);
  const order: string[] = [];
  const rank = (name: string) => {
    if (!order.includes(name)) order.push(name);
    return order.indexOf(name);
  };
  const layerName = (n: Node | undefined): string | null => {
    const names: string[] = [];
    for (let p = n?.parent; p && p.type !== 'root'; p = p.parent) {
      if (p.type === 'atrule' && p.name === 'layer') names.unshift((p.params ?? '').trim());
    }
    return names.length ? names.join('.') : null;
  };
  // `@layer a, b;` statements fix the order before any block does.
  root.walkAtRules('layer', (at) => {
    if (at.nodes) return;
    const prefix = layerName(at as unknown as Node);
    for (const n of (at.params ?? '').split(',')) rank(prefix ? `${prefix}.${n.trim()}` : n.trim());
  });
  const rules: Rule[] = [];
  let i = 0;
  root.walkRules((r) => {
    const node = r as unknown as Node;
    let media: string | null = null;
    for (let p = node.parent; p && p.type !== 'root'; p = p.parent) {
      if (p.type === 'atrule' && /keyframes$/.test(p.name ?? '')) return;
      if (p.type === 'atrule' && p.name === 'media') media = media ? `${p.params} and ${media}` : (p.params ?? null);
    }
    const name = layerName(node);
    const layer = name == null ? undefined : rank(name);
    const decls: Rule['decls'] = [];
    r.each((d) => { if (d.type === 'decl') decls.push({ prop: d.prop, value: d.value, important: d.important }); });
    if (!decls.length) return;
    for (const sel of r.selectors) rules.push({ selector: sel, media, decls, order: i++, ...(layer === undefined ? {} : { layer }) });
  });
  return rules;
}

/**
 * The classes an element must carry for `selector` to match anywhere in the
 * markup: those outside `:not()`/`:is()`/`:where()`/`:has()`, and not `dark`
 * (set on `<html>`, outside a body's markup).
 */
function required(selector: string): string[] {
  let s = selector;
  for (let prev = ''; prev !== s;) { prev = s; s = s.replace(/:(?:not|is|where|has)\((?:[^()\\]|\\.)*\)/g, ' '); }
  return [...s.matchAll(CLASS)].map((m) => decodeClass(m[1])).filter((c) => c !== 'dark');
}

let cached: { path: string; rules: Promise<Rule[]> } | null = null;

/** The package's compiled sheet: `@iluisa/strata/styles.css`, resolved from this module. */
async function sheetPath(): Promise<string> {
  const { createRequire } = await import('node:module');
  return createRequire(import.meta.url).resolve('@iluisa/strata/styles.css');
}

/**
 * The kit's rules for `html` (usually `document.body.innerHTML`): every rule
 * of the compiled sheet whose selector names only classes the markup uses
 * (or no class at all). The sheet is read once per process.
 */
export async function strataCascadeFor(html: string, opts: StrataCascadeOptions = {}): Promise<Rule[]> {
  const path = opts.css ?? await sheetPath();
  if (!cached || cached.path !== path) {
    const { readFileSync } = await import('node:fs');
    cached = { path, rules: rulesFromCss(readFileSync(path, 'utf8')) };
  }
  const rules = await cached.rules;
  const used = new Set<string>();
  for (const m of html.replace(/&amp;/g, '&').matchAll(/\bclass="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (c) used.add(c);
  return rules.filter((r) => required(r.selector).every((c) => used.has(c)));
}
