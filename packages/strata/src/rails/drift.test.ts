/** The drift rules, proven on fixtures before they are trusted on the tree. */
import { describe, expect, it } from 'vitest';
import { RULES, STATE_RULES, count, countStates, inScope, isTitleCase, scanSource, scanStates } from './drift';
import { FOLDED_NAMES } from './index';

const rules = (src: string, file = 'src/components/X/X.tsx') => scanSource(file, src).map((h) => h.rule);

describe('title case', () => {
  it.each([
    ['Create New Bucket', true], ['Pull Requests', true], ['API Keys', true], ['Add to Workbench', true],
    ['Create bucket', false], ['Open in GitHub', false], ['API keys', false], ['Settings', false],
    ['A sentence that Ends.', false], ['Sign in with Google', false], ['v1.2 Release', false], ['Go to Files', false], ['Show in Files', false],
  ])('%s → %s', (s, want) => expect(isTitleCase(s)).toBe(want));
});

describe('the rules', () => {
  it('finds a raw button and a raw table, not the kit components', () => {
    expect(rules('const a = <button onClick={f}>Go</button>; const b = <table><tbody/></table>;')).toEqual(['raw-button', 'raw-table']);
    expect(rules('const a = <Button onClick={f}>Save</Button>; const b = <DataTable rows={[]} columns={[]} />;')).toEqual([]);
  });

  it('finds colour literals in strings and styles, not in hrefs or imports', () => {
    expect(rules(`const c = '#6366f1'; const d = <div style={{ color: 'rgba(0, 0, 0, .4)' }} />;`)).toEqual(['colour-literal', 'colour-literal']);
    expect(rules(`import x from './a#b'; const l = <a href="#add">x</a>; const t = 'text-ink';`)).toEqual([]);
  });

  it('finds px off the scale, not geometry', () => {
    expect(rules(`const a = 'p-[6px] text-ink'; const b = <div style={{ padding: 12, width: 300 }} />;`)).toEqual(['px-literal', 'px-literal']);
    expect(rules(`const a = 'max-w-[220px] w-[18px] min-[1440px]:sticky'; const b = <div style={{ paddingTop: 'env(safe-area-inset-top, 0px)', margin: 0 }} />;`)).toEqual([]);
  });

  it('finds a hand-drawn tag', () => {
    expect(rules('const t = <span className="rounded-sm bg-success-bg px-1.5 text-xs text-success">ready</span>;')).toEqual(['badge-markup']);
    expect(rules('const t = <span className="text-xs text-ink-muted">ready</span>;')).toEqual([]);
  });

  it('finds Title Case and service names in labels, crumbs and buttons', () => {
    expect(rules('const a = <Button>Create New Bucket</Button>;')).toEqual(['title-case-label']);
    // Codenames are the caller's: the rule is off until `codenames` names them.
    expect(rules(`const n = [{ label: 'Open Atlas', to: '/x' }];`)).toEqual(['title-case-label']);
    expect(scanSource('src/components/X/X.tsx', `const n = [{ label: 'Open Atlas', to: '/x' }];`, { codenames: ['Atlas'] }).map((h) => h.rule)).toEqual(['service-name-label']);
    expect(isTitleCase('Open Atlas Settings', ['Atlas'])).toBe(true);
    expect(isTitleCase('Open Atlas', ['Atlas'])).toBe(false);
    expect(rules(`const n = <Field label="Bucket name" />;`)).toEqual([]);
  });

  it('finds raw form controls, not the kit ones or a hidden input', () => {
    expect(rules('const a = <input value={v} />; const b = <select><option /></select>; const c = <textarea />;')).toEqual(['raw-input', 'raw-select', 'raw-textarea']);
    expect(rules('const a = <input type="hidden" name="csrf" />; const b = <Input value={v} />; const c = <Select />; const d = <Textarea />;')).toEqual([]);
  });

  it('finds black and white colour classes, not tokens or words', () => {
    expect(rules(`const a = 'fixed inset-0 bg-black/30'; const b = 'hover:bg-white text-white/50';`)).toEqual(['black-white-literal', 'black-white-literal', 'black-white-literal']);
    expect(rules(`const a = 'bg-scrim text-action-fg whitespace-nowrap'; const b = 'white text on a black page';`)).toEqual([]);
  });

  it('finds dark: variants, except prose-invert', () => {
    expect(rules(`const a = 'bg-panel dark:bg-black/40 dark:text-ink';`)).toEqual(['black-white-literal', 'dark-variant', 'dark-variant']);
    expect(rules(`const a = 'prose dark:prose-invert'; const b = 'in the dark: no';`)).toEqual([]);
  });

  it('finds shadows off the one elevation, not shadow-raised or a sentence', () => {
    expect(rules(`const a = 'rounded shadow-sm'; const b = 'hover:shadow-lg';`)).toEqual(['off-scale-shadow', 'off-scale-shadow']);
    expect(rules(`const a = 'bg-raised shadow-raised'; const b = 'shadow-none'; const c = 'an edge shadow on scroll';`)).toEqual([]);
  });

  it('finds a hand-rolled focus ring once per class string, not ring-0 or a plain ring', () => {
    expect(rules(`const a = 'focus:outline-none focus:ring-2 focus:ring-accent'; const b = 'focus-visible:ring-2';`)).toEqual(['handrolled-focus-ring', 'handrolled-focus-ring']);
    expect(rules(`const a = 'ring-1 ring-edge focus:ring-0 control-focus';`)).toEqual([]);
  });

  it('scopes to application source: tests and generated files always out, folders by the caller', () => {
    expect(inScope('src/components/Repo/RepoView.tsx')).toBe(true);
    expect(inScope('src/components/Repo/RepoView.test.tsx')).toBe(false);
    expect(inScope('src/styles/tokens/tokens.generated.ts')).toBe(false);
    // The default excludes no folder; a caller names its own.
    expect(inScope('src/ui/kit/Button.tsx')).toBe(true);
    expect(inScope('src/ui/kit/Button.tsx', ['src/ui/kit/'])).toBe(false);
    expect(count([{ path: 'src/ui/kit/X.tsx', source: '<button/>' }], ['src/ui/kit/']).counts).toEqual({});
  });

  it('keeps a caller\'s product nouns capitalised without flagging them as codenames', () => {
    const src = 'export const A = () => <button>Open Workbench</button>;';
    const titleCase = (o = {}) => scanSource('src/a.tsx', src, o).map((h) => h.rule).filter((r) => r !== 'raw-button');
    expect(titleCase()).toEqual(['title-case-label']);
    expect(titleCase({ properNouns: ['Workbench'] })).toEqual([]);
    expect(isTitleCase('Add to Workbench', ['Workbench'])).toBe(false);
  });
});

