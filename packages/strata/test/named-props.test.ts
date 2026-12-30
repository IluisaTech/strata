/**
 * Every `Name prop` (or `Name prop="…"`) that llms.txt, a component card or the
 * core set names is a prop that `Name` has. An agent copies these; a prop that
 * does not exist teaches it code that does not compile.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
type ApiEntry = { props: { name: string }[]; extends?: string[] };
const API = JSON.parse(readFileSync(join(ROOT, 'src/kit/docs/api.generated.json'), 'utf8')) as Record<string, ApiEntry>;
const CORE = JSON.parse(readFileSync(join(ROOT, 'src/kit/docs/core-set.json'), 'utf8')) as { components: { name: string; today?: string; note?: string }[] };

/** Attributes a component that spreads its element's props takes without declaring them. */
const HTML = new Set(['type', 'id', 'name', 'value', 'placeholder', 'min', 'max', 'step', 'disabled', 'required', 'readOnly', 'autoFocus', 'title', 'role', 'href', 'target', 'rel', 'onClick', 'onChange', 'className', 'style', 'children', 'key', 'ref']);

const SPAN = /([A-Z][A-Za-z]+) ([a-z][A-Za-z]*)(?:=|$)/;

export function namedProps(text: string): { name: string; prop: string; span: string }[] {
  const out: { name: string; prop: string; span: string }[] = [];
  for (const m of text.matchAll(/`([^`\n]+)`/g)) {
    const hit = SPAN.exec(m[1]);
    if (!hit || hit.index !== 0) continue;
    out.push({ name: hit[1], prop: hit[2], span: m[1] });
  }
  return out;
}

function missing(text: string): string[] {
  return namedProps(text).filter(({ name, prop }) => {
    const api = API[name];
    if (!api) return false;
    if (api.props.some((p) => p.name === prop)) return false;
    return !(HTML.has(prop) && (api.extends ?? []).some((x) => /HTMLAttributes$/.test(x)));
  }).map(({ span }) => span);
}

describe('a prop the docs name exists', () => {
  it('finds the spans it checks (canary)', () => {
    expect(missing('Use `PageHeading crumbs`, `StatusTag state="ready"` and `Input type="number"`.')).toEqual(['PageHeading crumbs']);
  });

  it('in the core set', () => {
    const text = CORE.components.map((c) => [c.today, c.note].filter(Boolean).map((t) => `\`${t}\``).join(' ')).join('\n');
    expect(missing(text)).toEqual([]);
    // `note` spans are in prose, backticked: check those too.
    expect(missing(CORE.components.map((c) => c.note ?? '').join('\n'))).toEqual([]);
  });

  it('in llms.txt and every component card', () => {
    const files = ['llms.txt', ...readdirSync(join(ROOT, 'llms/components')).map((f) => `llms/components/${f}`)];
    const bad = files.flatMap((f) => missing(readFileSync(join(ROOT, f), 'utf8')).map((s) => `${f}: ${s}`));
    expect(bad).toEqual([]);
  });
});
