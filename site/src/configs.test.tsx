// @vitest-environment jsdom
/**
 * Try it copies what it shows. For every config and every setting (the
 * defaults, then each control moved once), the generated snippet is
 * compiled and rendered, and the props it passes to the component are
 * compared with the props the preview passes. A prop the snippet leaves out
 * must be the component's own default; every data literal it prints must be
 * the one the preview draws.
 */
import * as React from 'react';
import * as ReactJsx from 'react/jsx-runtime';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import ts from 'typescript';
import api from '@iluisa/strata/kit/docs/api.generated.json';

/** Every call to a kit component, by export name, with its props. */
const calls: { name: string; props: Record<string, unknown> }[] = [];

/** Wraps each component export of a kit entry so its calls are recorded. */
const { record } = vi.hoisted(() => ({
  record: async (mod: Record<string, unknown>) => {
    const R = await import('react');
    const out: Record<string, unknown> = { ...mod };
    const FORWARD = Symbol.for('react.forward_ref');
    const MEMO = Symbol.for('react.memo');
    for (const [name, comp] of Object.entries(mod)) {
      if (!/^[A-Z][a-z]/.test(name)) continue;
      const kind = (comp as { $$typeof?: symbol } | null)?.$$typeof;
      if (typeof comp !== 'function' && kind !== FORWARD && kind !== MEMO) continue;
      if (typeof comp === 'function' && /^class\s/.test(Function.prototype.toString.call(comp))) continue;
      const Wrapped = R.forwardRef((props: Record<string, unknown>, ref) => {
        calls.push({ name, props });
        return R.createElement(comp as React.ElementType, ref ? { ...props, ref } : props);
      });
      Wrapped.displayName = name;
      // Static members (Toast.region, …) carry over; React's own fields stay the wrapper's.
      for (const [k, v] of Object.entries(comp as object)) if (!['$$typeof', 'render', 'type', 'compare', 'displayName'].includes(k)) (Wrapped as unknown as Record<string, unknown>)[k] = v;
      out[name] = Wrapped;
    }
    return out;
  },
}));

vi.mock('@iluisa/strata/kit', async (importOriginal) => record(await importOriginal<Record<string, unknown>>()));
vi.mock('@iluisa/strata/kit/datetime', async (importOriginal) => record(await importOriginal<Record<string, unknown>>()));

const kit = await import('@iluisa/strata/kit');
const datetime = await import('@iluisa/strata/kit/datetime');
const { CONFIGS } = await import('./configs');
const { defaultsOf, componentDefaultOf, effectiveValues, snippetCode } = await import('./configs/codegen');
type ConfiguratorConfig = import('./configs/types').ConfiguratorConfig;
type PropValues = import('./configs/types').PropValues;

const API = api as unknown as Record<string, { props: { name: string; default?: string }[] }>;

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
});

function settings(config: ConfiguratorConfig): PropValues[] {
  const base = defaultsOf(config);
  const out: PropValues[] = [base];
  for (const c of config.controls) {
    let v: string | boolean;
    if (c.kind === 'boolean') v = !c.default;
    else if (c.kind === 'enum') v = c.options.find((o) => o !== c.default) ?? c.default;
    else v = c.default ? `${c.default} changed` : 'Changed';
    const next = { ...base, [c.name]: v };
    if (c.shownWhen) next[c.shownWhen] = true;
    out.push(next);
  }
  return out;
}

/** A value as comparable data: functions are equal to each other; elements by type name and props. */
function ser(x: unknown): unknown {
  if (typeof x === 'function') return '[fn]';
  if (Array.isArray(x)) return x.map(ser);
  if (React.isValidElement(x)) {
    const t = x.type as string | { displayName?: string; name?: string };
    // On a nested element, `false` is the absent boolean attribute.
    const props = Object.fromEntries(Object.entries(x.props as Record<string, unknown>).filter(([, v]) => v !== false));
    return { type: typeof t === 'string' ? t : t.displayName ?? t.name ?? '?', props: ser(props) };
  }
  if (x && typeof x === 'object') {
    return Object.fromEntries(Object.keys(x).sort().filter((k) => (x as Record<string, unknown>)[k] !== undefined).map((k) => [k, ser((x as Record<string, unknown>)[k])]));
  }
  return x;
}

