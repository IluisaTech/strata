import { useEffect, useState } from 'react';
import { DEPRECATIONS } from '@iluisa/strata/kit';
import { FOUNDATIONS } from '../foundations/Foundations';
import { ENTRIES } from '../registry';

/**
 * A hash router with one flat address per page, `#/<id>`, so the site's
 * sidebar is the kit's own `SectionBand` (each row links to `#/<id>`):
 * `#/overview`, `#/<component slug>`, `#/<foundation page>`, `#/folded`,
 * `#/get-started` (`#/get-started/dark-mode` lands on one step), `#/agents`, `#/demo/notes`, `#/demo/chat`, `#/demo/call[/<state>]` and `#/demo/diagrams[/<start>]` (full-screen demos, outside the site's frame), `#/taste` (`#/taste/T-07` lands on one rule), `#/changelog`. A component's export name lands on its page (`#/DataTable`),
 * and a folded name lands on its row of the folded-names page
 * (`#/SectionCard`). The older `#/components/<slug>` and
 * `#/foundations/<page>` links still land. Anything else is not found.
 */
export type Route =
  | { kind: 'index' }
  | { kind: 'component'; slug: string }
  | { kind: 'foundation'; page: string }
  | { kind: 'folded'; name?: string }
  | { kind: 'agents' }
  | { kind: 'start'; step?: string }
  | { kind: 'doc'; doc: 'taste' | 'changelog'; anchor?: string }
  | { kind: 'demo'; name: 'notes' }
  | { kind: 'demo'; name: 'chat' }
  | { kind: 'demo'; name: 'call'; state?: CallDemoState }
  | { kind: 'demo'; name: 'diagrams'; start?: 'empty' | 'flowchart' | 'board' | 'architecture' | 'no-access' }
  | { kind: 'notfound'; path: string };

const FOUNDATION_PAGES: readonly string[] = FOUNDATIONS.map((f) => f.page);

/** `SectionCard`, `section-card` and `sectioncard` all fold to one key. */
export const keyOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

const FOLDED_BY_KEY = new Map(Object.keys(DEPRECATIONS).map((n) => [keyOf(n), n]));

/**
 * Exports with no props table of their own, and the page that covers each:
 * functions and hooks the rules and llms.txt name (`confirmDialog` on Dialog,
 * `pushToast` on Toast) and the app's setup pieces (Get started).
 */
export const ALIASES: Record<string, Route> = {
  confirmDialog: { kind: 'component', slug: 'dialog' },
  noticeDialog: { kind: 'component', slug: 'dialog' },
  pushToast: { kind: 'component', slug: 'toast' },
  useNotice: { kind: 'component', slug: 'toast' },
  useSectionBandDrill: { kind: 'component', slug: 'section-band' },
  SectionBandHost: { kind: 'component', slug: 'section-band' },
  STATUS: { kind: 'component', slug: 'status-tag' },
  DEPRECATIONS: { kind: 'folded' },
  KitProvider: { kind: 'start' },
  KIT_DEFAULTS: { kind: 'start' },
  configureKit: { kind: 'start' },
};
const ALIAS_BY_KEY = new Map(Object.entries(ALIASES).map(([n, r]) => [keyOf(n), r]));

/** A folded name that still has its own page (Skeleton, Modal) keeps it; the rest go to the folded-names table. */
function resolve(id: string): Route | undefined {
  const k = keyOf(id);
  const entry = ENTRIES.find((e) => e.slug === id) ?? ENTRIES.find((e) => keyOf(e.slug) === k || keyOf(e.name) === k);
  if (entry) return { kind: 'component', slug: entry.slug };
  const folded = FOLDED_BY_KEY.get(k);
  if (folded) return { kind: 'folded', name: folded };
  // A component documented on another's page (`LinkButton` on Button, `TextField` on Field).
  const host = ENTRIES.find((e) => !e.deprecated && e.props.some((p) => keyOf(p) === k));
  if (host) return { kind: 'component', slug: host.slug };
  return ALIAS_BY_KEY.get(k);
}

/** The states `#/demo/call/<state>` draws, in the demo's menu order. */
export const CALL_DEMO_STATES = [
  'bar', 'live', 'connecting', 'alone', 'two', 'many', 'share', 'own-share', 'muted', 'poor', 'reconnecting', 'no-permission', 'no-device',
  'recording', 'consent', 'failed', 'ended', 'prejoin', 'guest', 'lobby', 'expired', 'denied',
] as const;
export type CallDemoState = typeof CALL_DEMO_STATES[number];

