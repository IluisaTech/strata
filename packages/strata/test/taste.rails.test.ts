/**
 * The taste rails: every rule in `rails/taste.cjs` with valid and invalid cases,
 * through ESLint's own RuleTester, plus the agreements that keep the CJS copies
 * equal to the TypeScript sources.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEPRECATIONS, FOLDED_NAMES } from '../src/kit/deprecations';
import { isTitleCase as isTitleCaseTs, PROPER as PROPER_TS, PROPER_PHRASES as PHRASES_TS } from '../src/rails/drift';

const require = createRequire(import.meta.url);
// eslint 8 ships CommonJS; RuleTester reads describe/it from its statics.
const { RuleTester } = require('eslint') as { RuleTester: any };
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const taste = require('../rails/taste.cjs') as {
  tastePlugin: { rules: Record<string, unknown> };
  RULE_META: Record<string, { id: string; heuristic: boolean; off?: boolean }>;
  FOLDED_USE: Record<string, string>;
  tasteRules: (l?: string) => Record<string, string>;
  tasteConfig: (o?: { properNouns?: string[] }) => { settings: unknown };
};
const copy = require('../rails/taste-copy.cjs') as { isTitleCase: (s: string, extra?: string[]) => boolean; PROPER: Set<string>; PROPER_PHRASES: string[] };

const tester = new RuleTester({
  parser: require.resolve('@typescript-eslint/parser'),
  parserOptions: { ecmaVersion: 2022, sourceType: 'module', ecmaFeatures: { jsx: true } },
});

type Cases = { valid: string[]; invalid: string[] };
/** Each rule: code that passes, and code that fails exactly once with the rule's id. */
const CASES: Record<string, Cases> = {
  'colour-role': {
    valid: ['<p className="text-ink-muted bg-surface" />', 'import x from "#abc";', '<a href="#fff">x</a>', 'const m = { meta: "ledger #142" };'],
    invalid: ['<p className="text-gray-500" />', 'const s = { color: "#1a2b3c" };', '<div className="bg-black/30" />', 'const s = { color: "#333" };'],
  },
  'green-is-status': {
    valid: ['<StatusTag state="ready" />', '<Callout tone="success">Saved</Callout>', '<Button variant="primary">Deploy</Button>'],
    invalid: ['<p className="text-emerald-600" />', '<Button tone="success">Deploy</Button>', '<a className="text-success">Docs</a>'],
  },
  'status-by-state': {
    valid: ['<StatusTag state="failed" />'],
    invalid: ['<StatusTag state="failed" tone="danger" />'],
  },
  'type-scale': {
    valid: ['<p className="text-sm p-2" />', '<div style={{ width: 240 }} />'],
    invalid: ['<p className="text-[13px]" />', '<p className="p-[7px]" />', '<p style={{ padding: 12 }} />'],
  },
  'no-uppercase-label': {
    valid: ['<p className="text-xs text-ink-muted" />'],
    invalid: ['<p className="text-xs uppercase tracking-wide" />'],
  },
  'sentence-case': {
    valid: ['<Button>Create bucket</Button>', '<Button label="Open in GitHub" />', 'const c = { header: "API keys" };', '<p>Some Free Text Here</p>'],
    invalid: ['<Button>Create New Bucket</Button>', '<Field label="Display Name" />', 'const c = { header: "Created At" };'],
  },
  // With no names the rule checks nothing (only you know your codenames); the cases with names are below.
  'no-codename': {
    valid: ['<Button>Open apps</Button>', '<a href="/api">Open API Explorer</a>', '<p>Managed by Harbor</p>'],
    invalid: [],
  },
  // With no words the rule checks nothing (only you know your words); the cases with words are below.
  'banned-words': {
    valid: ['<p>Gene ontology terms</p>', '<p>Object types</p>'],
    invalid: [],
  },
  'one-elevation': {
    valid: ['<div className="bg-raised shadow-raised" />'],
    invalid: ['<div className="shadow-md" />'],
  },
  'no-dark-variant': {
    valid: ['<div className="prose dark:prose-invert" />'],
    invalid: ['<div className="bg-surface dark:bg-raised" />'],
  },
  'no-focus-ring': {
    valid: ['<div className="focus:ring-0" />', '<div className="outline-none" />'],
    invalid: ['<div className="focus-visible:ring-2 focus-visible:ring-accent" />', '<a className="focus-visible:after:ring-2" />', '<a className="focus-visible:outline-none" />'],
  },
  'use-kit-element': {
    valid: ['<Button>Save</Button>', '<input type="hidden" name="csrf" />', '<DataTable rows={r} columns={c} />'],
    invalid: ['<button>Save</button>', '<table />', '<input />', '<select />', '<textarea />', '<details />', '<dialog />', '<img src="/a.png" alt="A" />'],
  },
  'no-handrolled-chrome': {
    valid: ['<Surface title="Usage" />', '<div className="rounded-md" />', 'function StatusLine() { return null; }'],
    invalid: [
      '<div className="rounded-lg border border-edge bg-surface p-4" />',
      '<span className="rounded px-1.5 text-xs bg-success-bg">ok</span>',
      'function DeployBadge() { return null; }',
    ],
  },
  'no-folded': {
    valid: ['<Surface />', '<StateMessage kind="empty" />'],
    invalid: ['<Card />', '<EmptyState title="x" />', '<Modal open />'],
  },
  'state-prop': {
    valid: ['<DataTable state={loading ? "loading" : "ready"} />'],
    invalid: ['x = loading ? <Skeleton rows={3} /> : <DataTable />;', 'x = q.isFetching && <Spinner />;'],
  },
  'error-contract': {
    valid: ['<ErrorState error={err} />', 'confirmDialog({ title: "Delete" });'],
    invalid: ['<ErrorState error="Could not load" />', 'window.confirm("Sure?");', 'alert("Saved");'],
  },
  'kit-format': {
    valid: ['formatDate(d);'],
    invalid: ['d.toLocaleDateString();', 'n.toLocaleString();'],
  },
  'no-raw-heading': {
    valid: ['<PageHeading title="Deploys" />', '<Section title="Usage" />'],
    invalid: ['<h1>Deploys</h1>', '<h2>Usage</h2>', '<h3>Keys</h3>'],
  },
  'no-control-as-nav': {
    valid: ['<SegmentedControl value={v} onChange={setV} options={o} />'],
    invalid: ['<Select onChange={(e) => navigate(`/settings/${e.target.value}`)} />', '<SegmentedControl onChange={(v) => { window.location.hash = v; }} />'],
  },
  'choice-control': {
    valid: ['<SegmentedControl options={[{ value: "a" }, { value: "b" }]} />'],
    invalid: ['<SegmentedControl options={[1, 2, 3, 4, 5]} />'],
  },
  'no-tabs-on-drilled': {
    valid: ['useSectionBandDrill(d); <Section title="Logs" />', '<Tabs items={t} />'],
    invalid: ['useSectionBandDrill(d); x = <Tabs items={t} />;'],
  },
  'fewer-descriptors': {
    valid: ['<PageHeading title="Deploys" description="Every deploy in this org." />', '<Section title="Access keys" />'],
    invalid: [
      '<PageHeading title="Deploys" description="This is where deploys live. Each one is a build." />',
      '<Section title="Two things we work out for you" />',
    ],
  },
  'one-primary': {
    valid: ['<><Button variant="primary">Deploy</Button><Button>Cancel</Button></>'],
    invalid: ['<><Button variant="primary">Deploy</Button><Button variant="primary">Save</Button></>'],
  },
  'disabled-reason': {
    valid: ['<Button disabled disabledReason="Name it first">Create</Button>', '<Button disabled busy>Saving</Button>'],
    invalid: ['<Button disabled>Create</Button>'],
  },
  'no-raw-id-input': {
    valid: ['<TextField label="Name" />', '<SearchSelect label="Cluster" />'],
    invalid: ['<TextField label="Cluster ID" />'],
  },
  'kit-loading': {
    valid: ['<Progress shape="spinner" />'],
    invalid: ['<Loader2 className="h-4 w-4" />', '<div className="animate-pulse h-4" />'],
  },
  'jsx-comment-text': {
    valid: ['<div>{/* note */}<p>x</p></div>'],
    invalid: ['<div>\n  // note\n  <p>x</p>\n</div>'],
  },
  'markdown-through-kit': {
    valid: ['import { Markdown } from "@iluisa/strata/kit/markdown";', '<Markdown>{note}</Markdown>', '<pre dangerouslySetInnerHTML={{ __html: highlighted }} />', 'import x from "react-markdown-preview-theme.css";'],
    invalid: ['import ReactMarkdown from "react-markdown";', 'import rehypeRaw from "rehype-raw";', 'import { marked } from "marked";', 'const m = await import("markdown-it");', 'const r = require("react-markdown");', '<div dangerouslySetInnerHTML={{ __html: marked(note) }} />', '<div dangerouslySetInnerHTML={{ __html: renderMarkdown(src) }} />'],
  },
  'no-raw-iframe': {
    valid: ['<AppFrame src={ticket} title="Release notes" />'],
    invalid: ['<iframe src={url} />', '<iframe src={url} sandbox="allow-scripts" title="App" />'],
  },
  'image-alt': {
    valid: ['<Image src="/a.png" alt="Deploy page with two failed checks" width={1280} height={800} />', '<Image src={icon} alt="" decorative ratio="1:1" />', '<Image src={s} alt={t} />', '<Image src={s} alt="" decorative={true} />', '<Image src="data:image/png;base64,AA" alt="Logo" />'],
    invalid: ['<Image src="/a.png" />', '<Image src="/a.png" alt="" />', '<Image src="/a.png" alt="" decorative={false} />', '<Image src="/a.png" alt="Rule" decorative />', '<Image src="https://cdn.example.org/a.png" alt="Chart" />', '<Image src="//cdn.example.org/a.png" alt="Chart" />'],
  },
  'image-alt-wording': {
    valid: ['<Image src="/a.png" alt="Deploy page with two failed checks" />', '<Image src="/a.png" alt="Iconography grid for the nav" />', '<Image src="/a.png" alt="Request path" caption="Figure 2: from the edge to the pod" />', '<Image src={s} alt="" decorative />'],
    invalid: ['<Image src="/a.png" alt="deploy-page.png" />', '<Image src="/a.png" alt="Image of the deploy page" />', '<Image src="/a.png" alt="screenshot" />', '<Image src="/a.png" alt="Request path" caption="Request path" />'],
  },
  'known-classes': {
    valid: ['<div className="flex min-w-0 items-center gap-2" />', '<div className={`flex gap-${n}`} />', '<div className={cn("flex", tone === "warm-sunset" && "min-w-0")} />', '<a href="bg-gray-50">x</a>'],
    invalid: ['<div className="flex bg-gray-50" />', '<div className={`${a} grid-flow-dense ${b}`} />', '<div className={cn("flex", on && "rotate-[13deg]")} />'],
  },
  'no-new-raw-utilities': {
    valid: ['<div className="flex min-w-0" />', '<div className={`flex gap-${n}`} />'],
    invalid: ['<div className="flex bg-gray-50" />'],
  },
};

