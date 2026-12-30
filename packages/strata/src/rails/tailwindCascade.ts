/**
 * The one Tailwind cascade helper for tests.
 *
 * A layout claim is proven by the cascade, not by a class string. `tailwindFor`
 * generates the project's real Tailwind 3.4 utilities for the rendered markup
 * (no preflight); `resolvedValue` resolves one property on one element the way
 * the browser does: media at a viewport width, then `!important`, then
 * selector specificity, then source order.
 *
 * Matching: jsdom's selector engine rejects some escaped class names Tailwind
 * emits (`.\[details\[open\]\>summary_\&\]\:rotate-90`), so every class in a
 * selector is rewritten to `[class~="<decoded name>"]` first. Both CSS escape
 * forms are decoded: single-character (`\:` in `sm:grid`) and hex (`\2c ` for
 * the comma in `minmax(0,1fr)`). A rule for a pseudo-element (`::after`,
 * `::placeholder`) styles the pseudo-element, not the element, so it never
 * matches; pseudo-classes (`:hover`, `:focus-visible`) are left to jsdom, so a
 * hover rule does not apply at rest. The package's own tests prove each of
 * these, including that an assertion fails when the class is gone.
 */
/**
 * One selector of one rule. `layer` is the rank of its cascade layer (higher
 * is later; `strataCascadeFor` sets it); a rule without one is unlayered and
 * outranks every layer (for `!important`, the reverse).
 */
export type Rule = { selector: string; media: string | null; decls: { prop: string; value: string; important: boolean }[]; order: number; layer?: number };

/**
 * Tailwind's rules for `html` (usually `document.body.innerHTML`).
 * `config` is the consumer's Tailwind config path (default
 * `<cwd>/tailwind.config.js`, your project root when vitest runs).
 */
export async function tailwindFor(html: string, config: string = 'tailwind.config.js'): Promise<Rule[]> {
  // The consumer's config, through Tailwind's own loader (jiti): the config may be ESM, CommonJS or a mix
  // (`export default` with `require(...)`), and this module may run under Node itself (a vitest dependency),
  // where a plain `import()` of such a file throws.
  const { resolve } = await import('node:path');
  const [{ default: postcss }, { default: tailwind }, { default: loadConfig }] = await Promise.all([
    import('postcss'), import('tailwindcss'), import('tailwindcss/loadConfig.js'),
  ]);
  const cfg = (loadConfig as unknown as (path: string) => Record<string, unknown> & { corePlugins?: Record<string, boolean> })(resolve(process.cwd(), config));
  // Tailwind scans source text; serialised HTML escapes `&` in attributes (`[&>svg]:…`), so it is decoded first.
  const raw = html.replace(/&amp;/g, '&');
  const out = await postcss([tailwind({ ...cfg, content: [{ raw, extension: 'html' }], corePlugins: { ...(cfg.corePlugins ?? {}), preflight: false } } as never)])
    .process('@tailwind utilities;', { from: undefined });
  const rules: Rule[] = [];
  let order = 0;
  out.root.walkRules((r) => {
    const parent = r.parent as { type?: string; name?: string; params?: string } | undefined;
    const media = parent?.type === 'atrule' && parent.name === 'media' ? parent.params ?? null : null;
    const decls: Rule['decls'] = [];
    r.walkDecls((d) => { decls.push({ prop: d.prop, value: d.value, important: d.important }); });
    for (const sel of r.selectors) rules.push({ selector: sel, media, decls, order: order++ });
  });
  return rules;
}

/** Whether a Tailwind screen query applies at `width` px (`min-width`, and `max-*` as `not all and (min-width)`). Other media (`prefers-reduced-motion`, `print`) never apply. */
export function mediaMatches(media: string | null, width: number): boolean {
  if (!media) return true;
  const min = /min-width:\s*(\d+)px/.exec(media);
  if (!min) return false;
  const ok = width >= Number(min[1]);
  return /^not all and/.test(media.trim()) ? !ok : ok;
}

/** One class token in a selector, escapes included: `\2c ` (hex, optional trailing space), `\:` (single character), or a plain name character. */
const CLASS = /\.((?:\\[0-9a-fA-F]{1,6}\s?|\\[^0-9a-fA-F]|[\w-])+)/g;

export function decodeClass(name: string): string {
  return name
    .replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_m, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\\(.)/g, '$1');
}

/** `el.matches(selector)` with classes rewritten to `[class~="…"]`. */
export function safeMatches(el: Element, selector: string): boolean {
  if (/::[\w-]+/.test(selector)) return false;
  const plain = selector.replace(CLASS, (_, name: string) => `[class~="${decodeClass(name).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`);
  try { return el.matches(plain); } catch { return false; }
}

/** Split at top-level commas (not inside brackets, parentheses or an escape). */
function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\') { cur += s.slice(i, i + 2); i++; continue; }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}

