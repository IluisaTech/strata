/**
 * The shipped teaching docs name only what the kit teaches: a folded
 * component (`rails/eslint.cjs` `FOLDED_NAMES`) appears only where a line says
 * what it folded into (folds, replaces, instead, now, becomes, deprecated) or
 * marks it wrong. Its own doc comment and its own export line are exempt.
 * Every backticked component name in the guides is a kit export.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..');
const req = createRequire(import.meta.url);
const FOLDED: string[] = req(join(ROOT, 'rails', 'eslint.cjs')).FOLDED_NAMES;
const MENTION = new RegExp(`(?<![\\w.-])(${FOLDED.join('|')})(?![\\w-])`);
const ONE_FOR = /\bOne [\w ]+ for (?:two|three|four|five|six|seven\b|`)/;
const SAYS_FOLDED = /\bfold|replac|instead|\bnow\b|\bbecomes?\b|deprecat|promoted from|\bWrong\b|codemod|never writes|Folded/i;

const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const teaches = (where: string, text: string) => text.split('\n').flatMap((line, i) => {
  const m = line.match(MENTION);
  return m && !SAYS_FOLDED.test(line) ? [`${where}:${i + 1} ${m[1]}: ${line.trim().slice(0, 120)}`] : [];
});

/**
 * A doc comment as one sentence per line, so a sentence that lists what a
 * component folds ("One container for seven: `Card` …") is judged whole.
 */
const sentences = (doc: string) => doc.replace(/^\s*\/?\*+\/?/gm, ' ').replace(/\s+/g, ' ')
  .split(/(?<=[.;])\s+(?=[A-Z`*])/).map((s) => (ONE_FOR.test(s) ? '(folds) ' : '') + s).join('\n');

/** Doc comments in a .d.ts, each with the declaration it belongs to. */
function dtsComments(file: string, text: string) {
  const decls = [...text.matchAll(/export declare (?:function|const|class|type|interface) (\w+)/g)]
    .map((m) => ({ at: m.index!, name: m[1] }));
  return [...text.matchAll(/\/\*\*[\s\S]*?\*\//g)].map((m) => {
    const end = m.index! + m[0].length;
    const next = decls.find((d) => d.at >= end && /^\s*$/.test(text.slice(end, d.at)));
    const owner = next ?? [...decls].reverse().find((d) => d.at < m.index!);
    return { owner: owner?.name ?? basename(file, '.d.ts'), text: m[0] };
  });
}

describe('shipped docs teach the folded names only as folded', () => {
  it('the check sees a folded name taught, and passes one marked as folded', () => {
    expect(teaches('x', 'Put it in a `Panel`.')).toHaveLength(1);
    expect(teaches('x', 'Use `Surface` instead of `Panel`.')).toEqual([]);
  });

  it('README, TASTE, AGENTS, SKILL, llms.txt and the component cards', () => {
    const llms = read('llms.txt');
    const docs: [string, string][] = [
      ['README.md', read('README.md')],
      ['src/kit/README.md', read('src/kit/README.md')],
      ['TASTE.md', read('TASTE.md')],
      ['AGENTS.md', read('AGENTS.md')],
      ['skills/strata-ui/SKILL.md', read('skills/strata-ui/SKILL.md')],
      ['llms.txt', llms.slice(0, llms.indexOf('## Folded in'))],
      ...readdirSync(join(ROOT, 'llms', 'components')).map((f): [string, string] => [`llms/components/${f}`, read(`llms/components/${f}`)]),
    ];
    expect(docs.flatMap(([where, text]) => teaches(where, text))).toEqual([]);
  });

  it('the API docs and hover docs of every live component', () => {
    const api = JSON.parse(read('src/kit/docs/api.generated.json')) as Record<string, { doc?: string; props?: { name: string; doc?: string }[] }>;
    const hits = Object.entries(api).filter(([name]) => !FOLDED.includes(name)).flatMap(([name, c]) => [
      ...teaches(`api ${name}`, sentences(c.doc ?? '')),
      ...(c.props ?? []).flatMap((p) => teaches(`api ${name}.${p.name}`, sentences(p.doc ?? ''))),
    ]);
    const dts = readdirSync(join(ROOT, 'dist', 'kit')).filter((f) => f.endsWith('.d.ts') && f !== 'index.d.ts');
    expect(dts.length).toBeGreaterThan(50);
    for (const f of dts) {
      for (const c of dtsComments(f, read(`dist/kit/${f}`))) {
        if (!FOLDED.includes(c.owner)) hits.push(...teaches(`dist/kit/${f} (${c.owner})`, sentences(c.text)));
      }
    }
    expect(hits).toEqual([]);
  });

  it('every backticked component name in the guides is a kit export', () => {
    // The lazy entries (`/kit/datetime`, `/kit/map`, `/kit/markdown`) are kit exports too.
    const index = ['dist/kit/index.d.ts', 'dist/tokens/tokens.d.ts', 'dist/kit/datetime/index.d.ts', 'dist/kit/map/index.d.ts', 'dist/kit/markdown.d.ts'].map(read).join('\n');
    // CSS system colours, a breadcrumb's words, a `KitConfig` field and the first
    // word of the list page's `Actions for ${name}` label, not components.
    const NOT_COMPONENTS = ['Canvas', 'CanvasText', 'App', 'Link', 'Actions'];
    const exported = new Set([
      ...NOT_COMPONENTS,
      ...[...index.matchAll(/export (?:type )?\{([^}]*)\}/g)]
        .flatMap((m) => m[1].split(',').map((n) => n.trim().replace(/^type /, '').split(/\s+as\s+/).pop()!)),
      ...[...index.matchAll(/export (?:declare )?(?:const|function|type|interface|class) (\w+)/g)].map((m) => m[1]),
    ]);
    expect(exported.has('Surface') && exported.has('Column')).toBe(true);
    const guides = ['README.md', 'src/kit/README.md', 'AGENTS.md', 'skills/strata-ui/SKILL.md', 'llms.txt'];
    const unknown = guides.flatMap((g) => [...read(g).matchAll(/`<?([A-Z][A-Za-z]+)(?=[\s`>/])/g)]
      .map((m) => m[1]).filter((n) => /^[A-Z][a-z]+[A-Z]?/.test(n) && !exported.has(n)).map((n) => `${g} ${n}`));
    expect([...new Set(unknown)]).toEqual([]);
  });
});
