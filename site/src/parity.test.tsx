// @vitest-environment jsdom
/**
 * The parity matrix (`parity/axes.ts`, drawn by `parity/ParityPage.tsx` in builds made with `VITE_STRATA_PARITY=1`)
 * covers what it says it covers, so `verify:pixels` sees every variant a kit styling change can move:
 *
 *  - every literal-union or boolean prop of each listed component (from `api.generated.json`, named types resolved
 *    from the kit's declarations) is an axis with every value its type allows, or skipped with a reason;
 *  - every axis value is drawn: rendering the route, and opening each of its popup triggers in turn, calls the
 *    component with that value at least once (a value equal to the prop's default also counts when the prop is
 *    left out).
 */
import * as React from 'react';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import api from '@iluisa/strata/kit/docs/api.generated.json';
import { PARITY } from '../parity/axes';

const calls: { name: string; props: Record<string, unknown> }[] = [];

vi.mock('@iluisa/strata/kit', async (importOriginal) => {
  const R = await import('react');
  const mod = await importOriginal<Record<string, unknown>>();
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
    for (const [k, v] of Object.entries(comp as object)) if (!['$$typeof', 'render', 'type', 'compare', 'displayName'].includes(k)) (Wrapped as unknown as Record<string, unknown>)[k] = v;
    out[name] = Wrapped;
  }
  return out;
});

const { default: ParityPage } = await import('../parity/ParityPage');

type ApiProp = { name: string; type: string; default?: string };
const API = api as unknown as Record<string, { props: ApiProp[] }>;

/** `type X = …` aliases across the kit's declarations (the `.d.ts` beside the built kit). */
const KIT = resolve(__dirname, '../../node_modules/@iluisa/strata/dist/kit');
function aliases(): Map<string, string> {
  const m = new Map<string, string>();
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f.endsWith('.d.ts')) for (const x of readFileSync(p, 'utf8').matchAll(/(?:^|\n)\s*(?:export\s+)?(?:declare\s+)?type\s+(\w+)\s*=\s*([^;]+);/g)) m.set(x[1], x[2].trim());
    }
  };
  walk(KIT);
  return m;
}
const ALIASES = aliases();

/** The values a type allows when it is a union of string literals and booleans (named aliases resolved), else null. */
function valuesOf(type: string, seen = new Set<string>()): (string | boolean)[] | null {
  const out: (string | boolean)[] = [];
  for (const raw of type.split('|')) {
    const t = raw.trim();
    if (!t || t === 'undefined') continue;
    const lit = /^'([^']*)'$/.exec(t);
    if (lit) out.push(lit[1]);
    else if (t === 'boolean') out.push(true, false);
    else if (t === 'true' || t === 'false') out.push(t === 'true');
    else if (/^\w+$/.test(t) && ALIASES.has(t) && !seen.has(t)) {
      const inner = valuesOf(ALIASES.get(t)!, new Set([...seen, t]));
      if (!inner) return null;
      out.push(...inner);
    } else return null;
  }
  return out.length ? [...new Set(out)] : null;
}

const unquote = (d?: string) => (d === undefined ? undefined : d === 'true' ? true : d === 'false' ? false : /^'(.*)'$/.exec(d)?.[1] ?? d);

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
});
afterEach(() => { cleanup(); calls.length = 0; });

describe('parity matrix', () => {
  it('names each route once', () => {
    const slugs = PARITY.map((r) => r.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  for (const route of PARITY) {
    for (const c of route.components) {
      it(`${route.slug}: ${c.name} has an axis or a reason for every variant-like prop`, () => {
        const api = API[c.name];
        expect(api, `${c.name} in api.generated.json`).toBeDefined();
        const problems: string[] = [];
        for (const p of api.props) {
          const allowed = valuesOf(p.type);
          if (!allowed) continue;
          if (c.skip?.[p.name]) continue;
          const axis = c.axes[p.name];
          if (!axis) { problems.push(`${p.name} (${p.type}) is neither an axis nor skipped`); continue; }
          const missing = allowed.filter((v) => !axis.includes(v));
          if (missing.length) problems.push(`${p.name} lacks ${missing.map(String).join(', ')}`);
        }
        for (const k of Object.keys(c.axes)) if (!api.props.some((p) => p.name === k)) problems.push(`axis ${k} is not a prop of ${c.name}`);
        for (const k of Object.keys(c.skip ?? {})) if (!api.props.some((p) => p.name === k)) problems.push(`skipped ${k} is not a prop of ${c.name}`);
        expect(problems).toEqual([]);
      });
    }

    it(`${route.slug}: draws every axis value`, () => {
      const { container } = render(<ParityPage slug={route.slug} />);
      // What a trigger opens (a menu's items) is drawn only while it is open.
      for (const t of [...container.querySelectorAll<HTMLElement>('[aria-haspopup]:not([aria-haspopup="false"])')]) {
        if ((t as HTMLButtonElement).disabled || t.getAttribute('aria-disabled') === 'true') continue;
        act(() => { fireEvent.click(t); });
        act(() => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }); });
      }
      const problems: string[] = [];
      for (const c of route.components) {
        const mine = calls.filter((x) => x.name === c.name);
        if (!mine.length) { problems.push(`${c.name} is never drawn`); continue; }
        const defaults = new Map(API[c.name].props.map((p) => [p.name, unquote(p.default)]));
        for (const [prop, values] of Object.entries(c.axes)) {
          for (const v of values) {
            const drawn = mine.some((x) => x.props[prop] === v || (x.props[prop] === undefined && (defaults.get(prop) === v || v === false)));
            if (!drawn) problems.push(`${c.name} ${prop}=${String(v)} is never drawn`);
          }
        }
      }
      expect(problems).toEqual([]);
    });
  }
});