describe('the state and fold rules (opt-in)', () => {
  const st = (src: string, folded: readonly string[] = ['Card', 'EmptyState', 'Modal']) => scanStates('src/X.tsx', src, folded).map((h) => h.rule);

  it('finds a loading ternary and a loading && skeleton', () => {
    expect(st('const a = loading ? <Skeleton rows={3} /> : <DataTable rows={r} />;')).toEqual(['loading-ternary']);
    expect(st('const a = <div>{q.isLoading && <Spinner />}</div>;')).toEqual(['loading-ternary']);
    expect(st('const a = (pending) ? (<LoadingRows />) : null;')).toEqual(['loading-ternary']);
  });

  it('leaves a loading flag passed to a component, and other ternaries', () => {
    expect(st(`const a = <DataTable rows={r} state={loading ? 'loading' : 'ready'} />;`)).toEqual([]);
    expect(st('const a = open ? <Skeleton /> : null; const b = loading ? <Button busy /> : null;')).toEqual([]);
  });

  it('finds folded components by tag, not their replacements', () => {
    expect(st('const a = <Card><EmptyState title="x" /></Card>; const b = <Surface frame="none" />;')).toEqual(['folded-component', 'folded-component']);
  });

  it('does not change the existing rules or their counts', () => {
    expect(rules('const a = loading ? <Skeleton /> : <Card />;')).toEqual([]);
    expect(Object.keys(RULES)).not.toContain('loading-ternary');
  });

  it('counts per rule and file, in scope only', () => {
    const { counts } = countStates([
      { path: 'src/a.tsx', source: 'const a = <Card />;' },
      { path: 'src/a.test.tsx', source: 'const a = <Card />;' },
    ], ['Card']);
    expect(counts['folded-component']).toEqual({ 'src/a.tsx': 1 });
  });

  it('the kit list is the 30 folded names', () => {
    expect(FOLDED_NAMES).toHaveLength(30);
    expect(STATE_RULES['folded-component'].instead).toMatch(/DEPRECATIONS/);
  });
});