/** The props that change the render: undefined, and a value equal to the component's own default, dropped. */
function meaningful(tag: string, props: Record<string, unknown>): unknown {
  const defs = new Map((API[tag]?.props ?? []).map((p) => [p.name, p.default]));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) {
    // className is the demo stage's layout (a width for the preview pane) and
    // `as` keeps a demo's heading out of the site's own outline (T-20); neither
    // changes how the component looks.
    if (v === undefined || k === 'ref' || k === 'className' || k === 'as') continue;
    const d = defs.get(k);
    const parsed = d === undefined ? undefined : d === 'true' ? true : d === 'false' ? false : /^-?\d+(\.\d+)?$/.test(d) ? Number(d) : d.replace(/^(['"`])(.*)\1$/, '$2');
    if (v === parsed) continue;
    if (v === false && d === undefined) continue;
    out[k] = v;
  }
  return ser(out);
}

const MODULES: Record<string, unknown> = { react: React, 'react/jsx-runtime': ReactJsx, '@iluisa/strata/kit': kit, '@iluisa/strata/kit/datetime': datetime };

/** Compile a snippet and return its component. */
function load(snippet: string): React.ComponentType {
  const [imports, ...rest] = snippet.split('\n\n');
  const body = rest.join('\n\n').trim();
  const isModule = /^(export |function |const |import |type |interface )/m.test(body.split('\n')[0]);
  const text = isModule ? snippet : `${imports}\nexport default function Snippet() {\n  return (\n    <>\n${body}\n    </>\n  );\n}\n`;
  const js = ts.transpileModule(text, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  const exports: Record<string, unknown> = {};
  const req = (id: string) => {
    if (!(id in MODULES)) throw new Error(`snippet imports ${id}`);
    return MODULES[id];
  };
  new Function('require', 'exports', 'module', js)(req, exports, { exports });
  const fn = (exports.default ?? Object.values(exports).find((v) => typeof v === 'function')) as React.ComponentType | undefined;
  if (!fn) throw new Error(`snippet exports no component:\n${text}`);
  return fn;
}

const propsOf = (tag: string, node: React.ReactNode) => {
  calls.length = 0;
  render(<kit.KitProvider value={kit.KIT_DEFAULTS}>{node}</kit.KitProvider>);
  const own = calls.filter((c) => c.name === tag);
  cleanup();
  return own.map((c) => meaningful(tag, c.props));
};

describe('Try it: the snippet renders what the preview shows', () => {
  it.each(CONFIGS.map((c) => [c.slug, c] as const))('%s', (_slug, config) => {
    for (const values of settings(config)) {
      const eff = effectiveValues(config, values);
      const snippet = snippetCode(config, values);
      const preview = propsOf(config.tag, <>{config.render(eff)}</>);
      const Snippet = load(snippet);
      const fromCode = propsOf(config.tag, <Snippet />);
      expect(preview.length, `${config.slug}: the preview renders ${config.tag}`).toBeGreaterThan(0);
      expect(fromCode, `${config.slug} ${JSON.stringify(values)}\n${snippet}`).toEqual(preview);
    }
  });
});

describe('Try it: the code is the smallest real call', () => {
  it.each(CONFIGS.map((c) => [c.slug, c] as const))('%s leaves out only the component default', (_slug, config) => {
    for (const c of config.controls) {
      if (c.inCode === false || c.kind === 'text') continue;
      const def = componentDefaultOf(config, c);
      // A control whose start value is not the component's default must write it.
      if (c.default !== def && c.default !== '(none)') {
        expect(snippetCode(config, defaultsOf(config)), `${config.slug}.${c.name}`).toMatch(new RegExp(`\\b${c.name}=|\\b${c.name}[\\s/>]`));
      }
    }
  });
});

/** Every opening tag in a snippet with its attribute names. */
function openingTags(code: string): { tag: string; attrs: string[] }[] {
  const out: { tag: string; attrs: string[] }[] = [];
  const re = /<([A-Z][\w.]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code))) {
    let i = m.index + m[0].length;
    let depth = 0;
    let q: string | null = null;
    for (; i < code.length; i++) {
      const ch = code[i];
      if (q) { if (ch === q) q = null; continue; }
      if ((ch === '"' || ch === "'") && depth === 0) { q = ch; continue; }
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
      else if (ch === '>' && depth === 0) break;
    }
    let body = code.slice(m.index + m[0].length, i).replace(/\/$/, '');
    let prev;
    do { prev = body; body = body.replace(/\{[^{}]*\}/g, '()'); } while (body !== prev);
    body = body.replace(/"[^"]*"/g, '""');
    out.push({ tag: m[1], attrs: [...body.matchAll(/([A-Za-z][\w-]*)(?==|\s|$)/g)].map((x) => x[1]) });
  }
  return out;
}

describe('Try it never teaches a bare disabled (T-36)', () => {
  it.each(CONFIGS.map((c) => [c.slug, c] as const))('%s', (_slug, config) => {
    for (const values of settings(config)) {
      for (const t of openingTags(snippetCode(config, values))) {
        if (!t.attrs.includes('disabled')) continue;
        expect(t.attrs.some((a) => a === 'disabledReason' || a === 'help'), `${config.slug}: <${t.tag} disabled> without its reason`).toBe(true);
      }
    }
  });
});

describe('Try it copies a page whose heading is its h1', () => {
  it('a PageShell snippet, copied into an app, renders exactly one h1', () => {
    const config = CONFIGS.find((c) => c.slug === 'page-shell')!;
    const Snippet = load(snippetCode(config, defaultsOf(config)));
    const { container } = render(<Snippet />);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    cleanup();
  });
});