const MESSAGE = /^T-\d{2}: .+\. Use .+\.$/s;

describe('taste rails: every rule has cases', () => {
  it('covers every rule in the plugin', () => {
    expect(Object.keys(CASES).sort()).toEqual(Object.keys(taste.tastePlugin.rules).sort());
  });
});

for (const [name, cases] of Object.entries(CASES)) {
  const id = taste.RULE_META[name]?.id ?? 'T-49';
  tester.run(`strata/${name} (${id})`, taste.tastePlugin.rules[name], {
    valid: cases.valid.map((code) => ({ code, filename: 'x.tsx' })),
    invalid: cases.invalid.map((code) => ({
      code,
      filename: 'x.tsx',
      errors: [{ message: new RegExp(`^${id}: .+\\. Use .+\\.$`, 's') as unknown as string }],
    })),
  });
}

describe('taste rails: agreements', () => {
  it('every message has the T-xx form', () => {
    for (const m of Object.values(taste.RULE_META)) expect(m.id).toMatch(/^T-\d{2}$/);
    expect('T-14: No raw <button> where the kit has the component. Use Button.').toMatch(MESSAGE);
  });
  it('FOLDED_USE is the kit\'s DEPRECATIONS, name for name', () => {
    expect(Object.keys(taste.FOLDED_USE).sort()).toEqual([...FOLDED_NAMES].sort());
    for (const n of FOLDED_NAMES) expect(DEPRECATIONS[n].use.split(' ')[0]).toBe(taste.FOLDED_USE[n].split(' ')[0]);
  });
  it('the CJS sentence-case check agrees with drift.ts', () => {
    const corpus = ['Create New Bucket', 'Create bucket', 'Open in GitHub', 'API keys', 'Go to Files', 'Display Name', 'Pull Requests',
      'Deploy to Kubernetes', 'The Eval Loop', 'Save', 'Delete 3 Files', 'Access keys', 'Sign In With Google', 'What runs here',
      'Models on Hugging Face', 'Reset Face Id', 'Open Hugging Settings'];
    for (const s of corpus) expect(copy.isTitleCase(s), s).toBe(isTitleCaseTs(s));
    expect([...copy.PROPER].sort()).toEqual([...PROPER_TS].sort());
    expect(copy.PROPER_PHRASES).toEqual(PHRASES_TS);
  });
  it('a many-word proper name keeps its capitals only as the whole phrase', () => {
    expect(isTitleCaseTs('Models on Hugging Face')).toBe(false);
    expect(isTitleCaseTs('Reset Face Id')).toBe(true);
    expect(isTitleCaseTs('Open Acme Cloud', ['Acme Cloud'])).toBe(false);
    expect(copy.isTitleCase('Open Acme Cloud', ['Acme Cloud'])).toBe(false);
    expect(copy.isTitleCase('Open Acme Cloud')).toBe(true);
  });
  it('every enforced id is a rule in TASTE.md, marked enforced there', () => {
    const md = readFileSync(join(__dirname, '..', 'TASTE.md'), 'utf8');
    for (const [name, m] of Object.entries(taste.RULE_META)) {
      const head = md.split('\n').find((l) => l.startsWith(`### ${m.id} `));
      expect(head, m.id).toBeTruthy();
      const block = md.slice(md.indexOf(head!), md.indexOf('\n### ', md.indexOf(head!) + 1));
      expect(block, `${m.id} names strata/${name}`).toContain(`strata/${name}`);
    }
  });
  it('recommended warns on heuristics only; strict errors on all; a rule marked off is in neither', () => {
    const rec = taste.tasteRules();
    for (const [name, m] of Object.entries(taste.RULE_META)) expect(rec[`strata/${name}`]).toBe(m.off ? undefined : m.heuristic ? 'warn' : 'error');
    expect(new Set(Object.values(taste.tasteRules('strict')))).toEqual(new Set(['error']));
    // T-49 ships off: an app on the Tailwind adapter writes Tailwind's vocabulary.
    expect(taste.RULE_META['known-classes']).toMatchObject({ id: 'T-49', off: true });
    expect(taste.tasteRules('strict')['strata/known-classes']).toBeUndefined();
    expect(taste.RULE_META['no-new-raw-utilities']).toBeUndefined();
    expect(taste.tasteRules('strict')['strata/no-new-raw-utilities']).toBeUndefined();
  });
});

