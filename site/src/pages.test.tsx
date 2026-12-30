// @vitest-environment jsdom
/**
 * The site's pages beyond the components: addresses (aliases, folded names,
 * not found), the folded-names map, and the public copy, which carries no
 * internal history (decision or round ids, dates, review jargon).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import * as KIT from '@iluisa/strata/kit';
import { DEPRECATIONS, KitProvider, KIT_DEFAULTS } from '@iluisa/strata/kit';
import { ENTRIES } from './registry';
import { ComponentPage } from './site/ComponentPage';
import { Overview, packGroup } from './site/Overview';
import { byCategory } from './registry';
import { FoundationPage, FOUNDATIONS } from './foundations/Foundations';
import { FoldedPage } from './pages/FoldedPage';
import { AgentsPage } from './pages/AgentsPage';
import { GetStartedPage } from './pages/GetStartedPage';
import { Shell } from './site/Shell';
import { CodeBlock } from './site/CodeBlock';
import { A11Y_HOSTS, A11Y_HOSTS_TEST, APP_CSS, APP_TSX, CREATE, DARK_MODE, GS_ESLINT_CONFIG, GS_LINT, INSTALL, LINT_CONFIG, MAIN_TSX, MERGE_CONFIG, MERGE_INTRO, PAGE_PATTERN_CODE, PAGE_PATTERN_ITEMS, PRODUCT_NAMES_JSON, PRODUCT_WORDS_INTRO, PRODUCT_WORDS_ITEMS, PRODUCT_WORDS_LINT, PRODUCT_WORDS_MAIN, STRATA_SOURCE_NOTE, TAILWIND_CONFIG, TYPE_CHECK, kitProvider } from './pages/snippets';
import { NotFound } from './pages/NotFound';
import { FOLDED_ROWS } from './pages/folded';
import { API, PropsTable } from './site/PropsTable';
import { parse, suggest } from './site/router';
import { DocPage, DOCS } from './pages/DocPage';
import { HITS, KEYWORDS, rank, ruleText, search, START_STEPS } from './site/search';
import CORE from '@iluisa/strata/kit/docs/core-set.json';

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
});

const withKit = (node: React.ReactNode) => <KitProvider value={KIT_DEFAULTS}>{node}</KitProvider>;

describe('the taste page reads like a reference', () => {
  it('opens with every rule in id order, linked', () => {
    const { container } = render(withKit(<DocPage doc="taste" />));
    const ids = [...container.querySelectorAll('[data-rule-contents] a')].map((a) => a.getAttribute('href')!.replace('#/taste/', ''));
    expect(ids.length).toBeGreaterThan(40);
    expect(ids).toEqual([...ids].sort());
    expect(ids.slice(0, 3)).toEqual(['T-01', 'T-02', 'T-03']);
    cleanup();
  });

  it('marks the deep-linked rule, and only that one', () => {
    const { container } = render(withKit(<DocPage doc="taste" anchor="T-35" />));
    const marked = [...container.querySelectorAll('[data-anchored]')];
    expect(marked.map((m) => m.getAttribute('data-anchored'))).toEqual(['T-35']);
    expect(marked[0].querySelector('[id="T-35"] h3')).toBeTruthy();
    expect(container.querySelector('[data-rule-contents] a[aria-current="location"]')?.getAttribute('href')).toBe('#/taste/T-35');
    cleanup();
  });

  // S4: a rule title with code in it draws the code, never the backticks, in the heading and in the contents.
  it('draws code in a rule title as code (T-47), in its heading and its contents entry', () => {
    const { container } = render(withKit(<DocPage doc="taste" />));
    const h = container.querySelector('[id="T-47"] h3')!;
    expect(h.textContent).not.toContain('`');
    expect(h.querySelector('code')?.textContent).toBe('{/* */}');
    const entry = container.querySelector('[data-rule-contents] a[href="#/taste/T-47"]')!;
    expect(entry.textContent).not.toContain('`');
    expect(entry.querySelector('code')?.textContent).toBe('{/* */}');
    cleanup();
  });

  it('draws Wrong and Right as two different panels', () => {
    const { container } = render(withKit(<DocPage doc="taste" />));
    const rule = container.querySelector('[id="T-35"]')!;
    const wrong = rule.querySelector('[data-verdict="wrong"]')!;
    const right = rule.querySelector('[data-verdict="right"]')!;
    expect(wrong.textContent).toMatch(/^✕ Wrong/);
    expect(right.textContent).toMatch(/^✓ Right/);
    expect(wrong.className).not.toBe(right.className);
    // Rule, Scope and the rest stay a list.
    expect(rule.querySelector('li')?.textContent).toMatch(/^Rule:/);
    cleanup();
  });
});

describe('a deprecated prop', () => {
  it('is marked in the props table, says what to use, and sorts last', () => {
    const { container } = render(withKit(<PropsTable name="DataTable" />));
    const rows = [...container.querySelectorAll('tbody tr')];
    const loading = rows.find((r) => r.querySelector('td')?.textContent?.startsWith('loading'))!;
    expect(loading.querySelector('[data-prop-deprecated]')?.textContent).toBe('Deprecated');
    expect(loading.textContent).toContain('state="loading"');
    expect(rows.indexOf(loading)).toBe(rows.length - 1);
    cleanup();
  });
});

