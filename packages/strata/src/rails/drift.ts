/**
 * Drift rules: what "off the design language" looks like in source.
 *
 * These are the rules a tree does **not** meet yet, so they are counted, not
 * failed: a test of yours compares `count`'s per-file counts with a baseline
 * file and fails only when a file gets worse or a new file starts drifting.
 * Existing violations are a queue, reported as a warning.
 *
 * Pure functions over the TypeScript AST, so the rules are unit-tested
 * against fixtures (`drift.test.ts`) rather than trusted.
 */
import ts from 'typescript';

export type DriftRule =
  | 'colour-literal'
  | 'px-literal'
  | 'raw-button'
  | 'raw-table'
  | 'badge-markup'
  | 'title-case-label'
  | 'service-name-label'
  | 'raw-input'
  | 'raw-select'
  | 'raw-textarea'
  | 'black-white-literal'
  | 'dark-variant'
  | 'off-scale-shadow'
  | 'handrolled-focus-ring';

export const RULES: Record<DriftRule, { title: string; instead: string }> = {
  'colour-literal': { title: 'A hex, rgb() or hsl() colour in a component', instead: 'Name a role: a token class (`text-ink-muted`, `bg-danger-bg`) or `var(--token)`; chart series take `--chart-n`.' },
  'px-literal': { title: 'A pixel size outside the scale (an arbitrary `p-[…px]`, `style={{ padding: 12 }}`)', instead: 'Use the spacing and type scale (`p-2`, `text-small`, `gap-inline`); geometry (width, height) is exempt.' },
  'raw-button': { title: 'A raw `<button>` element', instead: '`Button` / `LinkButton` (size="icon" for a glyph), `MenuItem`, `NavItem`, `ClickableCard`, `Tabs`, `SegmentedControl`.' },
  'raw-table': { title: 'A raw `<table>` element', instead: '`DataTable` (or `KeyValues` for one object\'s facts).' },
  'badge-markup': { title: 'A hand-drawn tag or badge (`<span className="rounded … text-xs px-… bg-…-bg">`)', instead: '`StatusTag` for a state, `TypeTag` for what a thing is.' },
  'title-case-label': { title: 'A label, title or button in Title Case', instead: 'Sentence case: "Create bucket", not "Create Bucket". Proper nouns and acronyms keep their capitals.' },
  'service-name-label': { title: 'An internal codename in a label or crumb (opt-in: `DriftOptions.codenames`)', instead: 'Name the reader\'s object or the page: "Apps", "Code", "Resources".' },
  // Raw controls the kit has a component for.
  'raw-input': { title: 'A raw `<input>` (other than type="hidden")', instead: '`Input` / `TextField` (with `prefix` for a search glyph), `Checkbox`, `Radio`, `Switch`, `FileInput`, `Slider`.' },
  'raw-select': { title: 'A raw `<select>`', instead: '`Select` (native, size it with `containerClassName`), `Listbox` or `SearchSelect`.' },
  'raw-textarea': { title: 'A raw `<textarea>`', instead: '`Textarea`.' },
  'black-white-literal': { title: 'A black or white colour class (`bg-black/30`, `text-white`)', instead: 'A role: `bg-scrim` behind a dialog, `bg-panel` / `bg-raised` for a surface, `text-action-fg` on the action fill.' },
  'dark-variant': { title: 'A `dark:` variant in a component', instead: 'A token that already has its dark value; `dark:prose-invert` is exempt.' },
  'off-scale-shadow': { title: 'A shadow other than the one elevation (`shadow-sm` … `shadow-2xl`, `shadow-inner`)', instead: '`shadow-raised` on something that floats (`bg-raised`); nothing in the page has a shadow.' },
  'handrolled-focus-ring': { title: 'A hand-rolled focus ring (`focus:ring-2`, `focus-visible:ring-accent`)', instead: 'The global focus outline, or `control-focus` on a text control; a kit component already has its focus state.' },
};

export interface DriftHit { rule: DriftRule; line: number; text: string }

