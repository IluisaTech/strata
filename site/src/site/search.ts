import taste from '@iluisa/strata/TASTE.md?raw';
import { TOKEN_META, type TokenName } from '@iluisa/strata/tokens';
import { ENTRIES } from '../registry';
import { FOUNDATIONS } from '../foundations/Foundations';
import { FOLDED_ROWS } from '../pages/folded';
import { EXAMPLES } from './examples';
import { API } from './PropsTable';

/**
 * The header search's index and ranking. It finds a page by its name, by the
 * words people search for (delete, confirm, paging, empty, loading, agent),
 * by its summary and usage, and by the headings on it (example titles, taste
 * rules). A folded name is found too, but always below a live component.
 */
export interface Hit {
  id: string;
  label: string;
  /** What kind of page, shown under the label. */
  kind: string;
  /** The address without `#/`. */
  path: string;
  /** The name a query is matched against first. */
  name: string;
  /** Words people search for that are not in the name. */
  aliases: string[];
  /** Headings on the page. */
  headings: string[];
  /** The props of the components on the page, so "toast placement" finds Toast. */
  props?: string[];
  /** Summary and usage, matched last. */
  text: string;
  /** A folded name: found, never above a live page. */
  folded?: boolean;
  /** A token: listed only for a query. */
  token?: boolean;
}

/** A hit for one query, with the reason it matched (shown under the label). */
export interface Match {
  hit: Hit;
  /** Lower is better. */
  score: number;
  /** Why it matched, when the name alone does not say: an alias, a heading, a line of text. */
  why: string;
  /** Matched only some of the query's words: shown under "Close matches" when nothing matches them all. */
  close?: boolean;
}

/** Search words by page slug: what people type that the name does not say. */
export const KEYWORDS: Record<string, string[]> = {
  dialog: ['confirm', 'delete', 'destroy', 'modal', 'are you sure', 'prompt', 'typed confirm'],
  button: ['delete', 'destructive', 'action', 'submit', 'link button'],
  pager: ['paging', 'pagination', 'next page', 'pages', 'load more'],
  'state-message': ['empty', 'empty state', 'no results', 'nothing found', 'blank', 'denied', 'not set up'],
  'async-region': ['loading', 'fetch', 'async', 'spinner', 'placeholder', 'skeleton'],
  progress: ['loading', 'spinner', 'percent', 'progress bar'],
  'data-table': ['table', 'grid', 'rows', 'columns', 'sort', 'filter', 'filter rows', 'search rows', 'loading'],
  list: ['rows', 'feed', 'attention', 'checklist', 'reorder', 'loading'],
  'get-started': ['install', 'installation', 'setup', 'set up', 'getting started', 'quick start', 'npm', 'tailwind', 'preset', 'css', 'provider', 'kitprovider', 'dialoghost', 'toastregion'],
  agents: ['agent', 'llms', 'llms.txt', 'ai', 'codex', 'claude', 'cursor', 'lint', 'eslint', 'rails'],
  menu: ['actions', 'kebab', 'overflow', 'more', 'dropdown menu', 'row actions'],
  toast: ['notification', 'snackbar', 'flash', 'position', 'corner', 'where toasts appear'],
  tooltip: ['hint', 'hover', 'shortcut', 'kbd'],
  input: ['text box', 'textbox', 'number', 'date', 'search field', 'text field'],
  field: ['form', 'label', 'validation', 'help text', 'textarea'],
  select: ['dropdown', 'native select'],
  'search-select': ['combobox', 'autocomplete', 'typeahead', 'picker'],
  listbox: ['picker', 'dropdown'],
  'segmented-control': ['toggle group', 'switcher', 'lens'],
  tabs: ['tab'],
  'toggle-chips': ['filter', 'filters', 'filter chips', 'chips'],
  'form-actions': ['submit', 'save', 'cancel', 'form footer'],
  callout: ['banner', 'alert', 'notice', 'warning'],
  'inline-error': ['error', 'validation', 'failed'],
  'error-state': ['error', 'failed'],
  drawer: ['sheet', 'side panel', 'flyout'],
  'collapsible-pane': ['details pane', 'sidebar', 'inspector', 'responsive pane'],
  'split-pane': ['splitter', 'resizable', 'divider', 'resize'],
  'status-tag': ['badge', 'pill', 'chip', 'status', 'dot'],
  'type-tag': ['tag', 'label', 'kind'],
  meter: ['quota', 'usage', 'limit', 'capacity'],
  'copy-button': ['clipboard', 'copy'],
  'command-block': ['code', 'cli', 'terminal', 'snippet', 'dns record'],
  'page-heading': ['title', 'header', 'breadcrumbs', 'h1'],
  'page-shell': ['layout', 'page', 'main', 'h1'],
  'section-band': ['sidebar', 'nav', 'navigation'],
  stepper: ['wizard', 'steps'],
  slider: ['range', 'slider field', 'number by feel'],
  'file-input': ['upload', 'file', 'drop'],
  disclosure: ['details', 'expand', 'collapse', 'more about this'],
  'section-disclosure': ['collapse', 'expand', 'advanced'],
  'key-values': ['properties', 'definition list', 'facts', 'details'],
  checkbox: ['tick', 'check'],
  switch: ['toggle', 'on off'],
  radio: ['option cards', 'choose one'],
  'line-chart': ['chart', 'graph', 'time series'],
  'bar-chart': ['chart', 'graph', 'histogram'],
  surface: ['card', 'box', 'panel', 'container'],
  section: ['heading', 'group', 'h2'],
  taste: ['rules', 'taste', 'guidelines'],
  changelog: ['release notes', 'version', 'changes', 'what changed'],
  folded: ['deprecated', 'renamed', 'migration'],
  colour: ['color', 'colors', 'tokens', 'palette', 'dark mode'],
  collapsing: ['overflow', 'responsive', 'more menu', 'fold', 'container query', 'priority'],
};