describe('the changelog page', () => {
  it('draws code inside bold as code, and keeps no plan labels or second deprecations table', () => {
    const { container } = render(withKit(<DocPage doc="changelog" />));
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/`/);
    expect(text).not.toMatch(/\(step \d\)|Docs-site fixes/);
    expect([...container.querySelectorAll('strong code')].map((c) => c.textContent)).toContain('AsyncRegion');
    // The CHANGELOG ships in the package: it names the export, not a page of this site (S6).
    expect(text).toContain('DEPRECATIONS');
    expect(container.querySelector('a[href^="#/"]')).toBeNull();
    expect(container.querySelector('[id^="deprecations"]')).toBeNull();
    cleanup();
  });
});

describe('the taste and changelog pages', () => {
  it.each(['taste', 'changelog'] as const)('%s renders the file as a page with one h1 and a raw link', (doc) => {
    const { container } = render(withKit(<DocPage doc={doc} />));
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    const raw = container.querySelector<HTMLAnchorElement>(`a[href="${DOCS[doc].file}"]`);
    expect(raw?.target).toBe('_blank');
    expect(container.querySelectorAll('h2').length).toBeGreaterThan(1);
    cleanup();
  });

  it('every rule has its own anchor, and rule ids link to it', () => {
    const { container } = render(withKit(<DocPage doc="taste" />));
    const ids = [...readFileSync(resolve(__dirname, '../public/TASTE.md'), 'utf8').matchAll(/^### (T-\d{2}) /gm)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(40);
    for (const id of ids) expect(container.querySelector(`[id="${id}"] h3`), id).toBeTruthy();
    const links = [...container.querySelectorAll<HTMLAnchorElement>('a[data-rule-link]')].map((a) => a.getAttribute('href'));
    expect(links).toContain('#/taste/T-25');
    for (const h of links) expect(ids, h ?? '').toContain(h!.replace('#/taste/', ''));
    cleanup();
  });
});

describe('one main and one h1 per page (T-20)', () => {
  it.each(ENTRIES.filter((e) => !e.deprecated).map((e) => [e.slug, e] as const))('%s', (_slug, entry) => {
    const { container } = render(withKit(<ComponentPage entry={entry} />));
    // The shell owns the main; an example that is a page of its own is drawn in its own document.
    expect(container.querySelectorAll('main')).toHaveLength(0);
    expect(container.querySelectorAll('[id="main-content"]')).toHaveLength(0);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    cleanup();
  });

  it('every live component page links its agent card, and the card exists', () => {
    for (const entry of ENTRIES.filter((e) => !e.deprecated)) {
      const { container } = render(withKit(<ComponentPage entry={entry} />));
      const a = container.querySelector<HTMLAnchorElement>('a[data-agent-card]');
      expect(a?.getAttribute('href'), entry.slug).toBe(`llms/components/${entry.slug}.md`);
      expect(a?.target).toBe('_blank');
      expect(() => readFileSync(resolve(__dirname, `../public/llms/components/${entry.slug}.md`)), entry.slug).not.toThrow();
      cleanup();
    }
  });

  it('the Colour page shows each token class, a checker under alpha, and contrast', () => {
    const { container } = render(withKit(<FoundationPage page="colour" />));
    const classes = [...container.querySelectorAll('[data-token-class]')].map((c) => c.textContent);
    expect(classes).toEqual(expect.arrayContaining(['bg-panel', 'text-ink-muted', 'border-edge']));
    expect(container.querySelectorAll('[data-swatch-alpha]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[data-contrast]').length).toBeGreaterThan(10);
    cleanup();
  });

  it('rule ids are links on the Colour and Agents pages', () => {
    const colour = render(withKit(<FoundationPage page="colour" />));
    expect(colour.container.querySelector('[data-colour-rule] a[href="#/taste/T-03"]')).toBeTruthy();
    cleanup();
    const agents = render(withKit(<AgentsPage />));
    expect(agents.container.querySelector('a[href="#/taste/T-14"]')).toBeTruthy();
    expect(agents.container.querySelector('a[href="llms/components/data-table.md"]')).toBeTruthy();
    cleanup();
  });

  it('the page examples are drawn in their own frame', () => {
    const entry = ENTRIES.find((e) => e.slug === 'page-shell')!;
    const { container } = render(withKit(<ComponentPage entry={entry} />));
    const frames = [...container.querySelectorAll<HTMLIFrameElement>('iframe[data-isolated-frame]')];
    expect(frames).toHaveLength(2);
    expect(frames.some((f) => f.contentDocument?.querySelector('main#main-content'))).toBe(true);
    cleanup();
  });
});

describe('addresses', () => {
  it.each([
    ['#/overview', { kind: 'index' }],
    ['#/button', { kind: 'component', slug: 'button' }],
    ['#/DataTable', { kind: 'component', slug: 'data-table' }],
    ['#/components/data-table', { kind: 'component', slug: 'data-table' }],
    ['#/foundations/colour', { kind: 'foundation', page: 'colour' }],
    ['#/type', { kind: 'foundation', page: 'type' }],
    ['#/SectionCard', { kind: 'folded', name: 'SectionCard' }],
    ['#/section-card', { kind: 'folded', name: 'SectionCard' }],
    ['#/folded/TableFrame', { kind: 'folded', name: 'TableFrame' }],
    ['#/folded', { kind: 'folded', name: undefined }],
    ['#/Skeleton', { kind: 'component', slug: 'skeleton' }],
    ['#/agents', { kind: 'agents' }],
    ['#/get-started', { kind: 'start' }],
    ['#/install', { kind: 'start' }],
    ['#/taste', { kind: 'doc', doc: 'taste', anchor: undefined }],
    ['#/taste/T-07', { kind: 'doc', doc: 'taste', anchor: 'T-07' }],
    ['#/changelog', { kind: 'doc', doc: 'changelog', anchor: undefined }],
    ['#/no-such-thing', { kind: 'notfound', path: 'no-such-thing' }],
    ['#/button/extra', { kind: 'notfound', path: 'button/extra' }],
  ])('%s', (hash, route) => {
    expect(parse(hash)).toEqual(route);
  });

  it('a component documented on another page lands there', () => {
    expect(parse('#/LinkButton')).toEqual({ kind: 'component', slug: 'button' });
    expect(parse('#/TextField')).toEqual({ kind: 'component', slug: 'field' });
  });

  it('every export the rules and llms.txt name reaches a page', () => {
    expect(parse('#/confirmDialog')).toEqual({ kind: 'component', slug: 'dialog' });
    expect(parse('#/DialogHost')).toEqual({ kind: 'component', slug: 'dialog' });
    expect(parse('#/OptionCards')).toEqual({ kind: 'component', slug: 'slider' });
    expect(parse('#/ActorLine')).toEqual({ kind: 'component', slug: 'key-values' });
    expect(parse('#/NavItem')).toEqual({ kind: 'component', slug: 'section-band' });
    expect(parse('#/pushToast')).toEqual({ kind: 'component', slug: 'toast' });
    expect(parse('#/useSectionBandDrill')).toEqual({ kind: 'component', slug: 'section-band' });
    expect(parse('#/SectionBandHost')).toEqual({ kind: 'component', slug: 'section-band' });
    expect(parse('#/KIT_DEFAULTS')).toEqual({ kind: 'start' });
    // Every backticked export name in TASTE.md and llms.txt that the kit exports.
    const kit = Object.keys(KIT) as string[];
    const text = readFileSync(resolve(__dirname, '../../packages/strata/TASTE.md'), 'utf8') + readFileSync(resolve(__dirname, '../../packages/strata/llms.txt'), 'utf8');
    const named = new Set([...text.matchAll(/`<?([A-Za-z][A-Za-z0-9_]+)/g)].map((m) => m[1]).filter((n) => kit.includes(n) && /^[A-Z]|Dialog$|Toast$|^use[A-Z]/.test(n)));
    const lost = [...named].filter((n) => parse(`#/${n}`).kind === 'notfound');
    expect(lost).toEqual([]);
  });

  it('suggests close names for a miss', () => {
    const pool = ENTRIES.map((e) => ({ name: e.name }));
    expect(suggest('buton', pool)[0]?.name).toBe('Button');
    expect(suggest('datatabel', pool).map((x) => x.name)).toContain('DataTable');
    expect(suggest('zzzzzzzz', pool)).toEqual([]);
    // The long name it nearly spells, not the short name inside it.
    expect(suggest('sectoncard', [{ name: 'Card' }, { name: 'SectionCard' }])[0]?.name).toBe('SectionCard');
  });

  it('the not-found page names the address and links the suggestions', () => {
    const { container } = render(withKit(<NotFound path="dialgo" />));
    expect(container.textContent).toContain('dialgo');
    const hrefs = [...container.querySelectorAll('[data-suggestions] a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('#/dialog');
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    cleanup();
  });

  it('a not-found address with no near match is still a page: its sentence shown, and where to start', () => {
    const { container } = render(withKit(<NotFound path="zzzz-qqqq" />));
    // "does-not-exist" is now near "MessageList" (distance 0.5); this address is near nothing.
    expect(container.textContent).toContain('Search the docs');
    // The search is a button that puts focus in the header's field; no link repeats one in the list.
    expect(container.querySelector('[data-not-found-search]')?.tagName).toBe('BUTTON');
    const all = [...container.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
    expect(new Set(all).size).toBe(all.length);
    // The sentence is on the page, not behind a "?" toggle.
    expect(container.querySelector('[data-page-heading] button[aria-expanded]')).toBeNull();
    const hrefs = [...container.querySelectorAll('[data-start-here] a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['#/overview', '#/get-started']));
    expect(hrefs.length).toBeGreaterThanOrEqual(4);
    cleanup();
  });
});

describe('the folded names', () => {
  it('lists every name the package folds, each with a replacement page', () => {
    expect(FOLDED_ROWS.map((r) => r.name)).toEqual(Object.keys(DEPRECATIONS));
    for (const r of FOLDED_ROWS) expect(r.to, `${r.name} → ${r.use}`).toBeTruthy();
    const { container } = render(withKit(<FoldedPage name="SectionCard" />));
    expect(container.querySelector('[data-folded-selected="SectionCard"]')).not.toBeNull();
    for (const name of Object.keys(DEPRECATIONS)) expect(container.textContent).toContain(name);
    cleanup();
  });

  it('a chosen name scrolls its Before and After block into view, not the table row', () => {
    const seen: Element[] = [];
    const had = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, writable: true, value(this: Element) { seen.push(this); } });
    try {
      render(withKit(<FoldedPage name="SectionCard" />));
      expect(seen.map((el) => el.getAttribute('data-folded-selected'))).toEqual(['SectionCard']);
    } finally {
      if (had) Object.defineProperty(Element.prototype, 'scrollIntoView', had);
      else delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
      cleanup();
    }
  });

  it('a folded page offers no Try it for the old name and shows the move', () => {
    for (const e of ENTRIES.filter((x) => x.deprecated)) {
      const { container } = render(withKit(<ComponentPage entry={e} />));
      expect(container.querySelector('[data-try-it]'), e.slug).toBeNull();
      expect(container.querySelector('[data-deprecated-notice]'), e.slug).not.toBeNull();
      expect(container.querySelector('[data-folded-move]'), e.slug).not.toBeNull();
      cleanup();
    }
  });

  it('a live page never calls a live component folded', () => {
    const folded = new Set(Object.keys(DEPRECATIONS));
    const live = new Set(ENTRIES.filter((x) => !x.deprecated).map((x) => x.name));
    for (const e of ENTRIES.filter((x) => !x.deprecated)) {
      expect(folded.has(e.name), e.name).toBe(false);
      // A name the page says to use instead of is never a live component of its own.
      for (const f of e.usage.useInsteadOf) expect(live.has(f.name), `${e.slug}: ${f.name}`).toBe(false);
    }
  });

  it('llms.txt and the overview count the core set the same way', () => {
    const llms = readFileSync(resolve(__dirname, '../public/llms.txt'), 'utf8');
    const shipped = CORE.components.filter((c) => c.name in API).length;
    expect(llms).toContain(`${CORE.components.length} names, of which ${shipped} ship today`);
    const { container } = render(withKit(<Overview />));
    const core = new Set(CORE.components.map((c) => c.name));
    const live = ENTRIES.filter((e) => !e.deprecated);
    const coreOnSite = live.filter((e) => core.has(e.name)).length;
    // Every shipped core component has its own page, so the one sentence adds up.
    expect(coreOnSite).toBe(shipped);
    expect(container.textContent).toContain(`${shipped} core components and ${live.length - shipped} specialist ones. ${core.size - shipped} more core components are planned.`);
    cleanup();
  });
});

/** History notes belong in commits, not on a page. */
const LEAK = /@history|\b20\d\d-\d\d-\d\d\b/;

/** A page's own words: previews and code are the examples' data, not copy. */
function copyOf(container: HTMLElement): string {
  for (const el of container.querySelectorAll('[data-preview], pre, code, [data-source], [data-code-block]')) el.remove();
  return container.textContent ?? '';
}

describe('page copy has no history notes', () => {
  it.each(ENTRIES.map((e) => [e.slug, e] as const))('%s', (_slug, e) => {
    const { container } = render(withKit(<ComponentPage entry={e} />));
    const text = copyOf(container);
    cleanup();
    expect(text.match(LEAK)?.[0], text.slice(Math.max(0, (text.search(LEAK)) - 80), text.search(LEAK) + 80)).toBeUndefined();
  });

  it.each<[string, JSX.Element]>([
    ['overview', <Overview key="o" />],
    ['folded', <FoldedPage key="f" />],
    ['agents', <AgentsPage key="a" />],
    ['taste', <DocPage key="t" doc="taste" />],
    ...FOUNDATIONS.map((f): [string, JSX.Element] => [f.page, <FoundationPage key={f.page} page={f.page} />]),
  ])('%s', (_name, node) => {
    const { container } = render(withKit(node));
    const text = copyOf(container);
    cleanup();
    expect(text.match(LEAK)?.[0], text.slice(Math.max(0, text.search(LEAK) - 80), text.search(LEAK) + 80)).toBeUndefined();
  });

  it('every prop description on a site page, and llms.txt', () => {
    const names = new Set(ENTRIES.flatMap((e) => e.props));
    const bad = [...names].flatMap((n) => (API[n]?.props ?? []).filter((p) => p.doc && LEAK.test(p.doc)).map((p) => `${n}.${p.name}: ${p.doc}`));
    expect(bad).toEqual([]);
  });

  // Every published text an agent reads, whole: no skipped lines. Where a rule
  // came from lives in the internal provenance file, keyed by rule id.
  const published = ['llms.txt', 'llms-full.txt', 'TASTE.md', ...readdirSync(resolve(__dirname, '../public/llms/components')).map((f) => `llms/components/${f}`)];
  it.each(published)('public/%s', (file) => {
    // A date inside a card's code block is the example's data (a DateInput's value), not history.
    const text = readFileSync(resolve(__dirname, '../public', file), 'utf8').replace(/```[\s\S]*?```/g, (code) => code.replace(/\b20\d\d-\d\d-\d\d(?=[T'"\]])/g, 'YYYY-MM-DD'));
    const at = text.search(LEAK);
    expect(text.match(LEAK)?.[0], text.slice(Math.max(0, at - 80), at + 80)).toBeUndefined();
  });

  it('every prop of a core page has a description', () => {
    const core = new Set(CORE.components.map((c) => c.name));
    const missing = ENTRIES.filter((e) => !e.deprecated && core.has(e.name))
      .flatMap((e) => e.props.flatMap((n) => (API[n]?.props ?? []).filter((p) => p.name !== 'className' && !p.doc?.trim()).map((p) => `${n}.${p.name}`)));
    expect(missing).toEqual([]);
  });
});

describe('the header search', () => {
  const top = (q: string, n = 3) => rank(q).slice(0, n).map((h) => h.path);

  it.each([
    ['confirm', 'dialog'],
    ['delete', 'dialog'],
    ['paging', 'pager'],
    ['pagination', 'pager'],
    ['empty', 'state-message'],
    ['loading', 'async-region'],
    ['agent', 'agents'],
    ['llms', 'agents'],
    ['table', 'data-table'],
    ['upload', 'file-input'],
    ['T-35', 'taste/T-35'],
  ])('"%s" finds %s near the top', (q, path) => {
    expect(top(q)).toContain(path);
  });

  it('finds a page by a heading on it (an example title, a rule title)', () => {
    expect(rank('typed').map((h) => h.path)).toContain('dialog');
    expect(rank('destructive actions look').map((h) => h.path)).toContain('taste/T-35');
  });

  it('several words: each must match (AND), and the phrase is not needed', () => {
    expect(top('confirm delete', 1)).toEqual(['dialog']);
    expect(top('empty table', 1)).toEqual(['data-table']);
    expect(top('paging list', 1)).toEqual(['pager']);
    // Every hit has every word somewhere on it; when no page has them all, the list says so.
    expect(search('confirm delete').every((m) => !m.close)).toBe(true);
    const close = search('dialog zzzz');
    expect(close.length).toBeGreaterThan(0);
    expect(close.every((m) => m.close)).toBe(true);
    expect(close[0].hit.path).toBe('dialog');
  });

  it('finds a page by a prop, and falls back to close matches (S3)', () => {
    expect(top('toast position', 1)).toEqual(['toast']);
    expect(top('toast placement', 1)).toEqual(['toast']);
    expect(search('toast placement')[0].why).toBe('Prop: placement');
    expect(search('toast corner colour')[0].hit.path).toBe('toast');
    expect(rank('zzzz qqqq')).toEqual([]);
  });

  it('a taste rule is found by its body, not only its title', () => {
    expect(top('delete', 4)).toContain('taste/T-35');
    expect(rank('requireText').map((h) => h.path)).toContain('taste/T-35');
  });

  it('ranks by relevance before the alphabet: DataTable first for "table", ErrorState not second', () => {
    const paths = rank('table').map((h) => h.path);
    expect(paths[0]).toBe('data-table');
    expect(paths[1]).not.toBe('error-state');
  });

  it('says why a hit matched when its name does not', () => {
    const why = (q: string, path: string) => search(q).find((m) => m.hit.path === path)?.why;
    expect(why('confirm', 'dialog')).toBe('Also called "confirm"');
    expect(why('requireText', 'taste/T-35')).toMatch(/requireText/);
    expect(why('Dialog', 'dialog')).toBe('');
  });

  // S8: a reason line is prose. It never quotes a rule's Wrong code, a table row or a backtick.
  it('never quotes Wrong code, table pipes or backticks in a reason line', () => {
    const rules = HITS.filter((h) => h.id.startsWith('r:'));
    expect(rules.length).toBeGreaterThan(40);
    for (const h of rules) expect(h.text, h.id).not.toMatch(/[|`]/);
    expect(HITS.find((h) => h.id === 'r:T-08')!.text).not.toContain('Atlas settings');
    expect(HITS.find((h) => h.id === 'r:T-08')!.text).toContain('Environments');
    expect(ruleText('- **Rule:** Say it.\n- **Wrong:** `<p style={{ margin: 3 }}>`\n  more wrong\n| a | b |\n- **Right:** `<p className="text-ink">`')).toBe('Say it. <p className="text-ink">');
    for (const q of ['hex', 'colour', 'delete', 'table', 'heading', 'loading', 'empty', 'code']) {
      for (const m of search(q)) expect(m.why, `${q} → ${m.hit.id}`).not.toMatch(/[|`]/);
    }
  });

  it('a live component always ranks above a folded name', () => {
    for (const q of ['card', 'table', 'modal', 'skeleton', 'section', 'empty', 'panel', 'menu']) {
      const hits = rank(q);
      const firstFolded = hits.findIndex((h) => h.folded);
      const lastLive = hits.map((h) => !h.folded && !h.token).lastIndexOf(true);
      if (firstFolded >= 0) expect(lastLive, q).toBeLessThan(firstFolded);
    }
    // A folded name is still found by its own name.
    expect(rank('TableFrame').map((h) => h.path)).toContain('folded/TableFrame');
  });

  it('every search keyword names a real page', () => {
    const pages = new Set([...ENTRIES.map((e) => e.slug), ...FOUNDATIONS.map((f) => f.page), 'folded', 'agents', 'get-started', 'taste', 'changelog']);
    expect(Object.keys(KEYWORDS).filter((k) => !pages.has(k))).toEqual([]);
  });
});

describe('Get started', () => {
  it('is the first row after Overview in the sidebar', () => {
    const { container } = render(withKit(<Shell route={{ kind: 'start' }}><GetStartedPage /></Shell>));
    const hrefs = [...container.querySelectorAll('nav[aria-label="Strata sections"] a[href^="#/"]')].map((a) => a.getAttribute('href'));
    expect(hrefs.slice(0, 2)).toEqual(['#/overview', '#/get-started']);
    cleanup();
  });

  it('shows install, the preset with its content spread, the CSS import, the providers and the lint config', () => {
    const { container } = render(withKit(<GetStartedPage />));
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    const text = container.textContent ?? '';
    // Step 7 is the template's own eslint.config.js with the rails added (GS_ESLINT_CONFIG), shown whole.
    for (const snippet of [CREATE, INSTALL, TAILWIND_CONFIG, APP_CSS, MAIN_TSX, APP_TSX, GS_ESLINT_CONFIG, GS_LINT, DARK_MODE]) {
      for (const line of snippet.split('\n').filter(Boolean)) expect(text).toContain(line.trim());
    }
    expect(text).toContain('...strata.content');
    expect(text).toContain("@import '@iluisa/strata/css'");
    // While the package is not on the registry, step 2 says where the tarball comes from.
    if (STRATA_SOURCE_NOTE) expect(container.querySelector('[data-install-source]')?.textContent).toBe(STRATA_SOURCE_NOTE.replace(/`/g, ''));
    expect(text).toContain('<DialogHost />');
    cleanup();
  });

  it('the Agents page shows the same lint config, in the form ESLint accepts', () => {
    const { container } = render(withKit(<AgentsPage />));
    for (const line of LINT_CONFIG.split('\n').filter(Boolean)) expect(container.textContent).toContain(line.trim());
    expect(container.textContent).toContain('export default [tasteConfig()]');
    expect(container.textContent).not.toContain('[...tasteConfig()]');
    expect(container.querySelector('a[href="#/get-started"]')).toBeTruthy();
    // An existing config is kept whole with the rails added last (Get started step 7), shown before the
    // standalone file, which is only for a project with none; and the check includes the types.
    expect(container.querySelector('[data-merge-intro]')?.textContent).toContain(MERGE_INTRO.replace(/`/g, ''));
    const text = container.textContent ?? '';
    expect(text.indexOf(MERGE_CONFIG.split('\n')[0])).toBeGreaterThan(0);
    expect(text.indexOf(MERGE_CONFIG.split('\n')[0])).toBeLessThan(text.indexOf('export default [tasteConfig()]'));
    expect(text).toContain('Only if the project has no eslint.config.js');
    // Where the entry goes comes before what to pass it; the lint snippets share one style (no semicolons, as the Vite template).
    expect(text.indexOf(MERGE_INTRO.replace(/`/g, ''))).toBeLessThan(text.indexOf(container.querySelector('[data-codename-option]')?.textContent ?? '~'));
    for (const code of [MERGE_CONFIG, LINT_CONFIG]) expect(code, code).not.toMatch(/;$/m);
    expect(container.querySelector('[data-type-check]')?.textContent).toBe(TYPE_CHECK.replace(/`/g, ''));
    // A test of a screen that opens a confirm: the hosts, the resets and cleanup, the same text the agent docs print.
    const hosts = container.querySelector('[data-test-hosts]')?.textContent ?? '';
    expect(hosts).toContain(A11Y_HOSTS.replace(/`/g, ''));
    for (const word of ['<DialogHost />', 'cleanup()', '__resetDialogsForTests()', '__resetToastsForTests()']) expect(A11Y_HOSTS_TEST).toContain(word);
    // The test runs in jsdom as written: its first line says so (without it, render fails with "document is not defined").
    expect(A11Y_HOSTS_TEST.split('\n')[0]).toBe('// @vitest-environment jsdom');
    expect(hosts).toContain('// @vitest-environment jsdom');
    for (const file of ['llms.txt', 'AGENTS.md', 'skills/strata-ui/SKILL.md']) {
      const text = readFileSync(resolve(__dirname, '../../packages/strata', file), 'utf8');
      expect(text, file).toContain(A11Y_HOSTS);
      expect(text, file).toMatch(/```tsx\n\s*\/\/ @vitest-environment jsdom\n\s*\/\/ src\/App\.test\.tsx/);
      expect(text, file).toContain("const dialog = await screen.findByRole('dialog', { name: 'Delete media-prod?' });");
    }
    cleanup();
  });
});

describe('search lands on the task, not the word', () => {
  it('sends "filter" to ToggleChips then DataTable, "empty" to StateMessage, "proper noun" to the product words and a page kind to the page patterns', () => {
    expect(search('filter').slice(0, 2).map((m) => m.hit.path)).toEqual(['toggle-chips', 'data-table']);
    expect(search('filter rows')[0].hit.path).toBe('data-table');
    expect(search('empty')[0].hit.path).toBe('state-message');
    for (const q of ['proper noun', 'product names', 'codename']) expect(search(q)[0].hit.path, q).toBe('get-started/product-words');
    for (const q of ['settings page', 'settings', 'list page', 'detail page']) expect(search(q)[0].hit.path, q).toBe('get-started/page-patterns');
  });
});

describe('copyable examples follow T-29', () => {
  it('caps a width only with the documented classes, never max-w-*', () => {
    const dir = resolve(__dirname, 'examples');
    const offenders = readdirSync(dir, { recursive: true, withFileTypes: false } as never)
      .map(String)
      .filter((f) => f.endsWith('.tsx'))
      .filter((f) => /\bmax-w-(?!none\b)/.test(readFileSync(resolve(dir, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('the site and the agent docs say the same', () => {
  const PKG = resolve(__dirname, '../../packages/strata');
  const doc = (f: string) => readFileSync(resolve(PKG, f), 'utf8');
  /** Markdown as the site draws it: no backticks, no bold marks, a link's label only. */
  const shown = (md: string) => md.replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/\*\*|`/g, '');

  it('prints the page patterns and the product words in llms.txt, AGENTS.md and the skill, word for word', () => {
    for (const f of ['llms.txt', 'AGENTS.md', 'skills/strata-ui/SKILL.md']) {
      const text = doc(f);
      for (const item of [...PAGE_PATTERN_ITEMS, ...PRODUCT_WORDS_ITEMS]) expect(text, `${f}: ${item.slice(0, 40)}`).toContain(`- ${item}`);
      for (const block of [PRODUCT_WORDS_INTRO, ...Object.values(PAGE_PATTERN_CODE).map(([, c]) => c), PRODUCT_NAMES_JSON, PRODUCT_WORDS_MAIN, PRODUCT_WORDS_LINT]) expect(text, f).toContain(block);
    }
    expect(doc('llms.txt')).toContain(kitProvider());
  });

  it('shows the same on Get started: the KitProvider paragraph in step 5, the page patterns and the product words', () => {
    const { container } = render(withKit(<GetStartedPage />));
    const text = container.textContent ?? '';
    expect(container.querySelector('#providers [data-kit-provider]')?.textContent).toBe(shown(kitProvider()));
    // Its two props are named in the paragraph; it points at no component card.
    expect(container.querySelector('[data-kit-provider] a[href="#/async-region"]')).toBeNull();
    for (const item of [...PAGE_PATTERN_ITEMS, ...PRODUCT_WORDS_ITEMS, PRODUCT_WORDS_INTRO]) expect(text, item.slice(0, 40)).toContain(shown(item));
    for (const code of [...Object.values(PAGE_PATTERN_CODE).map(([, c]) => c), PRODUCT_NAMES_JSON, PRODUCT_WORDS_MAIN, PRODUCT_WORDS_LINT]) for (const line of code.split('\n').filter(Boolean)) expect(text).toContain(line.trim());
    expect(container.querySelector('#page-patterns')).toBeTruthy();
    // The settings, list and detail pages, each under the bullet that describes it, in the llms.txt order.
    const titles = [...container.querySelectorAll('#page-patterns [data-page-patterns], #page-patterns pre')].map((e) => (e.tagName === 'PRE' ? 'code' : 'list'));
    expect(titles).toEqual(['list', 'code', 'list', 'code', 'list', 'code', 'list']);
    expect(container.querySelector('#product-words')).toBeTruthy();
    cleanup();
  });

  it('shows the same step 6 code as llms.txt', () => {
    const llms = doc('llms.txt');
    const step6 = llms.slice(llms.indexOf('6. Frame the app'), llms.indexOf('\n7. '));
    expect(step6).toContain(APP_TSX);
  });

  it('gives the Agents page the same tasteConfig() entry, and links Get started for the rest of the setup', () => {
    const { container } = render(withKit(<AgentsPage />));
    const opt = container.querySelector('[data-codename-option]');
    expect(opt?.querySelector('a[href="#/get-started/product-words"]')).toBeTruthy();
    for (const line of PRODUCT_WORDS_LINT.split('\n').filter(Boolean)) expect(opt?.textContent).toContain(line.trim());
    expect(container.textContent).not.toMatch(/properNouns: \[/);
    cleanup();
  });
});

describe('fix pass 5', () => {
  it('the changelog shows its headings in sentence case (T-07)', () => {
    const { container } = render(withKit(<DocPage doc="changelog" />));
    const heads = [...container.querySelectorAll('h2, h3, h4')].map((h) => h.textContent ?? '');
    expect(heads.some((h) => /Changes\b/.test(h))).toBe(false);
    expect(heads).toContain('Minor changes');
    cleanup();
  });

  it('the Agents page points at the shipped AGENTS.md and skill, and says no-codename needs your names', () => {
    const { container } = render(withKit(<AgentsPage />));
    expect(container.querySelector('a[href="AGENTS.md"]')).toBeTruthy();
    expect(container.querySelector('a[href="skills/strata-ui/SKILL.md"]')).toBeTruthy();
    const opt = container.querySelector('[data-codename-option]')?.textContent ?? '';
    expect(opt).toContain("'strata/no-codename': ['error', { names: [");
    expect(opt).toContain('properNouns');
    cleanup();
  });

  it('a folded page shows its own row, under Folded names, as the current one', () => {
    const { container } = render(withKit(<Shell route={{ kind: 'component', slug: 'skeleton' } as never}><p>x</p></Shell>));
    const current = container.querySelector('aside[data-band="section-nav"] [aria-current]');
    expect(current?.textContent).toContain('Skeleton');
    const rows = [...container.querySelectorAll('aside[data-band="section-nav"] a')].map((a) => a.textContent ?? '');
    expect(rows[rows.findIndex((r) => r.includes('Folded names')) + 1]).toContain('Skeleton');
    cleanup();
  });

  it('a terminal block leaves version numbers plain (N11); code keeps them', () => {
    const { container } = render(<><CodeBlock title="Terminal" code="npm create vite@6.1.1 my-app" /><CodeBlock label="x.ts" code="const n = 3;" /></>);
    const [term, code] = [...container.querySelectorAll('pre')];
    expect(term.querySelector('span.text-info')).toBeNull();
    expect(code.querySelector('span.text-info')?.textContent).toBe('3');
    cleanup();
  });

  it('the Dialog configurator edits its body in a textarea (N4)', async () => {
    const { config } = await import('./configs/dialog');
    expect(config.controls.find((c) => c.name === 'body')).toMatchObject({ kind: 'text', multiline: true });
  });
});

describe('props table types (N2)', () => {
  it('drops the parentheses left around a lone function type', async () => {
    const { typeText } = await import('./site/PropsTable');
    expect(typeText('((row: T) => void) | undefined')).toBe('(row: T) => void');
    expect(typeText('(a: string) => (b: number) | undefined')).toBe('(a: string) => (b: number)');
    expect(typeText('string | undefined')).toBe('string');
  });
});

describe('fix pass 6', () => {
  it('a Get started step is a search hit and an address (S6)', () => {
    const top = search('dark mode')[0].hit;
    expect(top.label).toBe('Get started › Dark mode');
    expect(top.path).toBe('get-started/dark-mode');
    expect(parse('#/get-started/dark-mode')).toEqual({ kind: 'start', step: 'dark-mode' });
    expect(parse('#/get-started')).toEqual({ kind: 'start' });
    const { container } = render(withKit(<GetStartedPage />));
    for (const [id] of START_STEPS) expect(container.querySelector(`[id="${id}"]`), id).toBeTruthy();
    cleanup();
  });

  it('the Toast page says "Replaces" and writes a prose name as text, not code (S8)', () => {
    const entry = ENTRIES.find((e) => e.slug === 'toast')!;
    const { container } = render(withKit(<ComponentPage entry={entry} />));
    const box = container.querySelector('[data-use-instead-of]')!;
    expect(box.textContent).toContain('Replaces');
    expect(box.textContent).not.toMatch(/Use instead of/i);
    expect([...box.querySelectorAll('code')].map((c) => c.textContent)).not.toContain('A hand-rolled toast container or notice hook');
    cleanup();
  });

  it('the theme switch offers System first and the page title follows the route (S5, N3)', () => {
    const { container } = render(withKit(<Shell route={{ kind: 'start' }}><p>x</p></Shell>));
    const labels = [...container.querySelectorAll('button, [role="radio"]')].map((b) => b.textContent?.trim()).filter((t) => t === 'System' || t === 'Light' || t === 'Dark');
    expect(labels.slice(0, 3)).toEqual(['System', 'Light', 'Dark']);
    expect(document.title).toBe('Get started · Strata');
    cleanup();
  });

  it('the search results list is never a Tab stop: Tab from the field goes to the next control', () => {
    const { container } = render(withKit(<Shell route={{ kind: 'start' }}><p>x</p></Shell>));
    const list = container.querySelector('[data-search-results]')!;
    expect(list.getAttribute('role')).toBe('listbox');
    expect(list.getAttribute('tabindex')).toBe('-1');
    cleanup();
  });

  it('the ToastRegion props table lists both placements (S3)', () => {
    const { container } = render(withKit(<PropsTable name="ToastRegion" />));
    expect(container.textContent).toContain("'bottom-right'");
    expect(container.textContent).toContain("'top-right'");
    cleanup();
  });
});

describe('fix pass 7', () => {
  it('the Skeleton page renders backticked names as code, teaches the state prop, and its examples nest no KitProvider (S3, S9)', () => {
    const entry = ENTRIES.find((e) => e.slug === 'skeleton')!;
    const { container } = render(withKit(<ComponentPage entry={entry} />));
    const box = container.querySelector('[data-use-instead-of]')!;
    expect(box.textContent).not.toContain('`');
    expect([...box.querySelectorAll('code')].map((c) => c.textContent)).toEqual(expect.arrayContaining(['animate-pulse', 'state="loading"']));
    expect(entry.usage?.when?.join(' ')).toContain('state="loading"');
    expect(entry.usage?.when?.[0]).not.toMatch(/^Not\b/);
    cleanup();
    for (const f of readdirSync(resolve(__dirname, 'examples/skeleton'))) {
      expect(readFileSync(resolve(__dirname, 'examples/skeleton', f), 'utf8'), f).not.toMatch(/KitProvider|timing/);
    }
  });

  it('the Agents page prompt ends with the type-check (S2)', () => {
    const { container } = render(withKit(<AgentsPage />));
    expect(container.textContent).toContain('npx tsc -b');
    expect(container.textContent).toMatch(/npm run build/);
    cleanup();
  });
});

describe('fix pass 10', () => {
  /** Every file under a folder, recursively. */
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(resolve(d, e.name)) : [resolve(d, e.name)]));

  it('every kit export a site example uses has a reference entry: a page or a table on one (S2)', () => {
    const onSite = new Set(ENTRIES.flatMap((e) => [e.name, ...e.props]));
    const missing = new Set<string>();
    for (const f of walk(resolve(__dirname, 'examples'))) {
      for (const m of readFileSync(f, 'utf8').matchAll(/import\s+\{([^}]+)\}\s+from\s+'@iluisa\/strata\/kit'/g)) {
        for (const raw of m[1].split(',')) {
          const name = raw.trim().split(/\s+as\s+/)[0];
          if (!name || name.startsWith('type ')) continue;
          if (!onSite.has(name) || !API[name]) missing.add(`${name} (${f.split('/examples/')[1]})`);
        }
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('no component page shows raw markdown: a backtick outside code (S1)', () => {
    for (const entry of ENTRIES) {
      const { container } = render(withKit(<ComponentPage entry={entry} />));
      // Code blocks and specimens may hold backticks (template literals); prose may not.
      for (const el of container.querySelectorAll('pre, [data-example], [data-specimen], iframe')) el.remove();
      const prose = [...container.querySelectorAll('p, li, td, th, h1, h2, h3, h4, caption')].map((e) => e.textContent ?? '').join('\n');
      expect(prose, entry.slug).not.toMatch(/`/);
      cleanup();
    }
  });

  it('a function table says what it is: no "(required)" or Default on a return value, and a component with no props says so in a line (S4)', () => {
    let r = render(withKit(<PropsTable name="useNotice" />));
    expect(r.container.textContent).not.toContain('(required)');
    expect([...r.container.querySelectorAll('th')].map((t) => t.textContent)).not.toContain('Default');
    expect(r.container.textContent).toContain("Returns the toast's id");
    cleanup();
    r = render(withKit(<PropsTable name="confirmDialog" />));
    expect(r.container.textContent).toMatch(/false.*Cancel, Escape/);
    const confirmRow = [...r.container.querySelectorAll('tr')].find((tr) => tr.textContent?.startsWith('confirmLabel'));
    expect(confirmRow?.textContent).toContain('"Confirm"');
    cleanup();
    r = render(withKit(<PropsTable name="DialogHost" />));
    expect(r.container.querySelector('table')).toBeNull();
    expect(r.container.querySelector('[data-no-props]')?.textContent).toBe('DialogHost takes no props.');
    cleanup();
    for (const name of Object.keys(API)) for (const p of API[name].props) if (!p.required) expect(p.type, `${name}.${p.name}`).not.toMatch(/ \| undefined$/);
  });
});

describe('an example\'s app links stay on the stage (fix 14)', () => {
  for (const slug of ['section-band', 'not-available', 'data-table']) {
    it(`${slug}: a click on an app path is cancelled; the kit's own handler still runs`, () => {
      const entry = ENTRIES.find((e) => e.slug === slug)!;
      const { container } = render(withKit(<ComponentPage entry={entry} />));
      const links = [...container.querySelectorAll<HTMLAnchorElement>('[data-preview] a[href^="/"]')];
      expect(links.length).toBeGreaterThan(0);
      for (const a of links) {
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        a.dispatchEvent(click);
        expect(click.defaultPrevented, a.getAttribute('href')!).toBe(true);
      }
      cleanup();
    });
  }
});

describe('a demo app link stays on the site', () => {
  it('a click on a pasted route (/services/…) in a preview is held on the stage, plain, modified or middle', () => {
    const { container } = render(withKit(<ComponentPage entry={ENTRIES.find((e) => e.slug === 'data-table')!} />));
    const links = [...container.querySelectorAll<HTMLAnchorElement>('[data-preview] a[href^="/services/"]')];
    expect(links.length).toBeGreaterThan(0);
    for (const a of links) {
      for (const init of [{ button: 0 }, { button: 0, metaKey: true }, { button: 0, ctrlKey: true }]) {
        const ev = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
        a.dispatchEvent(ev);
        expect(ev.defaultPrevented, `${a.getAttribute('href')} ${JSON.stringify(init)}`).toBe(true);
      }
      const aux = new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 });
      a.dispatchEvent(aux);
      expect(aux.defaultPrevented).toBe(true);
    }
    cleanup();
  });
});

describe('the Overview grid', () => {
  const groups = byCategory().map((g) => ({ ...g, entries: g.entries.filter((e) => !e.deprecated) })).filter((g) => g.entries.length > 0);
  it('fills every group\'s rows: no hole beside a wide tile', () => {
    for (const g of groups) {
      const units = packGroup(g.entries).reduce((n, t) => n + (t.wide ? 2 : 1), 0);
      expect(units % 4, g.category).toBe(0);
    }
  });
  it('sizes a tile by its render: a button is narrow, a row of buttons beside a note is wide', () => {
    const all = groups.flatMap((g) => packGroup(g.entries));
    const wide = (slug: string) => all.find((t) => t.entry.slug === slug)?.wide;
    expect(wide('button')).toBe(false);
    for (const s of ['form-actions', 'dialog', 'sparkline', 'toggle-chips']) expect(wide(s), s).toBe(true);
  });
});
