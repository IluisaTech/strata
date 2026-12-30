/**
 * The written language cannot disagree with the rendered one.
 *
 * `src/kit/gallery.tsx` holds the design language's rules as data (the rule
 * arrays and the do / don't rows), and a gallery renders them. `src/kit/README.md`
 * is the same language written down. Every rule sentence in the gallery appears
 * **verbatim** in the README, every barrel component has a row in the README's
 * component section, and the rules teach no folded name, so the two cannot drift
 * apart without this suite failing.
 *
 * It reads `gallery.tsx` as text rather than importing it: the file that ships
 * is the file that decides, and the check stays free of React.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..');
const KIT = join(ROOT, 'src', 'kit');
const source = readFileSync(join(KIT, 'gallery.tsx'), 'utf8');
const readme = readFileSync(join(KIT, 'README.md'), 'utf8');
const FOLDED: string[] = createRequire(import.meta.url)(join(ROOT, 'rails', 'eslint.cjs')).FOLDED_NAMES;

const unescape = (s: string) => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
const STR = "'((?:[^'\\\\]|\\\\.)*)'";

/** The `title` / `body` pairs of one exported rule array, straight out of the source. */
function rules(name: string): { title: string; body: string }[] {
  const at = source.indexOf(`export const ${name}: Rule[] = [`);
  expect(at, `gallery.tsx exports no ${name}`).toBeGreaterThan(-1);
  const block = source.slice(at, source.indexOf('\n];', at));
  return [...block.matchAll(new RegExp(`title: ${STR}, body: ${STR}`, 'g'))]
    .map((m) => ({ title: unescape(m[1]), body: unescape(m[2]) }));
}

/** The do / don't rows. */
function doDont(): { dont: string; instead: string; guard: string }[] {
  const at = source.indexOf('export const DO_DONT: DoDont[] = [');
  expect(at, 'gallery.tsx exports no DO_DONT').toBeGreaterThan(-1);
  const block = source.slice(at, source.indexOf('\n];', at));
  return [...block.matchAll(new RegExp(`dont: ${STR}, instead: ${STR}, guard: ${STR}`, 'g'))]
    .map((m) => ({ dont: unescape(m[1]), instead: unescape(m[2]), guard: unescape(m[3]) }));
}

const ARRAYS = ['LOOK_RULES', 'BRAND_RULES', 'BUTTON_RULES', 'STATUS_RULES', 'DIALOG_POLICY', 'LAYOUT_RULES', 'CHART_RULES', 'FOUNDATION_RULES'];

describe('the design language is written down once', () => {
  it('finds every rule array and the do / don\'t rows in the gallery', () => {
    // A missing array means one was renamed and this suite stopped checking it.
    expect(ARRAYS.filter((n) => rules(n).length === 0)).toEqual([]);
    expect(doDont().length).toBeGreaterThan(0);
  });

  for (const name of ARRAYS) {
    it(`writes every ${name} sentence into the README, verbatim`, () => {
      const missing = rules(name).flatMap((r) => [
        ...(readme.includes(r.title) ? [] : [`title: ${r.title}`]),
        ...(readme.includes(r.body) ? [] : [`body: ${r.body}`]),
      ]);
      expect(missing, `A rule in gallery.tsx ${name} and src/kit/README.md disagree; make them say the same thing.`).toEqual([]);
    });
  }

  it('writes every do / don\'t row into the README', () => {
    // Markdown needs `\<dialog\>` for a literal tag in a table cell; compare on
    // the text with the escapes and the code fences removed.
    const plain = readme.replace(/\\([<>])/g, '$1').replace(/`/g, '');
    const missing = doDont().flatMap((row) => (['dont', 'instead', 'guard'] as const)
      .filter((k) => !plain.includes(row[k])).map((k) => `${k}: ${row[k]}`));
    expect(missing).toEqual([]);
  });

  it('teaches no folded name in a rule', () => {
    const mention = new RegExp(`(?<![\\w.-])(${FOLDED.join('|')})(?![\\w-])`);
    const text = [
      ...ARRAYS.flatMap((n) => rules(n).flatMap((r) => [r.title, r.body])),
      ...doDont().flatMap((r) => [r.dont, r.instead]),
    ];
    expect(text.filter((t) => mention.test(t))).toEqual([]);
  });

  it('stays a reference rather than an essay', () => {
    expect(readme.split('\n').length).toBeLessThan(400);
  });

  it('names every component the barrel exports', () => {
    // A component that exists and is undocumented is a component the next
    // person re-implements.
    const barrel = readFileSync(join(KIT, 'index.ts'), 'utf8');
    const exported = new Set<string>();
    for (const m of barrel.matchAll(/export \{([^}]*)\} from/g)) {
      for (const raw of m[1].split(',')) {
        if (/^type\s/.test(raw.trim())) continue; // a type, not a component
        const n = raw.trim().split(' as ')[0].trim();
        if (/^[A-Z]/.test(n)) exported.add(n);
      }
    }
    // Types, maps and constants: the README is about what a screen renders.
    for (const notAComponent of ['Tone', 'Column', 'Segment', 'PickerOption', 'ButtonProps',
      'ButtonVariant', 'ButtonSize', 'ButtonTone', 'TabItem', 'PopoverAlign',
      'ListboxOption', 'ListboxProps', 'TONE_TEXT', 'TONE_DOT', 'PAGE_BG',
      'BRANDS', 'Brand', 'STACK_BELOW', 'KitProvider', 'KitConfig', 'KitErrors', 'KitLinkProps', 'KitStrings', 'KIT_DEFAULTS', 'KIT_STRINGS', 'ErrorFacts', 'ErrorStep',
      'NameCell', 'DetailGridFull', 'KeyValue', 'TabPanel', 'MenuItem',
      'MultiSearchSelect', 'buttonClasses',
      'ChartSeries', 'ChartX', 'ValueFormat', 'TimeGranularity',
      'StepItem', 'PageAction', 'Resource', 'StatusState', 'DateInput', 'DateOptions',
      'PopoverTriggerProps', 'FlyoutDismiss', 'ChartCardView', 'UptimeSegment', 'UptimeState', 'ToastPlacement']) exported.delete(notAComponent);
    expect(exported.size).toBeGreaterThan(50);
    const undocumented = [...exported].filter((n) => !readme.includes(`\`${n}\``));
    expect(undocumented, 'Exported from /kit and named nowhere in src/kit/README.md: add a row to §4 with one sentence on when to use it.').toEqual([]);
  });
});
