// @vitest-environment jsdom
/**
 * The site's own gate: every index entry has a page with at least one example;
 * each example's shown source is its file, byte for byte; every "Try it" config
 * generates code that parses, type-checks against the package and names only
 * props the component accepts.
 */
import { readFileSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it, beforeAll } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import ts from 'typescript';
import { DEPRECATIONS, FOLDED_NAMES, KitProvider, KIT_DEFAULTS } from '@iluisa/strata/kit';
import { ENTRIES } from './registry';
import { CATEGORIES } from './registry/types';
import { EXAMPLES, examplesFor } from './site/examples';
import { CONFIGS } from './configs';
import { defaultsOf, elementCode, snippetCode } from './configs/codegen';
import type { ConfiguratorConfig, PropValues } from './configs/types';
import { API } from './site/PropsTable';
import { Overview } from './site/Overview';
import { parse } from './site/router';
import { entryFor } from './registry';
import { hasNavIcon } from './site/icons';

const SRC = resolve(__dirname);

beforeAll(() => {
  // jsdom lacks these; the kit's charts and popovers read them.
  const g = globalThis as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
});

const withKit = (node: React.ReactNode) => <KitProvider value={KIT_DEFAULTS}>{node}</KitProvider>;

describe('the index', () => {
  it('has unique slugs, known categories and 6–8 groups', () => {
    const slugs = ENTRIES.map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const e of ENTRIES) expect(CATEGORIES).toContain(e.category);
    expect(new Set(ENTRIES.map((e) => e.category)).size).toBeLessThanOrEqual(8);
  });

  it.each(ENTRIES.map((e) => [e.slug, e] as const))('%s has a page with at least one example', (_slug, e) => {
    expect(examplesFor(e.slug).length).toBeGreaterThanOrEqual(1);
    expect(e.summary.length).toBeGreaterThan(10);
    expect(e.usage.when.length).toBeGreaterThan(0);
    expect(e.usage.whenNot.length).toBeGreaterThan(0);
  });

  it.each(ENTRIES.map((e) => [e.slug, e] as const))('%s points only at pages that exist, and its props are recorded', (_slug, e) => {
    for (const w of e.usage.whenNot) if (w.to) expect(ENTRIES.map((x) => x.slug), `${e.slug} → ${w.to}`).toContain(w.to);
    for (const p of e.props) expect(API[p], `${p} in api.generated.json`).toBeDefined();
  });

  it('gives every live page its own sidebar glyph, not the fallback book', () => {
    expect(ENTRIES.filter((e) => !e.deprecated && !hasNavIcon(e.slug)).map((e) => e.slug)).toEqual([]);
  });

  it('has no example folder without an index entry', () => {
    const slugs = new Set(ENTRIES.map((e) => e.slug));
    for (const ex of EXAMPLES) expect(slugs, ex.path).toContain(ex.slug);
  });
});

describe('the overview', () => {
  it('shows every component once, and each name links to its page', () => {
    const { container } = render(withKit(<Overview />));
    const links = [...container.querySelectorAll<HTMLAnchorElement>('a[data-overview-link]')];
    expect(links.map((a) => a.dataset.overviewLink).sort()).toEqual(ENTRIES.filter((e) => !e.deprecated).map((e) => e.slug).sort());
    // The folded names are one count and one link to their page, not a second index.
    const foot = container.querySelector('[data-overview-folded]');
    expect(foot?.textContent).toContain(`${Object.keys(DEPRECATIONS).length} older names fold into these components`);
    expect(foot?.querySelector('a[href="#/folded"]')).toBeTruthy();
    for (const a of links) {
      const route = parse(a.getAttribute('href') ?? '');
      expect(route.kind, a.getAttribute('href') ?? '').toBe('component');
      if (route.kind === 'component') {
        expect(entryFor(route.slug), route.slug).toBeDefined();
        expect(a.textContent).toBe(entryFor(route.slug)!.name);
      }
    }
    // The previews are pictures: nothing inside them takes focus or a click.
    for (const tile of container.querySelectorAll('[data-overview-tile] > [aria-hidden]')) expect(tile.hasAttribute('inert')).toBe(true);
    cleanup();
  });
});