// T-08 names no product's codenames in the rule text; a team passes its own.
tester.run('strata/no-codename with your codenames (T-08)', taste.tastePlugin.rules['no-codename'], {
  valid: [
    { code: '<p>Managed by Atlas</p>', filename: 'x.tsx' },
    { code: 'const atlas = 1;', filename: 'x.tsx', options: [{ names: ['Atlas'] }] },
    { code: '<p>Managed by Harbor</p>', filename: 'x.tsx', options: [{ names: ['Atlas', 'Nimbus'] }] },
    { code: '<Button>Open apps</Button>', filename: 'x.tsx', options: [{ names: ['Atlas'] }] },
  ],
  invalid: [
    { code: '<NavItem label="Atlas settings" />', filename: 'x.tsx', options: [{ names: ['Atlas', 'Nimbus'] }], errors: [{ message: /^T-08: .+\("Atlas"\)\. Use .+\.$/s as unknown as string }] },
    { code: '<p>Managed by nimbus</p>', filename: 'x.tsx', options: [{ names: ['Atlas', 'Nimbus'] }], errors: [{ message: /^T-08: .+\("nimbus"\)/s as unknown as string }] },
    { code: '<p>Managed by Nimbus</p>', filename: 'x.tsx', options: [{ names: ['Atlas', 'Nimbus'] }], errors: [{ message: /^T-08: .+\("Nimbus"\)/s as unknown as string }] },
  ],
});