const REFERENCE_PAGES = [
  { id: 'get-started', label: 'Get started' },
  { id: 'folded', label: 'Folded names' },
  { id: 'agents', label: 'For coding agents' },
  { id: 'taste', label: 'Taste rules' },
  { id: 'changelog', label: 'Changelog' },
];

/**
 * A taste rule's searchable words: its Rule, Right and Scope, as plain prose.
 * Never its Wrong (a reason line must not quote the code the rule forbids),
 * never a table row (pipes), never backticks or emphasis marks.
 */
export function ruleText(body: string): string {
  const kept: string[] = [];
  let skip = false;
  for (const line of body.split('\n')) {
    const field = line.match(/^\s*- \*\*([A-Za-z ]+):\*\*/);
    if (field) skip = /^Wrong$/i.test(field[1].trim());
    else if (/^\s*(\||```)/.test(line)) continue;
    if (skip) continue;
    kept.push(line);
  }
  return kept.join('\n').replace(/\*\*[A-Za-z ]+:\*\*/g, ' ').replace(/(^|\n)\s*- /g, '$1').replace(/[`*|]/g, '').replace(/\s+/g, ' ').trim();
}

/** Each taste rule with its body (Rule, Right, Scope), so "delete" finds T-35. */
const RULES = [...taste.matchAll(/^### (T-\d{2}) (.+)$\n([\s\S]*?)(?=^#{2,3} |(?![\s\S]))/gm)].map((m) => ({
  id: m[1], title: m[2].replace(/`/g, '').trim(), body: ruleText(m[3]),
}));

/** Get started's steps and its two closing sections, each its own hit (`#/get-started/<id>`), so "dark mode" lands on step 8. The ids are the page's section ids. */
export const START_STEPS: [id: string, title: string, aliases: string[]][] = [
  ['create-an-app', 'Create an app', ['vite', 'scaffold', 'new app']],
  ['install', 'Install', ['npm install', 'dependencies']],
  ['tailwind', 'Tailwind', ['preset', 'content', 'postcss', 'tailwind config']],
  ['css', 'CSS', ['stylesheet', 'import css', 'index.css']],
  ['providers', 'Providers', ['kitprovider', 'dialoghost', 'toastregion', 'root', 'main.tsx']],
  ['a-component', 'A component', ['first component', 'hello world']],
  ['lint', 'Lint', ['eslint', 'rails', 'lint config']],
  ['dark-mode', 'Dark mode', ['dark', 'dark theme', 'theme', 'prefers-color-scheme', 'night mode']],
  ['page-patterns', 'Page patterns', ['settings page', 'settings', 'settings form', 'form page', 'page layout', 'page rhythm', 'disabled reason', 'list page', 'detail page', 'listing page', 'object page']],
  ['product-words', "Your product's words", ['proper noun', 'proper nouns', 'product name', 'product names', 'product-names.json', 'properNouns', 'codename', 'codenames', 'banned words']],
];

export const HITS: Hit[] = [
  ...ENTRIES.filter((e) => !e.deprecated).map((e): Hit => ({
    id: `c:${e.slug}`, label: e.name, kind: e.category, path: e.slug, name: e.name,
    aliases: KEYWORDS[e.slug] ?? [],
    headings: EXAMPLES.filter((x) => x.slug === e.slug).map((x) => x.title),
    props: [...new Set(e.props.flatMap((n) => (API[n]?.props ?? []).map((p) => p.name).filter((p) => p !== 'className')))],
    text: [e.summary, ...e.usage.when.map((w) => w.replace(/[`*|]/g, '')), ...e.props, ...e.props.flatMap((n) => (API[n]?.props ?? []).map((p) => (p.doc ?? '').replace(/[`*|]/g, '')))].join(' '),
  })),
  ...FOUNDATIONS.map((f): Hit => ({ id: `f:${f.page}`, label: f.title, kind: 'Foundations', path: f.page, name: f.title, aliases: KEYWORDS[f.page] ?? [], headings: [], text: '' })),
  ...START_STEPS.map(([id, title, aliases]): Hit => ({ id: `s:${id}`, label: `Get started › ${title}`, kind: 'Get started', path: `get-started/${id}`, name: title, aliases, headings: [], text: '' })),
  ...REFERENCE_PAGES.map((r): Hit => ({ id: `p:${r.id}`, label: r.label, kind: 'Reference', path: r.id, name: r.label, aliases: KEYWORDS[r.id] ?? [], headings: [], text: '' })),
  ...RULES.map((r): Hit => ({ id: `r:${r.id}`, label: `${r.id} ${r.title}`, kind: 'Taste rule', path: `taste/${r.id}`, name: r.id, aliases: [], headings: [r.title], text: r.body })),
  ...FOLDED_ROWS.map((r): Hit => ({ id: `d:${r.name}`, label: r.name, kind: `Folded into ${r.use.match(/^[A-Z][A-Za-z]+/)?.[0] ?? r.use}`, path: `folded/${r.name}`, name: r.name, aliases: [], headings: [], text: '', folded: true })),
  ...(Object.keys(TOKEN_META) as TokenName[]).map((t): Hit => {
    const page = TOKEN_META[t].type === 'color' ? 'colour' : 'spacing';
    return { id: `t:${t}`, label: t, kind: `Token · ${page === 'colour' ? 'Colour' : 'Spacing and radius'}`, path: page, name: t.replace(/^--/, ''), aliases: [], headings: [], text: '', token: true };
  }),
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const words = (s: string) => norm(s).split(' ');

/** A few words of `text` around the first place `q` occurs, for the reason line. */
function excerpt(text: string, q: string): string {
  const flat = text.replace(/\s+/g, ' ');
  const at = flat.toLowerCase().indexOf(q);
  if (at < 0) return '';
  const start = Math.max(0, flat.lastIndexOf(' ', Math.max(0, at - 28)) + 1);
  const end = flat.indexOf(' ', Math.min(flat.length, at + q.length + 36));
  const cut = flat.slice(start, end < 0 ? flat.length : end);
  return `${start > 0 ? '…' : ''}${cut}${end < 0 ? '' : '…'}`;
}

/** One phrase against one hit: its tier (lower is better) and why, or null. */
function tier(h: Hit, q: string, qs: string): { s: number; why: string } | null {
  const n = squash(h.name);
  if (n === qs) return { s: 0, why: '' };
  if (n.startsWith(qs)) return { s: 1, why: '' };
  const alias = h.aliases.find((a) => norm(a) === q);
  if (alias) return { s: 2, why: `Also called "${alias}"` };
  if (n.includes(qs)) return { s: 3, why: '' };
  const prefix = h.aliases.find((a) => norm(a).startsWith(q));
  if (prefix) return { s: 4, why: `Also called "${prefix}"` };
  const heading = h.headings.find((x) => norm(x).includes(q));
  if (heading) return { s: 5, why: h.label.includes(heading) ? '' : `Heading: ${heading}` };
  // "<page> <prop>" ("toast placement"): that page's prop, above another page whose prop merely shares the phrase.
  const own = h.props?.find((p) => n + squash(p) === qs);
  if (own) return { s: 5.1, why: `Prop: ${own}` };
  const prop = h.props?.find((p) => squash(p) === qs) ?? (qs.length >= 3 ? h.props?.find((p) => squash(p).startsWith(qs)) : undefined);
  if (prop) return { s: 5.25, why: `Prop: ${prop}` };
  if (q.length >= 3 && words(h.text).some((w) => w.startsWith(q))) return { s: 6, why: excerpt(h.text, q.split(' ')[0]) };
  if (q.length >= 3 && norm(h.text).includes(q)) return { s: 7, why: excerpt(h.text, q.split(' ')[0]) };
  return null;
}

/** How often the query's words occur on the page: the tiebreak inside a tier, before the alphabet. */
function weight(h: Hit, terms: string[]): number {
  const all = ` ${words([h.name, ...h.aliases, ...h.headings].join(' ')).join(' ')} ${words(h.text).join(' ')} `;
  let n = 0;
  for (const t of terms) n += all.split(` ${t}`).length - 1;
  return Math.min(n, 19);
}

/**
 * One hit against a query; null is no match. The whole query is tried as a
 * phrase; a query of several words also matches when every word matches
 * somewhere on the page (AND), ranked by its weakest word, a little below the
 * same tier as a phrase. The better of the two counts.
 */
export function match(h: Hit, query: string): Match | null {
  const q = norm(query);
  const qs = squash(query);
  if (!qs) return null;
  const terms = q.split(' ').filter(Boolean);
  let found = tier(h, q, qs);
  if (terms.length > 1) {
    const each = terms.map((t) => tier(h, t, t));
    if (each.every(Boolean)) {
      // Every word matched: as good as its weakest word, a little below the phrase.
      const worst = each.reduce((a, b) => (b!.s > a!.s ? b : a))!;
      const reasons = [...new Set(each.map((e) => e!.why).filter(Boolean))];
      const aliases = reasons.filter((r) => r.startsWith('Also called ')).map((r) => r.slice(12));
      const why = [...(aliases.length ? [`Also called ${aliases.join(', ')}`] : []), ...reasons.filter((r) => !r.startsWith('Also called '))].slice(0, 2).join(' · ');
      if (!found || worst.s + 0.5 < found.s) found = { s: worst.s + 0.5, why };
    }
  }
  if (!found) return null;
  // A token is a lookup, after the pages; a folded name is found but never above a live page.
  const s = found.s - weight(h, terms) / 100 + (h.token ? 0.5 : 0) + (h.folded ? 20 : 0);
  return { hit: h, score: s, why: found.why };
}

/** Lower is better; `Infinity` is no match. */
export function score(h: Hit, query: string): number {
  return match(h, query)?.score ?? Infinity;
}

/**
 * A query of several words that no page matches in full: the pages that
 * match some of its words, the most words first. "toast corner colour"
 * still finds Toast.
 */
function closeMatches(query: string): Match[] {
  const terms = norm(query).split(' ').filter((t) => t.length >= 3);
  if (terms.length < 2) return [];
  return HITS.flatMap((h): Match[] => {
    if (h.token) return [];
    const each = terms.map((t) => match(h, t));
    const hit = each.filter((m): m is Match => !!m);
    if (!hit.length) return [];
    const best = hit.reduce((a, b) => (b.score < a.score ? b : a));
    return [{ hit: h, score: (terms.length - hit.length) * 10 + best.score, why: best.why, close: true }];
  });
}

/** The matches for a query, best first, each with why it matched. */
export function search(query: string, limit = 40): Match[] {
  if (!squash(query)) return HITS.filter((h) => !h.token && !h.folded && !h.id.startsWith('r:')).map((hit) => ({ hit, score: 0, why: '' }));
  const all = HITS.map((h) => match(h, query)).filter((x): x is Match => !!x);
  return (all.length ? all : closeMatches(query))
    .sort((a, b) => a.score - b.score || a.hit.label.localeCompare(b.hit.label))
    .slice(0, limit);
}

/** The hits for a query, best first. With no query: the pages, without tokens, rules or folded names. */
export function rank(query: string, limit = 40): Hit[] {
  return search(query, limit).map((m) => m.hit);
}
