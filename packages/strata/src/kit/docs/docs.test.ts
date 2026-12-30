/**
 * The kit, documented as a library.
 *
 * Every component the barrel exports has exactly one colocated `*.docs.ts`;
 * every doc names only real exports; the API tables are what the TypeScript says
 * today. A component added to the kit without its doc, or a prop added without
 * regenerating `api.generated.json`, fails here.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OUT, extract } from '../../../scripts/kit-api.mjs';
import { API, DOCS } from './index';

/** Components documented from an entry of their own (not the barrel): their optional peers stay out of it. */
const ENTRY_COMPONENTS: Record<string, string> = { DiagramCanvas: '@iluisa/strata/kit/canvas', GeoMap: '@iluisa/strata/kit/map', Markdown: '@iluisa/strata/kit/markdown', MarkdownEditor: '@iluisa/strata/kit/markdown-editor' };

const SENTENCE_CASE = (s: string) => !/^([A-Z][a-z]+)( [A-Z][a-z]+){2,}\b/.test(s);

describe('the kit is documented', () => {
  it('api.generated.json is current (node scripts/kit-api.mjs --write)', () => {
    expect(readFileSync(OUT, 'utf8')).toBe(extract());
  });

  it('every exported component has exactly one doc', () => {
    const covered = DOCS.flatMap((d) => d.components);
    const missing = Object.keys(API).filter((c) => !covered.includes(c));
    const twice = covered.filter((c, i) => covered.indexOf(c) !== i);
    expect(missing, 'add these to a *.docs.ts beside the component').toEqual([]);
    expect(twice).toEqual([]);
  });

  it('every doc names only components the barrel exports', () => {
    const unknown = DOCS.flatMap((d) => d.components.filter((c) => !(c in API) && !(c in ENTRY_COMPONENTS)).map((c) => `${d.entry}: ${c}`));
    expect(unknown).toEqual([]);
  });

  it('every doc says when, what states, do, don’t and how it is accessible', () => {
    const thin = DOCS.filter((d) => !d.summary || !d.states.length || !d.do.length || !d.dont.length || !d.a11y.length)
      .map((d) => d.entry);
    expect(thin).toEqual([]);
  });

  it('entries are unique', () => {
    const names = DOCS.map((d) => d.entry);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('writes its own guidance in sentence case', () => {
    const bad = DOCS.flatMap((d) => [...d.do, ...d.dont].filter((s) => !SENTENCE_CASE(s)).map((s) => `${d.entry}: ${s}`));
    expect(bad).toEqual([]);
  });
});