// T-09 names no product's words in the rule text; a team passes its own.
tester.run('strata/banned-words with your words (T-09)', taste.tastePlugin.rules['banned-words'], {
  valid: [
    { code: '<p>Gene ontology terms</p>', filename: 'x.tsx' },
    { code: '<p>Allowlist</p>', filename: 'x.tsx', options: [{ words: ['whitelist'] }] },
    { code: '<p>Whitelisted</p>', filename: 'x.tsx', options: [{ words: ['whitelist'] }] },
  ],
  invalid: [
    { code: '<p>Edit the whitelist</p>', filename: 'x.tsx', options: [{ words: [{ word: 'whitelist', use: '"allowlist"' }] }], errors: [{ message: /^T-09: .+\("whitelist"\)\. Use "allowlist"\.$/s as unknown as string }] },
    { code: '<Button>Import Ontology</Button>', filename: 'x.tsx', options: [{ words: ['ontology'] }], errors: [{ message: /^T-09: / as unknown as string }] },
  ],
});

// T-07 with your product names: tasteConfig({ properNouns }) keeps their capitals.
tester.run('strata/sentence-case with your product names (T-07)', taste.tastePlugin.rules['sentence-case'], {
  valid: [
    { code: '<Button>Open Atlas</Button>', filename: 'x.tsx', settings: { strata: { properNouns: ['Atlas'] } } },
    // A codename is T-08's to report ("remove it"), not T-07's ("lower-case it").
    { code: '<Button>Open Atlas</Button>', filename: 'x.tsx', settings: { strata: { codenames: ['Atlas'] } } },
  ],
  invalid: [{ code: '<Button>Open Atlas</Button>', filename: 'x.tsx', errors: [{ message: /^T-07: / as unknown as string }] }],
});