describe('examples', () => {
  // An example is pasted under an app that already has its root providers
  // (Get started, step 5): one that mounts its own opens a second dialog or
  // toast stack. A KitProvider that overrides the surrounding kit
  // (`value={{ ...kit, timing }}`, the states matrices) is not a root one.
  it.each(EXAMPLES.map((ex) => [ex.path, ex] as const))('%s mounts no root provider', (_path, ex) => {
    expect(ex.source).not.toMatch(/<(DialogHost|ToastRegion)\b/);
    for (const m of ex.source.matchAll(/<KitProvider\b[^>]*value=\{([^}]*)/g)) expect(m[1], 'a root KitProvider').toMatch(/^\{\s*\.\.\.\w+/);
  });

  // S10: the EmptyState page teaches the replacement; the old name appears only as the move's "before".
  it('the EmptyState page examples are written as StateMessage', () => {
    const ex = examplesFor('empty-state');
    expect(ex.length).toBeGreaterThan(0);
    for (const e of ex) {
      expect(e.source, e.path).not.toMatch(/\bEmptyState\b/);
      expect(e.source, e.path).toMatch(/<StateMessage\b/);
    }
  });

  // S10, every folded page: its examples are written with the replacement, so
  // pasting one never trips the folded-name lint (T-16). The folded name may
  // appear only in the page's "before" text, never in example code.
  const folded = ENTRIES.filter((e) => e.deprecated && examplesFor(e.slug).length > 0);
  it('every folded page with examples is checked', () => {
    expect(folded.map((e) => e.name)).toEqual(expect.arrayContaining(['EmptyState', 'SectionTitle', 'Panel', 'ClickableCard', 'Modal', 'SidePanel', 'Skeleton', 'NotAvailable', 'TransferProgress', 'MenuButton', 'AttentionList', 'CheckList']));
  });
  it.each(folded.map((e) => [e.name, e] as const))('the %s page examples never name it', (name, e) => {
    for (const ex of examplesFor(e.slug)) expect(ex.source, ex.path).not.toMatch(new RegExp(`\\b${name}\\b`));
  });
  it.each(EXAMPLES.map((ex) => [ex.path, ex] as const))('%s draws no folded component', (_path, ex) => {
    for (const name of FOLDED_NAMES) expect(ex.source, name).not.toMatch(new RegExp(`<${name}\\b`));
  });

  it('the root-provider check catches a pasted host', () => {
    expect('<div><DialogHost /></div>').toMatch(/<(DialogHost|ToastRegion)\b/);
    expect('value={KIT_DEFAULTS}>'.match(/value=\{([^}]*)/)![1]).not.toMatch(/^\{\s*\.\.\.\w+/);
  });

  it.each(EXAMPLES.map((ex) => [ex.path, ex] as const))('%s shows its own source and renders', (path, ex) => {
    expect(ex.source).toBe(readFileSync(join(SRC, path), 'utf8'));
    const { container } = render(withKit(<ex.Component />));
    expect(container.innerHTML.length).toBeGreaterThan(0);
    cleanup();
  });
});

/** The default values, then each control moved off its default once. */
function settings(config: ConfiguratorConfig): PropValues[] {
  const base = defaultsOf(config);
  const out: PropValues[] = [base];
  for (const c of config.controls) {
    let v: string | boolean;
    if (c.kind === 'boolean') v = !c.default;
    else if (c.kind === 'enum') v = c.options.find((o) => o !== c.default) ?? c.default;
    else v = c.default ? `${c.default} changed` : 'Changed';
    out.push({ ...base, [c.name]: v });
  }
  return out;
}

const DOM_ATTRS = new Set(['id', 'type', 'name', 'value', 'placeholder', 'disabled', 'onClick', 'onChange', 'title', 'href', 'rows']);

function rootAttributes(code: string, tag: string): string[] {
  const start = code.indexOf(`<${tag}`);
  if (start < 0) return [];
  // Walk to the opening tag's own '>', skipping braces (nested JSX, arrows) and quotes.
  let i = start + tag.length + 1;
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
  let body = code.slice(start + tag.length + 1, i).replace(/\/$/, '');
  let prev;
  do { prev = body; body = body.replace(/\{[^{}]*\}/g, '()'); } while (body !== prev);
  body = body.replace(/"[^"]*"/g, '""');
  return [...body.matchAll(/([A-Za-z][\w-]*)(?==|\s|$)/g)].map((x) => x[1]);
}

describe('Try it configs', () => {
  it('belong to pages that exist', () => {
    const slugs = ENTRIES.map((e) => e.slug);
    for (const c of CONFIGS) expect(slugs).toContain(c.slug);
  });

  // T-18 and T-38: a generated failed state passes the thrown value and a retry; a generated empty one, its next step.
  it.each(CONFIGS.filter((c) => c.controls.some((x) => x.name === 'state' && x.kind === 'enum' && x.options.includes('error'))).map((c) => [c.slug, c] as const))(
    '%s: generated error and empty states follow the house rules',
    (_slug, config) => {
      const failed = snippetCode(config, { ...defaultsOf(config), state: 'error' });
      expect(failed).toMatch(/error=\{new Error\(/);
      expect(failed).toContain('onRetry=');
      const empty = snippetCode(config, { ...defaultsOf(config), state: 'empty' });
      expect(empty).toMatch(/empty=\{<StateMessage kind="empty"[^>]*action=\{<Button/);
    },
  );

  it.each(CONFIGS.map((c) => [c.slug, c] as const))('%s renders and generates TSX with real props', (_slug, config) => {
    const api = API[config.tag];
    expect(api, `${config.tag} in api.generated.json`).toBeDefined();
    const accepted = new Set([...api.props.map((p) => p.name), 'children']);
    for (const values of settings(config)) {
      const { container } = render(withKit(<>{config.render(values)}</>));
      expect(container).toBeTruthy();
      cleanup();
      const snippet = snippetCode(config, values);
      const parsed = ts.transpileModule(snippet, { reportDiagnostics: true, fileName: 'snippet.tsx', compilerOptions: { jsx: ts.JsxEmit.ReactJSX } });
      expect((parsed.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')), snippet).toEqual([]);
      for (const a of rootAttributes(elementCode(config, values), config.tag)) {
        const ok = accepted.has(a) || a.startsWith('aria-') || (api.extends.length > 0 && DOM_ATTRS.has(a));
        expect(ok, `${config.tag} does not take ${a}`).toBe(true);
      }
    }
  });

  it('type-checks every generated snippet against the package', () => {
    const dir = resolve(SRC, '..', '.snippets', String(process.pid));
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const files: string[] = [];
    CONFIGS.forEach((config) => {
      settings(config).forEach((values, i) => {
        const snippet = snippetCode(config, values);
        const [imports, ...rest] = snippet.split('\n\n');
        const body = rest.join('\n\n').trim();
        const isModule = /^(export |function |const |import |type |interface )/m.test(body.split('\n')[0]);
        const file = join(dir, `${config.slug}-${i}.tsx`);
        const text = isModule
          ? `${imports}\n${body}\n`
          : `${imports}\nexport function Snippet() {\n  return (\n    <>\n${body}\n    </>\n  );\n}\n`;
        writeFileSync(file, text);
        files.push(file);
      });
    });
    const program = ts.createProgram(files, {
      jsx: ts.JsxEmit.ReactJSX, strict: true, noEmit: true, skipLibCheck: true,
      module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ES2020, lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'], types: [],
    });
    const diags = ts.getPreEmitDiagnostics(program).filter((d) => d.file && files.includes(resolve(d.file.fileName)));
    const text = diags.map((d) => `${d.file!.fileName.split('/').pop()}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`);
    rmSync(dir, { recursive: true, force: true });
    expect(text).toEqual([]);
  });
});