const COLOUR = /(^|[\s:(,'"`=])(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-zA-Z_-])|(?:rgba?|hsla?)\(\s*\d)/;
/** Only the scale utilities: type, spacing, radius, leading, tracking. Width/height/position are geometry. */
const PX_CLASS = /(?:^|[\s"'`:])!?-?(?:text|p[xytbrlse]?|m[xytbrlse]?|gap(?:-[xy])?|space-[xy]|rounded(?:-[a-z]{1,2})?|leading|tracking)-\[-?\d*\.?\d+px\]/;
const STYLE_SCALE_PROPS = /^(fontSize|lineHeight|letterSpacing|padding|paddingTop|paddingBottom|paddingLeft|paddingRight|paddingInline|paddingBlock|margin|marginTop|marginBottom|marginLeft|marginRight|marginInline|marginBlock|gap|rowGap|columnGap|borderRadius)$/;
const BADGE_TINT = /\bbg-(?:success|warning|danger|info|neutral)-bg\b|\bbg-sunken\b|\bbg-accent-weak\b/;
const COPY_ATTRS = /^(label|title|aria-label|placeholder|header|heading|emptyLabel|actionLabel|submitLabel|confirmLabel)$/;
const COPY_PROPS = /^(label|title|header|heading|crumb|name)$/;
const COPY_TAGS = new Set(['button', 'Button', 'LinkButton', 'th', 'label', 'h1', 'h2', 'h3', 'h4', 'legend', 'MenuItem', 'NavItem', 'SectionTitle', 'Tab']);
/**
 * Options for `scanSource` and `count`. `codenames` turns on the
 * service-name-label rule: your internal service names, which a reader should
 * never see in a label ("Open Atlas" → "Open the catalog"). They also keep
 * their capital in the sentence-case check, where they are counted once, by
 * that rule. Without it the rule finds nothing. `properNouns` are your
 * product's own names ("Workbench"), which keep their capital in the
 * sentence-case check without being flagged as codenames.
 */
export interface DriftOptions { codenames?: readonly string[]; properNouns?: readonly string[] }

const codenameRe = (names: readonly string[] = []): RegExp | null => (names.length
  ? new RegExp(`\\b(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`) : null);
// Class-string rules: a token boundary on each side, so `shadow-raised`,
// `text-white-space` or a word in a sentence do not count.
const B = `(?:^|[\\s'"\`:!])`;
const E = `(?=$|[\\s'"\`])`;
const BLACK_WHITE = new RegExp(`${B}-?(?:bg|text|border|ring|ring-offset|from|via|to|fill|stroke|divide|outline|decoration|placeholder|caret|accent)-(?:black|white)(?:\\/\\d+|\\/\\[[^\\]]+\\])?${E}`, 'g');
const DARK_VARIANT = /(?:^|[\s'"`:])dark:(?!prose-invert(?=$|[\s'"`]))[!-]?[a-z]/g;
const OFF_SHADOW = new RegExp(`${B}shadow-(?:sm|md|lg|xl|2xl|inner)${E}`, 'g');
const FOCUS_RING = /(?:^|[\s'"`])(?:[a-z-]+:)*(?:focus|focus-visible|focus-within|group-focus|group-focus-visible|peer-focus):ring(?!-0(?=$|[\s'"`]))(?:-[0-9a-z/.[\]-]+)?(?=$|[\s'"`])/g;
const matches = (re: RegExp, t: string) => (t.match(re) ?? []).length;

const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'to', 'for', 'with', 'by', 'at', 'from', 'as', 'vs', 'via', 'per', 'into', 'is', 'not', 'no']);
/** Proper nouns and product names that keep their capitals in sentence case. */
export const PROPER = new Set([
  'GitHub', 'GitLab', 'Bitbucket', 'Google', 'Microsoft', 'Azure', 'Amazon', 'Kubernetes', 'Helm', 'Docker', 'Git',
  'Go', 'Maven', 'Gradle', 'PyPI', 'Python', 'Node', 'JavaScript', 'TypeScript', 'Rust', 'Java', 'Slack', 'Stripe', 'Linux', 'Windows', 'Vault',
  'Postgres', 'PostgreSQL', 'Redis', 'Valkey', 'MinIO', 'Ceph', 'OpenAI', 'Anthropic', 'Claude', 'Gemini', 'Llama', 'Mistral', 'OpenRouter', 'Prometheus',
  'Grafana', 'Loki', 'Okta', 'Entra', 'Jira', 'Linear', 'Figma', 'Terraform', 'Cloudflare', 'Vercel', 'Cassandra', 'Kafka', 'Atlassian',
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'I', 'Markdown', 'WireGuard', 'Ollama',
]);
/** Proper names of more than one word: "Hugging Face" keeps both capitals, "Reset Face Id" does not. */
export const PROPER_PHRASES = ['Hugging Face'];

/** True for "Create New Bucket", false for "Create bucket", "Open in GitHub", "API keys". */
export function isTitleCase(raw: string, keep: readonly string[] = []): boolean {
  const s = raw.trim();
  if (!s || /[.!?:]$/.test(s) || /[{}<>=/\\_]|\$\{/.test(s)) return false;
  // "Go to Files", "Show in Files": a destination's name is the page's title, which keeps its capital.
  if (/^(Go to|Back to|Show in|Open in) \S+( \S+)?$/.test(s)) return false;
  // A many-word proper name counts as one kept word (the stand-in is skipped like any word with a digit).
  const text = [...PROPER_PHRASES, ...keep.filter((k) => /\s/.test(k))].reduce((t, phrase) => t.split(phrase).join('Kept1'), s);
  const words = text.split(/\s+/).map((w) => w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '')).filter(Boolean);
  if (words.length < 2 || words.length > 7) return false;
  if (!/^[A-Z]/.test(words[0])) return false;
  let capital = 0;
  let lower = 0;
  for (const w of words.slice(1)) {
    // A service name is counted by its own rule (service-name-label), not twice.
    if (/\d/.test(w) || PROPER.has(w) || keep.includes(w) || /^[A-Z0-9]{2,}s?$/.test(w) || /^[A-Z][a-z]*[A-Z]/.test(w)) continue;
    if (SMALL.has(w.toLowerCase())) { if (/^[A-Z]/.test(w)) capital++; continue; }
    if (/^[A-Z]/.test(w)) capital++;
    else lower++;
  }
  return capital > 0 && lower === 0;
}

function tagOf(n: ts.Node): string | undefined {
  if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) return n.tagName.getText();
  return undefined;
}

function classText(n: ts.JsxOpeningElement | ts.JsxSelfClosingElement): string {
  const a = n.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === 'className') as ts.JsxAttribute | undefined;
  if (!a?.initializer) return '';
  return a.initializer.getText();
}

function stringsIn(n: ts.Node): { text: string; node: ts.Node }[] {
  const out: { text: string; node: ts.Node }[] = [];
  const walk = (c: ts.Node) => {
    if (ts.isStringLiteral(c) || ts.isNoSubstitutionTemplateLiteral(c)) out.push({ text: c.text, node: c });
    else if (ts.isTemplateExpression(c)) {
      out.push({ text: c.head.text, node: c });
      c.templateSpans.forEach((s) => out.push({ text: s.literal.text, node: c }));
      c.templateSpans.forEach((s) => walk(s.expression));
    } else if (ts.isConditionalExpression(c) || ts.isBinaryExpression(c) || ts.isParenthesizedExpression(c) || ts.isJsxExpression(c)) {
      ts.forEachChild(c, walk);
    }
  };
  walk(n);
  return out;
}

/** Every rule's hits in one source file. */
export function scanSource(fileName: string, source: string, opts: DriftOptions = {}): DriftHit[] {
  const SERVICE = codenameRe(opts.codenames);
  const keep = [...(opts.codenames ?? []), ...(opts.properNouns ?? [])];
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const hits: DriftHit[] = [];
  const line = (n: ts.Node) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  const push = (rule: DriftRule, n: ts.Node, text: string) => hits.push({ rule, line: line(n), text: text.replace(/\s+/g, ' ').slice(0, 100) });
  const copy = (n: ts.Node, text: string) => {
    if (SERVICE?.test(text)) push('service-name-label', n, text);
    if (isTitleCase(text, keep)) push('title-case-label', n, text);
  };

  const visit = (n: ts.Node) => {
    // Colour and px literals in any string that is not an import path or an href.
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      const p = n.parent;
      const inImport = p && (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || (ts.isCallExpression(p) && p.expression.kind === ts.SyntaxKind.ImportKeyword));
      const attrName = p && ts.isJsxAttribute(p) ? p.name.getText() : '';
      if (!inImport && !/^(href|to|id|htmlFor|key|data-[a-z-]+)$/.test(attrName)) {
        const t = n.text;
        if (COLOUR.test(t)) push('colour-literal', n, t);
        if (PX_CLASS.test(t)) push('px-literal', n, t);
        for (let i = matches(BLACK_WHITE, t); i > 0; i--) push('black-white-literal', n, t);
        for (let i = matches(DARK_VARIANT, t); i > 0; i--) push('dark-variant', n, t);
        for (let i = matches(OFF_SHADOW, t); i > 0; i--) push('off-scale-shadow', n, t);
        // One per string: `focus:outline-none focus:ring-2 focus:ring-accent` is one ring.
        if (matches(FOCUS_RING, t) > 0) push('handrolled-focus-ring', n, t);
      }
    }

    // Inline style scale properties in px.
    if (ts.isPropertyAssignment(n) && STYLE_SCALE_PROPS.test(n.name.getText())) {
      let o: ts.Node | undefined = n.parent;
      let inStyle = false;
      for (let i = 0; o && i < 4; i++, o = o.parent) {
        if (ts.isJsxAttribute(o) && o.name.getText() === 'style') { inStyle = true; break; }
      }
      const init = n.initializer;
      const px = (ts.isNumericLiteral(init) && Number(init.text) !== 0)
        || ((ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) && /\d+(\.\d+)?px/.test(init.text) && !/\b(env|var|calc)\(/.test(init.text));
      if (inStyle && px) push('px-literal', n, n.getText());
    }

    const tag = tagOf(n);
    if (tag && (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n))) {
      if (tag === 'button') push('raw-button', n, '<button>');
      if (tag === 'table') push('raw-table', n, '<table>');
      if (tag === 'select') push('raw-select', n, '<select>');
      if (tag === 'textarea') push('raw-textarea', n, '<textarea>');
      if (tag === 'input') {
        const type = n.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === 'type') as ts.JsxAttribute | undefined;
        if (type?.initializer?.getText() !== '"hidden"') push('raw-input', n, '<input>');
      }
      if (tag === 'span') {
        const cls = classText(n);
        if (/\brounded(-sm|-md|-full)?\b/.test(cls) && /\btext-xs\b/.test(cls) && /\bpx-/.test(cls) && BADGE_TINT.test(cls)) push('badge-markup', n, cls);
      }
      for (const a of n.attributes.properties) {
        if (!ts.isJsxAttribute(a) || !a.initializer || !COPY_ATTRS.test(a.name.getText())) continue;
        for (const s of stringsIn(a.initializer)) copy(s.node, s.text);
      }
    }

    // Text directly inside a button, a heading, a header cell, a label.
    if (ts.isJsxText(n)) {
      const parent = n.parent;
      const opening = ts.isJsxElement(parent) ? parent.openingElement.tagName.getText() : '';
      const t = n.getText().trim();
      if (t && COPY_TAGS.has(opening)) copy(n, t);
      else if (t && SERVICE?.test(t) && ts.isJsxElement(parent)) {
        // Service names are policed in any visible text, not only labels.
        push('service-name-label', n, t);
      }
    }

    // `{ label: 'Pull Requests' }` — nav items, tabs, columns, crumbs.
    if (ts.isPropertyAssignment(n) && COPY_PROPS.test(n.name.getText())
      && (ts.isStringLiteral(n.initializer) || ts.isNoSubstitutionTemplateLiteral(n.initializer))) {
      const name = n.name.getText();
      const t = n.initializer.text;
      // `name:` is copy only on an object that also has a route — a nav item.
      const isNav = name !== 'name' || (ts.isObjectLiteralExpression(n.parent) && n.parent.properties.some((p) => p.name && /^(to|href|path)$/.test(p.name.getText())));
      if (isNav) copy(n.initializer, t);
    }

    ts.forEachChild(n, visit);
  };
  visit(sf);
  return hits;
}

/**
 * Paths (relative to your project root) the drift rules skip. Empty by
 * default: tests, `.d.ts`, `*.generated.*` and `*.docs.ts` files are always
 * skipped. Pass your own prefixes to `inScope`/`count`/`countStates` for a
 * folder of wrappers or generated code (`['src/ui/kit/', 'src/gen/']`).
 */
export const DRIFT_EXCLUDE: readonly string[] = [];

/** Files the rules apply to: application source, not the kit, tests or generated files. */
export function inScope(path: string, exclude: readonly string[] = DRIFT_EXCLUDE): boolean {
  if (!/^src\/.*\.(ts|tsx)$/.test(path)) return false;
  if (/\.(test|spec)\.(ts|tsx)$/.test(path) || /\.d\.ts$/.test(path) || /\.generated\./.test(path) || /\.docs\.ts$/.test(path)) return false;
  if (exclude.some((prefix) => path.startsWith(prefix))) return false; // the caller's own prefixes: wrappers, generated code
  return true;
}

export type DriftCounts = Partial<Record<DriftRule, Record<string, number>>>;

export function count(
  files: { path: string; source: string }[],
  exclude: readonly string[] = DRIFT_EXCLUDE,
  opts: DriftOptions = {},
): { counts: DriftCounts; hits: Record<string, DriftHit[]> } {
  const counts: DriftCounts = {};
  const hits: Record<string, DriftHit[]> = {};
  for (const f of files) {
    if (!inScope(f.path, exclude)) continue;
    const h = scanSource(f.path, f.source, opts);
    if (!h.length) continue;
    hits[f.path] = h;
    for (const x of h) {
      const byFile = (counts[x.rule] ??= {});
      byFile[f.path] = (byFile[f.path] ?? 0) + 1;
    }
  }
  return { counts, hits };
}

/* --------------------------------------------------------------------------
 * The state and fold rules. Opt-in, separate from `RULES` and `scanSource`,
 * so an existing baseline (its keys and counts) is unchanged until
 * it switches these on with its own baseline, usually after running
 * `codemod-states` over the tree.
 */

export type StateDriftRule = 'loading-ternary' | 'folded-component';

export const STATE_RULES: Record<StateDriftRule, { title: string; instead: string }> = {
  'loading-ternary': {
    title: 'A loading branch beside the component (`loading ? <Skeleton/> : <DataTable/>`, `{loading && <Spinner/>}`)',
    instead: 'Pass the component `state` (`state={loading ? \'loading\' : \'ready\'}`) or wrap the read in `AsyncRegion placeholder`; it draws its own shape on the kit clock. `scripts/codemod-states.mjs` rewrites the plain cases.',
  },
  'folded-component': {
    title: 'A component folded in Strata 0.2.0 (`Card`, `Panel`, `EmptyState`, `Modal`, …)',
    instead: 'Its replacement in `DEPRECATIONS` (`@iluisa/strata/kit`): Surface, Section, List, StateMessage, Dialog, Drawer, Menu, Toolbar, CopyButton, Progress.',
  },
};

export interface StateDriftHit { rule: StateDriftRule; line: number; text: string }

/** A JSX branch that stands in for loading: a skeleton, a spinner, a loading row. */
const LOADING_TAG = /^(?:Skeleton\w*|Spinner|Loader\w*|Loading\w*|\w*Placeholder)$/;
/** A condition that is a loading flag. */
const LOADING_COND = /\b(?:\w*[lL]oading\w*|\w*[pP]ending|\w*[fF]etching\w*)\b/;

function unwrap(n: ts.Node): ts.Node {
  let x = n;
  while (ts.isParenthesizedExpression(x)) x = x.expression;
  return x;
}

function jsxTag(n: ts.Node): string | undefined {
  const x = unwrap(n);
  if (ts.isJsxSelfClosingElement(x)) return x.tagName.getText();
  if (ts.isJsxElement(x)) return x.openingElement.tagName.getText();
  return undefined;
}

/**
 * The state and fold hits in one source file. `folded` is the list of folded names (the
 * kit's `FOLDED_NAMES`); a consumer may pass a subset while it migrates.
 */
export function scanStates(fileName: string, source: string, folded: readonly string[]): StateDriftHit[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const fold = new Set(folded);
  const hits: StateDriftHit[] = [];
  const push = (rule: StateDriftRule, n: ts.Node) => hits.push({
    rule, line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, text: n.getText(sf).replace(/\s+/g, ' ').slice(0, 100),
  });
  const visit = (n: ts.Node) => {
    if (ts.isConditionalExpression(n) && LOADING_COND.test(n.condition.getText(sf))) {
      const t = jsxTag(n.whenTrue);
      if (t && LOADING_TAG.test(t)) push('loading-ternary', n);
    } else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && LOADING_COND.test(n.left.getText(sf))) {
      const t = jsxTag(n.right);
      if (t && LOADING_TAG.test(t)) push('loading-ternary', n);
    }
    if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && fold.has(n.tagName.getText(sf))) push('folded-component', n);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return hits;
}

export type StateDriftCounts = Partial<Record<StateDriftRule, Record<string, number>>>;

/** Per-rule, per-file counts of the state and fold rules, for a consumer's baseline. */
export function countStates(
  files: { path: string; source: string }[],
  folded: readonly string[],
  exclude: readonly string[] = DRIFT_EXCLUDE,
): { counts: StateDriftCounts; hits: Record<string, StateDriftHit[]> } {
  const counts: StateDriftCounts = {};
  const hits: Record<string, StateDriftHit[]> = {};
  for (const f of files) {
    if (!inScope(f.path, exclude)) continue;
    const h = scanStates(f.path, f.source, folded);
    if (!h.length) continue;
    hits[f.path] = h;
    for (const x of h) {
      const byFile = (counts[x.rule] ??= {});
      byFile[f.path] = (byFile[f.path] ?? 0) + 1;
    }
  }
  return { counts, hits };
}

// ---------------------------------------------------------------------------
// T-49 counted: class tokens outside the Strata set, per file, for a baseline.
// The same tokens as `strata/no-new-raw-utilities` (`rails/classes.cjs`), so
// a baseline written from `countRawUtilities` is the one the lint rule reads.

/** The Strata set: the shipped `css/classes.json` names, your declared classes, your prefixes. */
export interface ClassSet { has(token: string): boolean }

export interface RawUtilityHit { token: string; line: number }

const COMPARE_OPS = new Set([ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken]);

/** The whole words of a fragment; a word glued to a template expression is left out. */
function wordsOf(text: string, glueStart: boolean, glueEnd: boolean): string[] {
  const words = text.split(/\s+/);
  if (glueStart) words[0] = '';
  if (glueEnd) words[words.length - 1] = '';
  return words.filter(Boolean);
}

/** Every class token outside `set` under a `className` attribute of one source file. */
export function scanRawUtilities(fileName: string, source: string, set: ClassSet): RawUtilityHit[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const hits: RawUtilityHit[] = [];
  const add = (text: string, n: ts.Node, glueStart: boolean, glueEnd: boolean) => {
    const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
    for (const token of wordsOf(text, glueStart, glueEnd)) if (!set.has(token)) hits.push({ token, line });
  };
  const walk = (c: ts.Node): void => {
    if (ts.isBinaryExpression(c) && COMPARE_OPS.has(c.operatorToken.kind)) return;
    if (ts.isStringLiteral(c) || ts.isNoSubstitutionTemplateLiteral(c)) return add(c.text, c, false, false);
    if (ts.isTemplateExpression(c)) {
      add(c.head.text, c.head, false, !/\s$/.test(c.head.text));
      for (const s of c.templateSpans) {
        const tail = ts.isTemplateTail(s.literal);
        add(s.literal.text, s.literal, !/^\s/.test(s.literal.text), !tail && !/\s$/.test(s.literal.text));
      }
      c.templateSpans.forEach((s) => walk(s.expression));
      return;
    }
    ts.forEachChild(c, walk);
  };
  const visit = (n: ts.Node): void => {
    if (ts.isJsxAttribute(n) && n.name.getText(sf) === 'className' && n.initializer) walk(n.initializer);
    else ts.forEachChild(n, visit);
  };
  visit(sf);
  return hits;
}

/** Per-file counts of class tokens outside the Strata set: the baseline `strata/no-new-raw-utilities` reads. Files at 0 are left out. */
export function countRawUtilities(
  files: { path: string; source: string }[],
  set: ClassSet,
  exclude: readonly string[] = DRIFT_EXCLUDE,
): { counts: Record<string, number>; hits: Record<string, RawUtilityHit[]> } {
  const counts: Record<string, number> = {};
  const hits: Record<string, RawUtilityHit[]> = {};
  for (const f of files) {
    if (!inScope(f.path, exclude)) continue;
    const h = scanRawUtilities(f.path, f.source, set);
    if (!h.length) continue;
    counts[f.path] = h.length;
    hits[f.path] = h;
  }
  return { counts, hits };
}