describe('tasteConfig options', () => {
  it('carries properNouns into the settings the rules read', () => {
    expect(taste.tasteConfig({ properNouns: ['Acme'] }).settings).toEqual({ strata: { properNouns: ['Acme'], codenames: [] } });
    expect(taste.tasteConfig().settings).toEqual({ strata: { properNouns: [], codenames: [] } });
  });
  it('carries the no-codename names into the settings, so T-07 leaves them to T-08', () => {
    const cfg = taste.tasteConfig({ rules: { 'strata/no-codename': ['error', { names: ['Atlas', 'Nimbus'] }] } });
    expect(cfg.settings).toEqual({ strata: { properNouns: [], codenames: ['Atlas', 'Nimbus'] } });
  });
});

describe('codenames configured outside tasteConfig', () => {
  const { Linter } = require('eslint') as { Linter: any };
  const lint = (code: string, blocks: unknown[]) => new Linter({ configType: 'flat' })
    .verify(code, [taste.tasteConfig({ files: ['**/*.tsx'] } as never), ...blocks], 'x.tsx')
    .map((m: { message: string }) => m.message.slice(0, 4));
  const ownBlock = { files: ['**/*.tsx'], rules: { 'strata/no-codename': ['error', { names: ['Atlas'] }] } };

  it('a no-codename block of its own gives T-08 alone, not T-07 as well', () => {
    expect(lint('<Button>Open Atlas</Button>', [ownBlock])).toEqual(['T-08']);
  });
  it('matches a codename whatever its case', () => {
    expect(lint('<Button>Open atlas</Button>', [ownBlock])).toEqual(['T-08']);
    expect(lint('<p>Managed by ATLAS</p>', [ownBlock])).toEqual(['T-08']);
  });
  it('without codenames, the title case is still T-07', () => {
    expect(lint('<Button>Open Atlas</Button>', [])).toEqual(['T-07']);
  });
  it('a codename does not hide the sentence-case error in the rest of the string', () => {
    expect(lint('<Button>Open Atlas Settings</Button>', [ownBlock]).sort()).toEqual(['T-07', 'T-08']);
    expect(lint('<Button>Atlas Settings Page</Button>', [ownBlock]).sort()).toEqual(['T-07', 'T-08']);
  });
  it('reads a lower-case codename after an article or a possessive as the common noun', () => {
    expect(lint('<Button>Upload an atlas</Button>', [ownBlock])).toEqual([]);
    expect(lint('<p>Pick your atlas</p>', [ownBlock])).toEqual([]);
    expect(lint('<p>Open the Atlas</p>', [ownBlock])).toEqual(['T-08']);
    expect(lint('<p>Three atlases</p>', [ownBlock])).toEqual([]);
  });
  it('keeps Atlassian as a vendor name', () => {
    expect(lint('<Button>Connect Atlassian</Button>', [])).toEqual([]);
  });
});