export function parse(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  let parts: string[];
  try { parts = raw.split('/').filter(Boolean).map(decodeURIComponent); } catch { parts = [raw]; }
  if (!parts[0] || parts[0] === 'overview') return { kind: 'index' };
  if (parts[0] === 'agents') return { kind: 'agents' };
  if (parts[0] === 'demo' && parts[1] === 'notes' && parts.length === 2) return { kind: 'demo', name: 'notes' };
  if (parts[0] === 'demo' && parts[1] === 'chat' && parts.length === 2) return { kind: 'demo', name: 'chat' };
  if (parts[0] === 'demo' && parts[1] === 'call' && parts.length <= 3) {
    const state = parts[2];
    if (state === undefined) return { kind: 'demo', name: 'call' };
    if ((CALL_DEMO_STATES as readonly string[]).includes(state)) return { kind: 'demo', name: 'call', state: state as CallDemoState };
  }
  if (parts[0] === 'demo' && parts[1] === 'diagrams' && parts.length <= 3) {
    const start = parts[2];
    if (start === undefined) return { kind: 'demo', name: 'diagrams' };
    if (start === 'empty' || start === 'flowchart' || start === 'board' || start === 'architecture' || start === 'no-access') return { kind: 'demo', name: 'diagrams', start };
  }
  if (parts[0] === 'get-started' || parts[0] === 'install' || parts[0] === 'setup') return { kind: 'start', step: parts[1] };
  if (parts[0] === 'taste' || parts[0] === 'changelog') return { kind: 'doc', doc: parts[0], anchor: parts[1] };
  if (parts[0] === 'folded') return { kind: 'folded', name: parts[1] && FOLDED_BY_KEY.get(keyOf(parts[1])) };
  if (parts[0] === 'foundations' && parts[1] && FOUNDATION_PAGES.includes(parts[1])) return { kind: 'foundation', page: parts[1] };
  if (FOUNDATION_PAGES.includes(parts[0])) return { kind: 'foundation', page: parts[0] };
  const id = parts[0] === 'components' && parts[1] ? parts[1] : parts.length === 1 ? parts[0] : undefined;
  return (id && resolve(id)) || { kind: 'notfound', path: parts.join('/') };
}

/** The sidebar row a route is current under. */
export const idOf = (r: Route): string =>
  r.kind === 'component' ? r.slug
    : r.kind === 'foundation' ? r.page
      : r.kind === 'folded' ? 'folded'
        : r.kind === 'agents' ? 'agents'
        : r.kind === 'start' ? 'get-started'
          : r.kind === 'doc' ? r.doc
          : r.kind === 'demo' ? `demo-${r.name}`
          : r.kind === 'notfound' ? '' : 'overview';

export const hrefOf = (r: Route): string =>
  r.kind === 'folded' && r.name ? `#/folded/${encodeURIComponent(r.name)}`
    : r.kind === 'doc' && r.anchor ? `#/${r.doc}/${encodeURIComponent(r.anchor)}`
      : r.kind === 'start' && r.step ? `#/get-started/${encodeURIComponent(r.step)}`
      : r.kind === 'demo' ? `#/demo/${r.name}${r.name === 'diagrams' && r.start ? `/${r.start}` : r.name === 'call' && r.state ? `/${r.state}` : ''}`
      : `#/${encodeURIComponent(idOf(r))}`;

export const go = (r: Route) => { window.location.hash = hrefOf(r).slice(1); };

/** Navigate to a sidebar row by its id. */
export const goId = (id: string) => { window.location.hash = `/${encodeURIComponent(id)}`; };

/** Navigate to a raw path (`folded/SectionCard`). */
export const goPath = (path: string) => { window.location.hash = `/${path}`; };

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parse(window.location.hash));
      // The page scrolls inside its own column, beside the sidebar; on a
      // narrow window the whole document scrolls instead.
      document.getElementById('main-content')?.scrollTo(0, 0);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/**
 * Pages whose name is close to a string that matched nothing: a shared
 * prefix or substring first, then by edit distance. For "Did you mean".
 */
export function suggest<T extends { name: string }>(query: string, pool: T[], n = 5): T[] {
  const q = keyOf(query);
  if (!q) return [];
  const score = (name: string) => {
    const k = keyOf(name);
    if (k === q) return 0;
    // A short name inside a long query (card in "sectoncard") is not close: it falls to the distance.
    const near = Math.min(k.length, q.length) / Math.max(k.length, q.length) >= 0.6;
    if (k.startsWith(q) || (q.startsWith(k) && near)) return 1;
    if (k.includes(q) || (q.includes(k) && near)) return 2;
    return 3 + distance(q, k) / Math.max(q.length, k.length);
  };
  return pool
    .map((x) => ({ x, s: score(x.name) }))
    .filter((r) => r.s < 3.6)
    .sort((a, b) => a.s - b.s || a.x.name.localeCompare(b.x.name))
    .slice(0, n)
    .map((r) => r.x);
}

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
}
