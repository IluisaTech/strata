/**
 * Strata taste rails: the mechanically checkable rules of
 * `TASTE.md` as one ESLint plugin. Every report reads
 *
 *   T-xx: <rule>. Use <right pattern>.
 *
 * so a person or a model can find the rule in TASTE.md by its id and knows
 * the fix from the message alone. Flat config (ESLint >= 8.57):
 *
 *   const { tastePlugin, tasteConfig } = require('@iluisa/strata/rails/eslint');
 *   module.exports = [tasteConfig({ files: ['src/**\/*.tsx'] })];
 *
 * The rules apply to code that *uses* the kit, never to the kit itself (the
 * kit is where the raw elements are spelled once). Rules marked `heuristic`
 * in RULE_META are warnings in `recommended`: they read a shape that is
 * almost always the wrong thing, and a reviewer decides the rest.
 */
'use strict';

const { isTitleCase, bannedWords } = require('./taste-copy.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { strataSet, rawTokens } = require('./classes.cjs');

/** What Strata 0.2.0 folded, and the replacement (kept equal to src/kit/deprecations.ts by a test). */
const FOLDED_USE = {
  EmptyState: 'StateMessage kind="empty"',
  NotAvailable: 'StateMessage kind="unconfigured"',
  UnconfiguredState: 'StateMessage kind="unconfigured"',
  Skeleton: 'AsyncRegion placeholder, or the component\'s own state="loading"',
  Card: 'Surface frame="none"',
  Panel: 'Surface title=… status=… actions=…',
  Well: 'Surface frame="sunken"',
  SectionCard: 'Surface title=… description=… actions=…',
  ChartCard: 'Surface title=… actions=…',
  ClickableCard: 'Surface onClick=… selected=…',
  ResourceCard: 'Surface href=… title=… status=…',
  SectionTitle: 'Section title=… actions=…',
  DetailSection: 'Section title=… ruled',
  AttentionList: 'List preset="attention"',
  CheckList: 'List preset="checks"',
  OfferList: 'List',
  DiffRows: 'List preset="diff"',
  ReorderList: 'List reorderable onReorder=…',
  TableFrame: 'DataTable',
  DetailGrid: 'KeyValues',
  DetailGridFull: 'KeyValue span="full"',
  SentenceRows: 'KeyValues variant="sentence"',
  Term: 'KeyValues variant="sentence"',
  TransferProgress: 'Progress value=… eta=…',
  Modal: 'Dialog kind="form"',
  TypedConfirm: 'Dialog kind="confirm" requireText=…',
  SidePanel: 'Drawer',
  MenuButton: 'Menu',
  PageActions: 'Toolbar',
  CopyCommandButton: 'CopyButton variant="text"',
};

// ---------------------------------------------------------------------------
// AST helpers (ESTree + JSX, as @typescript-eslint/parser produces them)

function nameOf(n) {
  if (!n) return '';
  if (n.type === 'JSXIdentifier') return n.name;
  if (n.type === 'JSXMemberExpression') return `${nameOf(n.object)}.${nameOf(n.property)}`;
  if (n.type === 'JSXNamespacedName') return `${n.namespace.name}:${n.name.name}`;
  return '';
}
const tagOf = (opening) => nameOf(opening.name);
const attrName = (a) => (a.type === 'JSXAttribute' ? nameOf(a.name) : '');
function attr(opening, name) {
  return opening.attributes.find((a) => attrName(a) === name);
}
/** A string-valued attribute's text (`x="…"`, `x={'…'}`, `x={`…`}` with no expressions), else undefined. */
function attrString(a) {
  if (!a || !a.value) return undefined;
  const v = a.value.type === 'JSXExpressionContainer' ? a.value.expression : a.value;
  if (v.type === 'Literal' && typeof v.value === 'string') return v.value;
  if (v.type === 'TemplateLiteral' && v.expressions.length === 0) return v.quasis[0].value.cooked;
  return undefined;
}
/** Every string fragment under a node (literals and template chunks), with the node that holds it. */
function stringsUnder(node) {
  const out = [];
  const seen = new Set();
  const walk = (n) => {
    if (!n || typeof n !== 'object' || seen.has(n)) return;
    seen.add(n);
    if (n.type === 'Literal' && typeof n.value === 'string') { out.push({ text: n.value, node: n }); return; }
    if (n.type === 'TemplateElement') { out.push({ text: n.value.cooked || '', node: n }); return; }
    for (const k of Object.keys(n)) {
      if (k === 'parent' || k === 'loc' || k === 'range') continue;
      const c = n[k];
      if (Array.isArray(c)) c.forEach(walk);
      else if (c && typeof c.type === 'string') walk(c);
    }
  };
  walk(node);
  return out;
}
const classAttr = (opening) => attr(opening, 'className');
const classText = (opening) => {
  const a = classAttr(opening);
  return a && a.value ? stringsUnder(a.value).map((s) => s.text).join(' ') : '';
};
/** Is this string literal an import path, or an href/id/key-like attribute, where class rules do not apply? */
function isNonClassString(node) {
  const p = node.parent;
  if (!p) return false;
  if (p.type === 'ImportDeclaration' || p.type === 'ExportNamedDeclaration' || p.type === 'ExportAllDeclaration' || p.type === 'ImportExpression') return true;
  if (p.type === 'JSXAttribute' && /^(href|to|id|htmlFor|key|src|data-[a-z-]+)$/.test(attrName(p))) return true;
  if (p.type === 'Property' && p.key === node) return true;
  return false;
}

const report = (context, node, id, rule, use) => context.report({ node, message: `${id}: ${rule}. Use ${use}.` });

// ---------------------------------------------------------------------------
// Class-string patterns (the token layer)

const PALETTE = '(?:gray|brand|primary|surface|tertiary|emerald|green|teal|lime|amber|yellow|orange|red|rose|blue|sky|indigo|cyan|purple|violet|fuchsia|pink|slate|zinc|stone|neutral)';
const UTIL = '(?:text|bg|border|ring|divide|from|to|via|outline|decoration|placeholder|caret|accent|fill|stroke)';
const RAW_PALETTE = new RegExp(`(?:^|\\s)(?:[a-z-]+:)*${UTIL}-(${PALETTE})-(?:[0-9]{2,3}|light|dark)(?:\\/[0-9]{1,3})?(?=\\s|$)`, 'g');
const GREEN_HUE = /^(?:emerald|green|teal|lime)$/;
const COLOUR_LITERAL = /(^|[\s:(,'"`=])(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-zA-Z_-])|(?:rgba?|hsla?)\(\s*\d)/;
const B = '(?:^|[\\s\'"`:!])';
const E = '(?=$|[\\s\'"`])';
const BLACK_WHITE = new RegExp(`${B}-?(?:bg|text|border|ring|from|via|to|fill|stroke|divide|outline)-(?:black|white)(?:\\/\\d+)?${E}`);
const ARBITRARY_TYPE = /(?:^|[\s"'`:])text-\[[0-9.]+(?:px|rem)\]/;
const PX_SCALE = /(?:^|[\s"'`:])!?-?(?:p[xytbrlse]?|m[xytbrlse]?|gap(?:-[xy])?|space-[xy]|rounded(?:-[a-z]{1,2})?|leading|tracking)-\[-?\d*\.?\d+px\]/;
const UPPERCASE = /(^|\s)uppercase(\s|$)/;
const OFF_SHADOW = new RegExp(`${B}shadow-(?:sm|md|lg|xl|2xl|inner)${E}`);
const DARK_VARIANT = /(?:^|[\s'"`:])dark:(?!prose-invert(?=$|[\s'"`]))[!-]?[a-z]/;
// A hand ring (`focus-visible:ring-2`, also on a pseudo-element: `focus-visible:after:ring-2`),
// or the global outline switched off on focus (`focus-visible:outline-none`).
const FOCUS_RING = /(?:^|[\s'"`])(?:[a-z-]+:)*(?:focus|focus-visible|focus-within):(?:[a-z-]+:)*(?:ring(?!-0(?=$|[\s'"`]))(?:-[0-9a-z/.[\]-]+)?|outline-none)(?=$|[\s'"`])/;
const SUCCESS_TOKEN = /(?:^|[\s:])(?:text|bg|border|fill|stroke|ring|decoration)-success(?:-bg|-border)?(?:\/\d+)?(?=\s|$)/;
const HAND_LOADING = /(?:^|[\s:])animate-(?:spin|pulse)(?=\s|$)/;
const HAND_BOX = /\brounded(?:-md|-lg|-xl)?\b/;
const HAND_BOX_EDGE = /(?:^|\s)border(?:\s|$)/;
const HAND_BOX_FILL = /\b(?:border-edge|bg-surface|bg-panel|bg-raised)\b/;
const BADGE_TINT = /\bbg-(?:success|warning|danger|info|neutral|violet)-bg\b|\bbg-sunken\b|\bbg-accent-weak\b/;

// Copy: what is a label, a title or a heading.
const COPY_ATTRS = /^(label|title|aria-label|placeholder|header|heading|emptyLabel|actionLabel|submitLabel|confirmLabel|primaryLabel|cancelLabel)$/;
const COPY_PROPS = /^(label|title|header|heading|crumb)$/;
const COPY_TAGS = new Set(['button', 'Button', 'LinkButton', 'th', 'label', 'h1', 'h2', 'h3', 'h4', 'legend', 'MenuItem', 'NavItem', 'Tab', 'Section', 'PageHeading']);

/** Walk every copy string in a file once and hand it to `check(text, node)`. */
function copyVisitors(check) {
  return {
    JSXOpeningElement(n) {
      for (const a of n.attributes) {
        if (a.type !== 'JSXAttribute' || !a.value || !COPY_ATTRS.test(attrName(a))) continue;
        for (const s of stringsUnder(a.value)) check(s.text, s.node, false);
      }
    },
    JSXText(n) {
      const t = n.value.trim();
      if (!t) return;
      const p = n.parent;
      const tag = p && p.type === 'JSXElement' ? tagOf(p.openingElement) : '';
      check(t, n, !COPY_TAGS.has(tag));
    },
    Property(n) {
      if (n.key && (n.key.name || n.key.value) && COPY_PROPS.test(n.key.name || n.key.value)
        && n.value && n.value.type === 'Literal' && typeof n.value.value === 'string') check(n.value.value, n.value, false);
    },
  };
}

// ---------------------------------------------------------------------------
// The rules. `id` is the TASTE.md rule; `heuristic` rules warn in `recommended`.

const RULE_META = {};
const rules = {};
function rule(name, id, heuristic, create, schema = [], off = false) {
  RULE_META[name] = off ? { id, heuristic, off } : { id, heuristic };
  rules[name] = { meta: { type: 'suggestion', docs: { description: `${id} (TASTE.md)`, url: `TASTE.md#${id.toLowerCase()}` }, schema }, create };
}

/** Run `fn(text, node)` on every class-bearing string in the file (not import paths, hrefs, ids, object keys). */
const eachString = (fn) => ({
  Literal(n) { if (typeof n.value === 'string' && !isNonClassString(n)) fn(n.value, n); },
  TemplateElement(n) { fn(n.value.cooked || '', n); },
});

rule('colour-role', 'T-01', false, (context) => eachString((t, n) => {
  RAW_PALETTE.lastIndex = 0;
  let m;
  while ((m = RAW_PALETTE.exec(t))) {
    if (GREEN_HUE.test(m[1])) continue; // T-02 reports greens with its own message
    return report(context, n, 'T-01', 'Colour is a role, never a palette step', 'a token class: ink / ink-muted / ink-faint, canvas / surface / raised, edge, accent, action, or a tone (success | warning | danger | info | neutral | violet)');
  }
  const lit = t.match(COLOUR_LITERAL);
  // "invoices #142", "PR #12": a number after a word is a reference, not a colour.
  const isReference = lit && /^#\d+$/.test(lit[2] || '') && /\w\s$/.test(t.slice(0, lit.index + lit[1].length));
  if (lit && !isReference) return report(context, n, 'T-01', 'Colour is a role, never a hex, rgb() or hsl() literal', 'a token class or var(--token); chart series take --chart-n');
  if (BLACK_WHITE.test(t)) return report(context, n, 'T-01', 'Colour is a role, never black or white', 'bg-scrim behind a dialog, bg-surface / bg-raised for a plane, text-action-fg on the action fill');
}));

const GREEN_ACTION_TAGS = /^(Button|LinkButton|button|a|Link|NavItem|h[1-6]|PageHeading|Section|Tabs|Tag|TypeTag|Surface)$/;
rule('green-is-status', 'T-02', false, (context) => ({
  ...eachString((t, n) => {
    RAW_PALETTE.lastIndex = 0;
    let m;
    while ((m = RAW_PALETTE.exec(t))) {
      if (GREEN_HUE.test(m[1])) return report(context, n, 'T-02', 'Green means status only, and never as a palette step', 'StatusTag state="ready" (or a success tone on a status) for a state; the neutral accent (ink) for everything else');
    }
  }),
  JSXOpeningElement(n) {
    const tag = tagOf(n);
    if (!GREEN_ACTION_TAGS.test(tag)) return;
    const tone = attrString(attr(n, 'tone'));
    if (tone === 'success') return report(context, n, 'T-02', `Green means status only; ${tag} is not a status`, 'the neutral accent: Button variant="primary" for the one action, a neutral Tag for a kind');
    if (SUCCESS_TOKEN.test(classText(n))) return report(context, n, 'T-02', `Green means status only; a success colour on ${tag} is decoration`, 'StatusTag beside it for the state, and the neutral accent for the element');
  },
}));

rule('status-by-state', 'T-04', false, (context) => ({
  JSXOpeningElement(n) {
    if (/StatusTag$/.test(tagOf(n)) && attr(n, 'tone')) report(context, n, 'T-04', 'A status takes its colour from the one status map, never a tone', 'StatusTag state="…" (add a new word to status.ts, never a colour on the screen)');
  },
}));

rule('type-scale', 'T-05', false, (context) => ({
  ...eachString((t, n) => {
    if (ARBITRARY_TYPE.test(t)) return report(context, n, 'T-05', 'One type scale, chosen by role; no arbitrary sizes', 'text-display (page title on a landing), text-lg (page title), text-sm (section heading, body), text-small, text-xs (label and meta)');
    if (PX_SCALE.test(t)) return report(context, n, 'T-05', 'Spacing, radius and type come from the scale, never a pixel literal', 'the scale utilities (p-2, gap-3, rounded-md, leading-5); width and height are exempt');
  }),
  Property(n) {
    const key = n.key && (n.key.name || n.key.value);
    if (!/^(fontSize|lineHeight|letterSpacing|padding\w*|margin\w*|gap|rowGap|columnGap|borderRadius)$/.test(key || '')) return;
    let p = n.parent;
    for (let i = 0; p && i < 4; i++, p = p.parent) {
      if (p.type === 'JSXAttribute' && attrName(p) === 'style') {
        const v = n.value;
        const px = (v.type === 'Literal' && typeof v.value === 'number' && v.value !== 0)
          || (v.type === 'Literal' && typeof v.value === 'string' && /\d+(\.\d+)?px/.test(v.value) && !/\b(env|var|calc)\(/.test(v.value));
        if (px) report(context, n, 'T-05', 'Spacing, radius and type come from the scale, never an inline pixel style', 'the scale utilities in className');
        return;
      }
    }
  },
}));

rule('no-uppercase-label', 'T-06', false, (context) => ({
  JSXOpeningElement(n) {
    if (UPPERCASE.test(classText(n))) report(context, n, 'T-06', 'No uppercase micro-labels', 'Section for a heading; a sentence-case label (text-xs text-ink-muted) for a label; nothing when it carried nothing');
  },
}));

/** Your product names from `tasteConfig({ properNouns })` (ESLint `settings.strata.properNouns`). */
const properNouns = (context) => (context.settings && context.settings.strata && context.settings.strata.properNouns) || [];
/**
 * Names T-07 leaves to another rule: your product names, and the codenames
 * `strata/no-codename` reports (`settings.strata.codenames`), whose advice is
 * "remove the name", not "lower-case it".
 */
const keptNames = (context) => [...properNouns(context), ...((context.settings && context.settings.strata && context.settings.strata.codenames) || [])];

/**
 * The codenames `strata/no-codename` is checking in each file, by its source.
 * ESLint creates every rule for a file before it walks the file, so T-07 sees
 * the names however `no-codename` was configured: through `tasteConfig`, or
 * in a `{ rules }` block of its own.
 */
const CODENAMES_IN_FILE = new WeakMap();
const sourceOf = (context) => context.sourceCode || context.getSourceCode();

rule('sentence-case', 'T-07', false, (context) => copyVisitors((t, n, freeText) => {
  // A codename is T-08's to report ("remove it"), so T-07 reads the rest of
  // the string with the name as one kept word: "Open Atlas Settings" still
  // gets T-07 for "Settings" in the same lint run.
  const codename = CODENAMES_IN_FILE.get(sourceOf(context));
  const text = codename ? codenameHits(codename, t).reduceRight((s, h) => s.slice(0, h.index) + 'Kept1' + s.slice(h.index + h.name.length), t) : t;
  if (!freeText && isTitleCase(text, keptNames(context))) report(context, n, 'T-07', `Labels, titles, headers and buttons are sentence case ("${t.slice(0, 40)}")`, 'sentence case: "Create bucket", not "Create Bucket"; proper nouns and acronyms keep their capitals (list your product\'s names in tasteConfig({ properNouns }))');
}));

/**
 * Your own codenames: `'strata/no-codename': ['error', { names: ['Atlas', 'Nimbus'] }]`.
 * With no names the rule checks nothing: only you know your codenames.
 * A name matches as a whole word, in any case ("Open atlas", "ATLAS"), except
 * an all-lower-case word after an article or a possessive ("Upload an atlas",
 * "your atlas"), which is the common noun.
 */
const codenames = (context) => {
  const names = context.options[0] && context.options[0].names;
  if (!names || !names.length) return null;
  return new RegExp(`(?<![\\p{L}\\p{N}])(${names.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
};
const COMMON_NOUN_BEFORE = /\b(?:a|an|the|this|that|these|those|each|every|any|no|one|my|your|our|their|its|his|her)\s+$/i;
/** The codename hits in `t`, as `{ index, name }`, leaving out a common-noun use. */
function codenameHits(re, t) {
  return [...t.matchAll(re)]
    .filter((m) => !(m[1] === m[1].toLowerCase() && COMMON_NOUN_BEFORE.test(t.slice(0, m.index))))
    .map((m) => ({ index: m.index, name: m[1] }));
}
rule('no-codename', 'T-08', false, (context) => {
  const re = codenames(context);
  if (!re) return {};
  CODENAMES_IN_FILE.set(sourceOf(context), re);
  return copyVisitors((t, n) => {
    const hit = codenameHits(re, t)[0];
    if (hit) report(context, n, 'T-08', `No service codenames in labels, crumbs or visible text ("${hit.name}")`, 'a name the reader knows: the object they are looking at, or the page it is on');
  });
}, [{ type: 'object', properties: { names: { type: 'array', items: { type: 'string' } } }, additionalProperties: false }]);

/**
 * Words your product never uses: `'strata/banned-words': ['error', { words: ['whitelist', { word: 'master', use: '"main"' }] }]`.
 * With no words the rule checks nothing: only you know your words.
 * `use` is printed as written after "Use ", so put the quotes in it:
 * `use: '"main"'` reports `Use "main".`; `use: 'main'` reports `Use main.`
 */
rule('banned-words', 'T-09', false, (context) => {
  const words = bannedWords(context.options[0] && context.options[0].words);
  if (!words.length) return {};
  return copyVisitors((t, n) => {
    for (const w of words) if (w.re.test(t)) report(context, n, 'T-09', `A word this product never uses ("${w.word}")`, w.use || 'the word your product uses instead');
  });
}, [{
  type: 'object',
  properties: { words: { type: 'array', items: { anyOf: [{ type: 'string' }, { type: 'object', properties: { word: { type: 'string' }, use: { type: 'string' } }, required: ['word'], additionalProperties: false }] } } },
  additionalProperties: false,
}]);

rule('one-elevation', 'T-11', false, (context) => eachString((t, n) => {
  if (OFF_SHADOW.test(t)) report(context, n, 'T-11', 'One elevation: only a floating thing has a shadow', 'shadow-raised on a floating surface (bg-raised); nothing in the page has a shadow');
}));

rule('no-dark-variant', 'T-12', false, (context) => eachString((t, n) => {
  if (DARK_VARIANT.test(t)) report(context, n, 'T-12', 'No dark: variants; every token already carries its dark value', 'the role token alone (text-ink-muted works in both themes)');
}));

rule('no-focus-ring', 'T-13', false, (context) => eachString((t, n) => {
  if (FOCUS_RING.test(t)) report(context, n, 'T-13', 'No hand-rolled focus rings', 'the global focus outline (kit components already draw it), or control-focus on a custom text control');
}));

const KIT_FOR_TAG = {
  button: 'Button (size="icon" with aria-label for a glyph), Menu, Tabs, SegmentedControl or Surface onClick',
  table: 'DataTable (KeyValues for one record\'s facts)',
  input: 'Input / TextField, Checkbox, Radio, Switch, Slider or FileInput',
  select: 'Select (native, from the kit), Listbox or SearchSelect',
  textarea: 'Textarea (or Field around it)',
  details: 'SectionDisclosure or Disclosure',
  summary: 'SectionDisclosure or Disclosure',
  dialog: 'Dialog (kind="form" or kind="confirm") or Drawer',
  progress: 'Progress (or Meter for an amount of a limit)',
  img: 'Image (alt, and width and height or ratio; decorative for alt="")',
};
rule('use-kit-element', 'T-14', false, (context) => ({
  JSXOpeningElement(n) {
    const tag = tagOf(n);
    if (!KIT_FOR_TAG[tag]) return;
    if (tag === 'input' && attrString(attr(n, 'type')) === 'hidden') return;
    report(context, n, 'T-14', `No raw <${tag}> where the kit has the component`, KIT_FOR_TAG[tag]);
  },
}));

rule('no-handrolled-chrome', 'T-15', false, (context) => ({
  JSXOpeningElement(n) {
    const tag = tagOf(n);
    const cls = classText(n);
    if (/^(div|section|article|aside|li|ul|a)$/.test(tag) && HAND_BOX.test(cls) && HAND_BOX_EDGE.test(cls) && HAND_BOX_FILL.test(cls)) {
      return report(context, n, 'T-15', 'No hand-built bordered box', 'Surface (frame="bordered" | "sunken" | "none"); a top-level table or list is boxed by DataTable / List');
    }
    if (tag === 'span' && /\brounded(?:-sm|-md|-full)?\b/.test(cls) && /\btext-xs\b/.test(cls) && /\bpx-/.test(cls) && BADGE_TINT.test(cls)) {
      return report(context, n, 'T-15', 'No hand-drawn tag or badge', 'StatusTag for a state, TypeTag for what a thing is');
    }
  },
  'FunctionDeclaration, VariableDeclarator'(n) {
    const name = n.id && n.id.name;
    if (!name || !/^[A-Z]\w*(Badge|Chip|Pill)$/.test(name)) return;
    report(context, n.id, 'T-15', `No local primitive (${name}) that draws its own chrome`, 'StatusTag for a state, TypeTag for a kind; grow the kit when neither fits');
  },
}));

rule('no-folded', 'T-16', false, (context) => ({
  JSXOpeningElement(n) {
    const tag = tagOf(n);
    if (Object.prototype.hasOwnProperty.call(FOLDED_USE, tag)) report(context, n, 'T-16', `${tag} was folded in Strata 0.2.0`, FOLDED_USE[tag]);
  },
}));

const LOADING_COND = /\b(?:\w*[lL]oading\w*|\w*[pP]ending|\w*[fF]etching\w*)\b/;
const LOADING_TAG = /^(?:Skeleton\w*|Spinner|Loader\w*|Loading\w*|\w*Placeholder)$/;
rule('state-prop', 'T-17', false, (context) => {
  const src = context.sourceCode || context.getSourceCode();
  const jsxTag = (n) => (n && n.type === 'JSXElement' ? tagOf(n.openingElement) : '');
  return {
    ConditionalExpression(n) {
      if (LOADING_COND.test(src.getText(n.test)) && LOADING_TAG.test(jsxTag(n.consequent))) {
        report(context, n, 'T-17', 'One component, all its states: no loading branch beside the component', 'the component\'s state prop (state={loading ? \'loading\' : \'ready\'}) or AsyncRegion placeholder');
      }
    },
    LogicalExpression(n) {
      if (n.operator === '&&' && LOADING_COND.test(src.getText(n.left)) && LOADING_TAG.test(jsxTag(n.right))) {
        report(context, n, 'T-17', 'One component, all its states: no loading branch beside the component', 'the component\'s state prop or AsyncRegion placeholder');
      }
    },
  };
});

rule('error-contract', 'T-18', false, (context) => ({
  JSXOpeningElement(n) {
    if (!/^(ErrorState|StateMessage|InlineError)$/.test(tagOf(n))) return;
    const a = attr(n, 'error');
    if (a && attrString(a) !== undefined) report(context, a, 'T-18', 'An error shows the thrown value, never a message literal', 'error={err} (the trace id is on the error); write the sentence in title or why');
  },
  CallExpression(n) {
    const c = n.callee;
    const name = c.type === 'Identifier' ? c.name
      : (c.type === 'MemberExpression' && c.object.type === 'Identifier' && /^(window|globalThis)$/.test(c.object.name) && c.property.name) || '';
    if (/^(alert|confirm|prompt)$/.test(name)) report(context, n, 'T-18', `No browser ${name}()`, name === 'alert' ? 'useNotice() (a toast) or noticeDialog()' : 'await confirmDialog({ title, tone: \'danger\' }) from the kit');
  },
}));

rule('kit-format', 'T-19', false, (context) => ({
  CallExpression(n) {
    const c = n.callee;
    if (c.type === 'MemberExpression' && c.property && /^toLocale(Date|Time)?String$/.test(c.property.name || '')) {
      report(context, n, 'T-19', 'Dates and numbers are formatted by the kit', 'the kit formatters (formatDate, formatRelative, formatNumber, formatBytes, formatMoney) or a component that formats (ActorLine, KeyValue)');
    }
  },
}));

rule('no-raw-heading', 'T-20', false, (context) => ({
  JSXOpeningElement(n) {
    const tag = tagOf(n);
    if (tag === 'h1') report(context, n, 'T-20', 'A page has one title, and it is PageHeading', 'PageHeading title=… (or PageShell srTitle when the title is not visible)');
    else if (/^h[2-4]$/.test(tag)) report(context, n, 'T-20', 'Section headings come from Section', 'Section title=… (weight="group" | "legend" for a smaller step); the level comes from nesting');
  },
}));

const NAV_CALL = /\b(navigate|push|replace|setLocation|setRoute|go|assign)\s*\(|location(?:\.href)?\s*=|\bhash\s*=/;
rule('no-control-as-nav', 'T-22', false, (context) => {
  const src = context.sourceCode || context.getSourceCode();
  return {
    JSXOpeningElement(n) {
      const tag = tagOf(n);
      if (!/^(Select|SegmentedControl|ToggleChips|Listbox)$/.test(tag)) return;
      const on = attr(n, 'onChange');
      if (on && on.value && NAV_CALL.test(src.getText(on.value))) {
        report(context, n, 'T-22', `A ${tag} is a choice, never navigation`, 'SectionBand for an app\'s sections, Tabs for views of one object (each a route)');
      }
    },
  };
});

rule('choice-control', 'T-23', false, (context) => ({
  JSXOpeningElement(n) {
    if (tagOf(n) !== 'SegmentedControl') return;
    const a = attr(n, 'options') || attr(n, 'segments') || attr(n, 'items');
    const v = a && a.value && a.value.type === 'JSXExpressionContainer' ? a.value.expression : null;
    if (v && v.type === 'ArrayExpression' && (v.elements.length > 4 || v.elements.length < 2)) {
      report(context, n, 'T-23', `A SegmentedControl holds two to four lenses (this has ${v.elements.length})`, 'Select for one of many in a form, ToggleChips for a filter, Tabs for views of one object');
    }
  },
}));

rule('no-tabs-on-drilled', 'T-24', false, (context) => {
  let drills = false;
  const tabs = [];
  return {
    CallExpression(n) { if (n.callee.type === 'Identifier' && n.callee.name === 'useSectionBandDrill') drills = true; },
    JSXOpeningElement(n) {
      if (tagOf(n) === 'Tabs') tabs.push(n);
      else if (attr(n, 'tabs')) tabs.push(attr(n, 'tabs'));
    },
    'Program:exit'() {
      if (!drills) return;
      for (const t of tabs) report(context, t, 'T-24', 'An object opened from a section band drills the band; it never adds tabs', 'useSectionBandDrill with the object\'s sections as band rows (tabs belong to a tab-view object, under its PageHeading)');
    },
  };
});

const sentences = (t) => (t.match(/[.!?](\s|$)/g) || []).length;
rule('fewer-descriptors', 'T-33', true, (context) => ({
  JSXOpeningElement(n) {
    const tag = tagOf(n);
    if (!/^(PageHeading|Section|Surface|Dialog|Drawer|StateMessage)$/.test(tag)) return;
    for (const k of ['description', 'explain']) {
      const t = attrString(attr(n, k));
      if (t && (t.length > 120 || sentences(t) > 1)) report(context, attr(n, k), 'T-33', `At most one short line of description (${tag} ${k} has ${t.length} characters)`, 'one line for a constraint, a consequence or a disabled reason; link the concept to the docs');
    }
    if (/^(Section|Surface)$/.test(tag)) {
      const title = attrString(attr(n, 'title'));
      if (title && title.trim().split(/\s+/).length > 4) report(context, attr(n, 'title'), 'T-33', `A heading names the thing in one to three words ("${title}")`, 'the noun the product shows: "Benchmarks", "Placement", "Access keys"');
    }
  },
}));

rule('one-primary', 'T-34', true, (context) => {
  let seen = 0;
  return {
    JSXOpeningElement(n) {
      if (!/^(Button|LinkButton)$/.test(tagOf(n)) || attrString(attr(n, 'variant')) !== 'primary') return;
      seen += 1;
      if (seen > 1) report(context, n, 'T-34', 'One primary action per page', 'variant="secondary" for every other action (a dialog\'s confirm comes from Dialog / FormActions)');
    },
  };
});

rule('disabled-reason', 'T-36', true, (context) => ({
  JSXOpeningElement(n) {
    if (!/^(Button|LinkButton)$/.test(tagOf(n))) return;
    if (attr(n, 'disabled') && !attr(n, 'disabledReason') && !attr(n, 'busy')) {
      report(context, n, 'T-36', 'A disabled action says why', 'disabledReason="Name the environment first" (busy while it is in flight)');
    }
  },
}));

const ID_WORD = /\b(?:ID|IDs|UUID|RID|rid|uuid)\b/;
rule('no-raw-id-input', 'T-37', true, (context) => ({
  JSXOpeningElement(n) {
    if (!/^(Input|TextField|Field)$/.test(tagOf(n))) return;
    const label = attrString(attr(n, 'label')) || attrString(attr(n, 'placeholder')) || '';
    if (ID_WORD.test(label)) report(context, n, 'T-37', `Never ask a person to paste a raw id ("${label}")`, 'SearchSelect / Combobox fed by the list or search API, with the id as the sublabel (allowCustom for the power user)');
  },
}));

rule('kit-loading', 'T-39', false, (context) => ({
  JSXOpeningElement(n) {
    const tag = tagOf(n);
    if (/^(Loader2?|Spinner)$/.test(tag)) return report(context, n, 'T-39', 'Loading is drawn by the kit, on the kit clock', 'Progress shape="spinner" inside a control, Button busy, or the component\'s state="loading"');
    if (HAND_LOADING.test(classText(n))) report(context, n, 'T-39', 'Loading is drawn by the kit, on the kit clock (no hand animate-spin / animate-pulse)', 'Progress, Button busy, or the component\'s state="loading"');
  },
}));

rule('jsx-comment-text', 'T-47', false, (context) => ({
  JSXText(n) {
    if (n.value.split('\n').some((l) => /^\s*(\/\/|\/\*)/.test(l))) report(context, n, 'T-47', 'A // line among JSX children renders as page text', '{/* … */} for a comment inside JSX');
  },
}));

// Markdown renders through the kit's `Markdown` (no raw HTML, safe links, pictures through a resolver).
const MARKDOWN_RENDERERS = /^(react-markdown|rehype-raw|marked|markdown-it|remark-html|showdown|snarkdown|micromark)(\/.*)?$/;
const MARKDOWN_HTML = /markdown|marked|remark|rehype|\bmd\b|\bmdTo|toHtml|renderMd/i;
rule('markdown-through-kit', 'T-50', false, (context) => {
  const src = context.getSourceCode();
  const use = 'Markdown from @iluisa/strata/kit/markdown (resolveImage, resolveMention, onToggleTask)';
  const flag = (node, from) => {
    if (typeof from === 'string' && MARKDOWN_RENDERERS.test(from)) report(context, node, 'T-50', `Markdown renders through the kit, never ${from}`, use);
  };
  return {
    ImportDeclaration(n) { flag(n, n.source.value); },
    ImportExpression(n) { if (n.source.type === 'Literal') flag(n, n.source.value); },
    CallExpression(n) {
      if (n.callee.type === 'Identifier' && n.callee.name === 'require' && n.arguments[0] && n.arguments[0].type === 'Literal') flag(n, n.arguments[0].value);
    },
    JSXAttribute(n) {
      if (attrName(n) !== 'dangerouslySetInnerHTML' || !n.value) return;
      if (MARKDOWN_HTML.test(src.getText(n.value))) report(context, n, 'T-50', 'Markdown renders through the kit, never as HTML through dangerouslySetInnerHTML', use);
    },
  };
});

rule('no-raw-iframe', 'T-51', false, (context) => ({
  JSXOpeningElement(n) {
    if (tagOf(n) === 'iframe') report(context, n, 'T-51', 'Another app is framed only through AppFrame (always sandboxed, no referrer, named)', 'AppFrame src={fromServer} title="App name"');
  },
}));

// Picture alt text (the `Image` component): named, or marked decorative, and from this origin.
const ALT_FILENAME = /\.(png|jpe?g|gif|webp|avif|svg|bmp|tiff?)$/i;
const ALT_FILLER = /^(an? )?(image|picture|photo|screenshot|graphic|icon)( of\b|$)/i;
const CROSS_ORIGIN_SRC = /^(https?:)?\/\//i;
rule('image-alt', 'T-52', false, (context) => ({
  JSXOpeningElement(n) {
    if (tagOf(n) !== 'Image') return;
    const altAttr = attr(n, 'alt');
    const decorative = attr(n, 'decorative');
    const decorativeOn = decorative && !(decorative.value && decorative.value.type === 'JSXExpressionContainer' && decorative.value.expression.type === 'Literal' && decorative.value.expression.value === false);
    const alt = attrString(altAttr);
    if (!altAttr) return report(context, n, 'T-52', 'Every picture says what it shows', 'alt="What the picture shows", or alt="" decorative for one that adds nothing');
    if (alt !== undefined && !alt.trim() && !decorativeOn) return report(context, n, 'T-52', 'An empty alt is only for a decorative picture', 'alt="What the picture shows", or add decorative');
    if (alt && alt.trim() && decorativeOn) return report(context, n, 'T-52', 'A decorative picture has an empty alt', 'alt="" decorative, or drop decorative and keep the alt');
    const src = attrString(attr(n, 'src'));
    if (src && CROSS_ORIGIN_SRC.test(src.trim())) report(context, n, 'T-52', 'A picture loads from this app\'s origin', 'your media path (a proxy on this origin); a third-party host learns who is looking');
  },
}));
rule('image-alt-wording', 'T-52', true, (context) => ({
  JSXOpeningElement(n) {
    if (tagOf(n) !== 'Image') return;
    const alt = attrString(attr(n, 'alt'));
    if (!alt || !alt.trim()) return;
    if (ALT_FILENAME.test(alt.trim())) return report(context, n, 'T-52', `An alt is not a file name ("${alt}")`, 'what the picture shows, in a sentence');
    if (ALT_FILLER.test(alt.trim())) return report(context, n, 'T-52', `An alt does not start with "${alt.trim().split(/\s+/).slice(0, 2).join(' ')}"`, 'what the picture shows: "Deploy page with two failed checks"');
    const caption = attrString(attr(n, 'caption'));
    if (caption && caption.trim().toLowerCase() === alt.trim().toLowerCase()) report(context, n, 'T-52', 'A caption adds to the alt, never repeats it', 'a caption that says what the alt does not (the source, the date, the point)');
  },
}));

// The class options both class rules take (see classes.cjs).
const CLASS_SET_OPTIONS = {
  manifest: { anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
  classes: { type: 'array', items: { type: 'string' } },
  css: { type: 'array', items: { type: 'string' } },
  prefixes: { type: 'array', items: { type: 'string' } },
  cwd: { type: 'string' },
};
const setOf = (o = {}) => strataSet({ manifest: o.manifest, classes: o.classes, css: o.css, prefixes: o.prefixes, cwd: o.cwd });
const KNOWN_USE = 'Stack / Inline / Grid for layout, a token utility, or your own CSS with var(--token)';

// Off in tasteConfig: a project on the Tailwind adapter writes Tailwind's whole vocabulary, and the palette rules
// guard it. A project on styles.css alone turns it on: `'strata/known-classes': ['error', { css: ['src/app.css'] }]`.
rule('known-classes', 'T-49', false, (context) => {
  const set = setOf(context.options[0]);
  return {
    JSXAttribute(n) {
      if (attrName(n) !== 'className' || !n.value) return;
      for (const { token, node } of rawTokens(n.value, set)) context.report({ node, message: `T-49: ${token} is not a Strata class. Use ${KNOWN_USE}.` });
    },
  };
}, [{ type: 'object', properties: CLASS_SET_OPTIONS, additionalProperties: false }], true);

/**
 * The counted baseline for T-49: a file's count of class tokens outside the Strata set may only fall. `baseline` is
 * `{ "<path from cwd>": count }` or the path of a JSON file of that shape; a file it does not name starts at 0.
 * Not a taste rule (no TASTE.md entry, never in tasteConfig): a project adds it while it moves off Tailwind,
 * and drops it when every count is 0 and T-49 is on. `countRawUtilities` (rails) writes the baseline.
 */
const baselines = new Map();
function baselineOf(o) {
  const b = o.baseline;
  if (!b) return {};
  if (typeof b === 'object') return b;
  const file = path.resolve(o.cwd || process.cwd(), b);
  if (!baselines.has(file)) baselines.set(file, JSON.parse(fs.readFileSync(file, 'utf8')));
  return baselines.get(file);
}
rules['no-new-raw-utilities'] = {
  meta: {
    type: 'suggestion',
    docs: { description: 'T-49, counted: no new class tokens outside the Strata set', url: 'TASTE.md#t-49' },
    schema: [{ type: 'object', properties: { ...CLASS_SET_OPTIONS, baseline: { anyOf: [{ type: 'string' }, { type: 'object', additionalProperties: { type: 'integer' } }] } }, additionalProperties: false }],
  },
  create(context) {
    const o = context.options[0] || {};
    const set = setOf(o);
    const file = path.relative(o.cwd || process.cwd(), context.getFilename()).split(path.sep).join('/');
    const allowed = baselineOf(o)[file] || 0;
    const found = [];
    return {
      JSXAttribute(n) {
        if (attrName(n) === 'className' && n.value) found.push(...rawTokens(n.value, set));
      },
      'Program:exit'() {
        if (found.length <= allowed) return;
        const shown = [...new Set(found.map((f) => f.token))].slice(0, 5).join(', ');
        context.report({
          node: found[allowed].node,
          message: `T-49: ${found.length} class tokens outside the Strata set, ${found.length - allowed} over this file's baseline of ${allowed} (${shown}). Use ${KNOWN_USE}.`,
        });
      },
    };
  },
};

const tastePlugin = { meta: { name: '@iluisa/strata/taste', version: '0.3.0' }, rules };

/** Every rule at `error`, heuristics at `warn` (`recommended`), or every rule at `error` (`strict`); a rule marked `off` (T-49) is left out of both. */
function tasteRules(level = 'recommended') {
  const out = {};
  for (const [name, m] of Object.entries(RULE_META)) if (!m.off) out[`strata/${name}`] = level === 'strict' || !m.heuristic ? 'error' : 'warn';
  return out;
}

/** The names in a `'strata/no-codename': [level, { names }]` override, if any. */
function codenamesOf(rules) {
  const entry = rules && rules['strata/no-codename'];
  const names = Array.isArray(entry) && entry[1] && entry[1].names;
  return Array.isArray(names) ? names : [];
}

/**
 * A flat-config block with the parser, the plugin and the rules. Options:
 * `files`, `ignores`, `level` (`recommended` | `strict`), `rules` (overrides),
 * `properNouns` (your product names, kept capitalised by T-07). `parser` is
 * `@typescript-eslint/parser` resolved from the consumer.
 */
function tasteConfig(opts = {}) {
  const parser = opts.parser || require('@typescript-eslint/parser');
  return {
    files: opts.files || ['**/*.{ts,tsx,js,jsx}'],
    ignores: opts.ignores || [],
    languageOptions: { parser, parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } } },
    // `properNouns`: your product names, which keep their capitals in sentence case (T-07).
    // `codenames`: the names given to `strata/no-codename`; T-08 reports them, so T-07 does not.
    settings: { strata: { properNouns: opts.properNouns || [], codenames: codenamesOf(opts.rules) } },
    plugins: { strata: tastePlugin },
    rules: { ...tasteRules(opts.level), ...(opts.rules || {}) },
  };
}

module.exports = { tastePlugin, tasteRules, tasteConfig, RULE_META, FOLDED_USE };