// T-49 with the project's own classes: a manifest of its own, declared names, its CSS files, a prefix.
const ownCss = join(__dirname, 'fixtures', 'known-classes.css');
tester.run('strata/known-classes with your classes (T-49)', taste.tastePlugin.rules['known-classes'], {
  valid: [
    { code: '<div className="app-shell flex" />', filename: 'x.tsx', options: [{ prefixes: ['app-'] }] },
    { code: '<div className="hero flex" />', filename: 'x.tsx', options: [{ classes: ['hero'] }] },
    { code: '<div className="billing-card billing-card--wide flex" />', filename: 'x.tsx', options: [{ css: [ownCss] }] },
    { code: '<div className="mine" />', filename: 'x.tsx', options: [{ manifest: ['mine'] }] },
  ],
  invalid: [
    // The plant: a class only a comment in the CSS names is not declared.
    { code: '<div className="billing-ghost" />', filename: 'x.tsx', options: [{ css: [ownCss] }], errors: [{ message: 'T-49: billing-ghost is not a Strata class. Use Stack / Inline / Grid for layout, a token utility, or your own CSS with var(--token).' }] },
    { code: '<div className="flex" />', filename: 'x.tsx', options: [{ manifest: ['mine'] }], errors: [{ message: /^T-49: flex is not a Strata class/ as unknown as string }] },
    { code: '<div className="app-shell appx" />', filename: 'x.tsx', options: [{ prefixes: ['app-'] }], errors: [{ message: /^T-49: appx / as unknown as string }] },
  ],
});