/**
 * [ids, classes + attributes + pseudo-classes, types + pseudo-elements], per
 * Selectors 4: `:where()` counts nothing; `:is()`, `:not()` and `:has()`
 * count their most specific argument.
 */
export function specificity(selector: string): [number, number, number] {
  let a = 0;
  let b = 0;
  let c = 0;
  let rest = '';
  const sel = selector;
  for (let i = 0; i < sel.length;) {
    const ch = sel[i];
    if (ch === '\\') { rest += sel.slice(i, i + 2); i += 2; continue; }
    if (ch === '[') {
      let j = i + 1;
      let q = '';
      for (; j < sel.length; j++) {
        const x = sel[j];
        if (x === '\\') { j++; continue; }
        if (q) { if (x === q) q = ''; } else if (x === '"' || x === "'") q = x;
        else if (x === ']') break;
      }
      b++;
      rest += ' ';
      i = j + 1;
      continue;
    }
    if (ch === ':') {
      const m = /^::?(-?[\w-]+)/.exec(sel.slice(i));
      if (!m) { rest += ch; i++; continue; }
      let j = i + m[0].length;
      let arg: string | null = null;
      if (sel[j] === '(') {
        let depth = 0;
        let k = j;
        for (; k < sel.length; k++) {
          const x = sel[k];
          if (x === '\\') { k++; continue; }
          if (x === '(') depth++;
          else if (x === ')') { depth--; if (depth === 0) break; }
        }
        arg = sel.slice(j + 1, k);
        j = k + 1;
      }
      const name = m[1].toLowerCase();
      if (sel[i + 1] === ':') c++;
      else if (name === 'where') { /* zero */ } else if (/^(is|not|has|matches|-webkit-any)$/.test(name) && arg != null) {
        const best = splitTop(arg).map(specificity).reduce((x, y) => (y[0] - x[0] || y[1] - x[1] || y[2] - x[2]) > 0 ? y : x, [0, 0, 0] as [number, number, number]);
        a += best[0]; b += best[1]; c += best[2];
      } else b++;
      rest += ' ';
      i = j;
      continue;
    }
    rest += ch;
    i++;
  }
  const noClass = rest.replace(CLASS, () => { b++; return ' '; });
  a += (noClass.match(/#[\w-]+/g) ?? []).length;
  c += (noClass.replace(/#[\w-]+/g, ' ').match(/(^|[\s>~+])[a-z][\w-]*/gi) ?? []).length;
  return [a, b, c];
}

/**
 * The value of `prop` that wins on `el` at viewport `width`, or `null` when no
 * rule sets it: `!important` first, then the cascade layer (an unlayered rule
 * outranks every layer; for `!important` an earlier layer wins and unlayered
 * comes last), then specificity, then source order.
 */
export function resolvedValue(rules: Rule[], el: Element, prop: string, width: number): string | null {
  let best: { imp: number; layer: number; spec: [number, number, number]; order: number; value: string } | null = null;
  for (const r of rules) {
    if (!mediaMatches(r.media, width) || !safeMatches(el, r.selector)) continue;
    for (const d of r.decls) {
      if (d.prop !== prop) continue;
      const imp = d.important ? 1 : 0;
      const layer = r.layer === undefined ? (imp ? -Infinity : Infinity) : (imp ? -r.layer : r.layer);
      const cand = { imp, layer, spec: specificity(r.selector), order: r.order, value: d.value };
      const diff = !best ? 1 : (cand.imp - best.imp || (cand.layer === best.layer ? 0 : cand.layer > best.layer ? 1 : -1)
        || cand.spec[0] - best.spec[0] || cand.spec[1] - best.spec[1] || cand.spec[2] - best.spec[2] || cand.order - best.order);
      if (diff > 0) best = cand;
    }
  }
  return best?.value ?? null;
}

/** `resolvedValue` as px (rem × 16, simple `calc`); 0 when unset. Throws on a value it cannot evaluate. */
export function resolvedPx(rules: Rule[], el: Element, prop: string, width: number): number {
  const v = resolvedValue(rules, el, prop, width);
  if (v == null) return 0;
  const expr = v.replace(/var\(--tw-space-[xy]-reverse\)/g, '0').replace(/calc/g, '').replace(/(-?[\d.]+)rem/g, '($1*16)').replace(/(-?[\d.]+)px/g, '$1');
  if (!/^[\d\s.+\-*/()]+$/.test(expr)) throw new Error(`unparsed ${prop}: ${v}`);
  return Number(new Function(`return (${expr});`)()) + 0;
}

/** Every declared value of `prop` from rules without media whose selector matches `el`, in source order. */
export function matching(rules: Rule[], el: Element, prop: string): string[] {
  return rules.filter((r) => !r.media && safeMatches(el, r.selector))
    .flatMap((r) => r.decls.filter((d) => d.prop === prop).map((d) => d.value));
}