// A file's count may only fall; a file the baseline does not name starts at 0.
tester.run('strata/no-new-raw-utilities against a baseline', taste.tastePlugin.rules['no-new-raw-utilities'], {
  valid: [
    { code: '<div className="bg-gray-50 text-gray-500" />', filename: join(process.cwd(), 'src/Old.tsx'), options: [{ baseline: { 'src/Old.tsx': 2 } }] },
    { code: '<div className="bg-gray-50" />', filename: join(process.cwd(), 'src/Old.tsx'), options: [{ baseline: { 'src/Old.tsx': 2 } }] },
  ],
  invalid: [
    {
      code: '<div className="bg-gray-50 text-gray-500 rotate-[13deg]" />', filename: join(process.cwd(), 'src/Old.tsx'), options: [{ baseline: { 'src/Old.tsx': 2 } }],
      errors: [{ message: "T-49: 3 class tokens outside the Strata set, 1 over this file's baseline of 2 (bg-gray-50, text-gray-500, rotate-[13deg]). Use Stack / Inline / Grid for layout, a token utility, or your own CSS with var(--token)." }],
    },
    // The plant: a new file with one raw token, against a baseline that names only the old file.
    { code: '<div className="flex bg-gray-50" />', filename: join(process.cwd(), 'src/New.tsx'), options: [{ baseline: { 'src/Old.tsx': 2 } }], errors: [{ message: /^T-49: 1 class tokens outside the Strata set, 1 over this file's baseline of 0 / as unknown as string }] },
  ],
});

describe('the ratchet counts agree: ESLint (classes.cjs) and drift.ts (countRawUtilities)', () => {
  const classes = require('../rails/classes.cjs') as { strataSet: (o?: object) => { has(t: string): boolean }; cssClasses: (css: string) => Set<string> };
  it('give the same count per file over a corpus, gallery sources included', async () => {
    const { countRawUtilities } = await import('../src/rails/drift');
    const { Linter } = require('eslint') as { Linter: any };
    const set = classes.strataSet();
    const corpus = [
      { path: 'src/a.tsx', source: 'export const A = () => <div className={cn("flex bg-gray-50", on ? "p-[7px]" : "min-w-0", x === "bg-red-1" && "grid-flow-dense", { "rotate-3": y })} />;' },
      { path: 'src/b.tsx', source: 'export const B = ({ n }) => <p className={`flex gap-${n} text-gray-500 ${"z-[999]"} w-${n}x`}>x</p>;' },
      ...['gallery.tsx', 'env.gallery.tsx', 'Button.tsx', 'DataTable.tsx', 'Surfaces.tsx'].map((f) => ({ path: `src/${f}`, source: readFileSync(join(__dirname, '..', 'src', 'kit', f), 'utf8') })),
    ];
    const { counts } = countRawUtilities(corpus, set);
    const linter = new Linter();
    linter.defineParser('ts', require('@typescript-eslint/parser'));
    linter.defineRule('raw', taste.tastePlugin.rules['no-new-raw-utilities']);
    for (const f of corpus) {
      const msgs = linter.verify(f.source, { parser: 'ts', parserOptions: { ecmaVersion: 2022, sourceType: 'module', ecmaFeatures: { jsx: true } }, rules: { raw: ['error', {}] } }, { filename: f.path });
      const fatal = msgs.find((m: { fatal?: boolean }) => m.fatal);
      expect(fatal, f.path).toBeUndefined();
      const eslintCount = msgs.length ? Number(/T-49: (\d+) /.exec(msgs[0].message)![1]) : 0;
      expect(eslintCount, f.path).toBe(counts[f.path] ?? 0);
    }
    expect(counts['src/a.tsx']).toBe(4); // bg-gray-50, p-[7px], grid-flow-dense, rotate-3 (not the compared "bg-red-1")
    expect(counts['src/b.tsx']).toBe(2); // text-gray-500, z-[999] (not gap-${n} or w-${n}x)
  });

  it('the plant: a set without the kit classes counts every token', async () => {
    const { scanRawUtilities } = await import('../src/rails/drift');
    expect(scanRawUtilities('p.tsx', '<div className="flex min-w-0" />', { has: () => false }).map((h) => h.token)).toEqual(['flex', 'min-w-0']);
    expect(scanRawUtilities('p.tsx', '<div className="flex min-w-0" />', classes.strataSet())).toEqual([]);
  });
});

