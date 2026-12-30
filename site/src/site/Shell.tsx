import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { Button, Input, SectionBand, SegmentedControl, Surface, type SectionNavItem } from '@iluisa/strata/kit';
import { byCategory } from '../registry';
import { FOUNDATIONS } from '../foundations/Foundations';
import { goId, goPath, idOf, type Route } from './router';
import { search, type Hit } from './search';
import { NavIcon } from './icons';
import strata from '@iluisa/strata/package.json';

type Theme = 'system' | 'light' | 'dark';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const systemDark = () => typeof matchMedia === 'function' && matchMedia(DARK_QUERY).matches;

/** The reader's choice: System (the default, following the OS), Light or Dark; `?theme=` and the stored choice win. */
export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    let t: string | null = null;
    try { t = new URLSearchParams(location.search).get('theme') ?? localStorage.getItem('strata-theme'); } catch { /* storage off */ }
    return t === 'light' || t === 'dark' ? t : 'system';
  });
  useEffect(() => {
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && systemDark()));
    apply();
    try {
      if (theme === 'system') localStorage.removeItem('strata-theme');
      else localStorage.setItem('strata-theme', theme);
    } catch { /* storage off: the toggle still works */ }
    if (theme !== 'system' || typeof matchMedia !== 'function') return undefined;
    const mq = matchMedia(DARK_QUERY);
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  return [theme, setTheme];
}

/** The pages that are not components. */
export const REFERENCE = [
  { id: 'folded', label: 'Folded names' },
  { id: 'agents', label: 'For coding agents' },
  { id: 'taste', label: 'Taste rules' },
  { id: 'changelog', label: 'Changelog' },
] as const;

/**
 * The sidebar's rows: Overview, Get started and the foundations first, then the components
 * by category, then the reference pages. A folded component's own page stays
 * reachable by its address but is not listed (the folded-names page lists
 * every folded name) until it is open.
 */
function useSiteSections(): SectionNavItem[] {
  return useMemo(() => {
    const rows: SectionNavItem[] = [
      { id: 'overview', label: 'Overview', icon: <NavIcon id="overview" /> },
      { id: 'get-started', label: 'Get started', icon: <NavIcon id="get-started" /> },
    ];
    for (const f of FOUNDATIONS) rows.push({ id: f.page, label: f.title, group: 'Foundations', icon: <NavIcon id={f.page} /> });
    for (const g of byCategory()) {
      for (const e of g.entries) {
        // A folded page says so on its row; the page itself names what it folded into.
        rows.push({ id: e.slug, label: e.deprecated ? `${e.name} (folded)` : e.name, group: g.category, icon: <NavIcon id={e.slug} folded={!!e.deprecated} />, unlisted: !!e.deprecated });
      }
    }
    for (const r of REFERENCE) rows.push({ id: r.id, label: r.label, group: 'Reference', icon: <NavIcon id={r.id} /> });
    return rows;
  }, []);
}

/**
 * The header search: a search field (the kit's Input, a magnifier, the ⌘K
 * hint) over a list of pages, rules, folded names and tokens. ⌘K, Ctrl+K and
 * "/" focus it from anywhere with the last query cleared; arrow keys move,
 * Enter opens, Escape closes. The field is a combobox and the list its
 * listbox, so a screen reader hears the active hit.
 */
function SiteSearch() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => search(query), [query]);
  const hits = useMemo(() => matches.map((m) => m.hit), [matches]);
  const listId = useId();
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      const hot = ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey);
      if (!hot) return;
      e.preventDefault();
      setQuery('');
      setActive(0);
      setOpen(true);
      field.current?.focus();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [active, open]);
  const pick = (h: Hit | undefined) => {
    if (!h) return;
    setOpen(false);
    setQuery('');
    field.current?.blur();
    // Focus follows the reader to the new page's heading once it has rendered, not back to the top of the document.
    window.addEventListener('hashchange', () => requestAnimationFrame(() => {
      const h1 = document.querySelector<HTMLElement>('#main-content h1');
      if (h1) { if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
      else document.getElementById('main-content')?.focus({ preventScroll: true });
    }), { once: true });
    goPath(h.path.split('/').map(encodeURIComponent).join('/'));
  };
  const optionId = (i: number) => `${listId}-${i}`;
  return (
    <div className="relative w-full max-md:order-last md:w-96" data-site-search>
      <Input
        ref={field}
        type="search"
        role="combobox"
        aria-label="Search the docs"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && hits[active] ? optionId(active) : undefined}
        placeholder="Search components, rules and tokens"
        value={query}
        prefix={<Search className="h-4 w-4 text-ink-faint" aria-hidden />}
        suffix={query
          ? <Button size="icon-sm" variant="ghost" aria-label="Clear the search" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQuery(''); setActive(0); field.current?.focus(); }}><X className="h-3.5 w-3.5" aria-hidden /></Button>
          : <span aria-hidden className="rounded-sm border border-edge px-1 text-meta text-ink-faint" data-search-hint>⌘K</span>}
        onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { e.preventDefault(); if (open) setOpen(false); else setQuery(''); }
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.max(0, Math.min(hits.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
          } else if (e.key === 'Enter') { e.preventDefault(); pick(hits[active]); }
        }}
      />
      {/* The count, or that nothing matches, read politely as the query changes (WCAG 4.1.3); always in the page, so a change is heard. */}
      <p role="status" className="sr-only" data-search-status>
        {open && query.trim() ? (hits.length === 0 ? `Nothing matches “${query}”.` : `${hits.length} ${hits.length === 1 ? 'result' : 'results'}.`) : ''}
      </p>
      {/* A floating plane (T-25 e): the kit's bordered Surface, raised; wider than the field, so a rule's title fits. */}
      <div className="absolute left-0 top-full z-30 mt-1 w-[min(36rem,calc(100vw_-_2rem))]" hidden={!open}>
        <Surface frame="bordered" flush className="bg-raised shadow-raised">
          <div ref={list} id={listId} role="listbox" aria-label={matches[0]?.close ? 'Close matches' : 'Search results'}
            // Driven by the field's aria-activedescendant; never a Tab stop itself (Chromium makes a scroller one).
            tabIndex={-1} className="max-h-[26rem] overflow-y-auto py-1" data-search-results>
            {matches[0]?.close && <div role="presentation" className="px-3 pb-1 pt-1.5 text-meta font-medium text-ink-muted" data-search-close>Close matches</div>}
            {matches.map(({ hit: h, why }, i) => (
              <div
                key={h.id}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                // mousedown, not click: the field's blur would close the list before a click lands.
                onMouseDown={(e) => { e.preventDefault(); pick(h); }}
                onMouseMove={() => { if (i !== active) setActive(i); }}
                // The active row is the one Enter opens: a filled row the fill alone marks it.
                className={`cursor-pointer py-1.5 pl-3.5 pr-3 ${i === active ? 'bg-neutral-bg forced-colors:bg-[Highlight] forced-colors:text-[HighlightText] forced-colors:[forced-color-adjust:none]' : ''}`}
                data-hit={h.id}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className={`min-w-0 truncate text-sm ${h.folded ? 'text-ink-muted' : 'text-ink'}`}>{h.label}</span>
                  <span className="shrink-0 text-meta text-ink-muted">{h.kind}</span>
                </div>
                {why && <div className="truncate text-meta text-ink-muted" data-hit-why>{why}</div>}
              </div>
            ))}
            {hits.length === 0 && <p className="px-3 py-2 text-small text-ink-muted">Nothing matches “{query}”. Try a word such as table, confirm or loading.</p>}
          </div>
        </Surface>
      </div>
    </div>
  );
}

const HEADER_LINK = 'rounded-sm text-small text-ink-muted hover:text-ink';

/** The site frame: a skip link, an app bar (search, the agent files, the theme) and the left nav beside the page. */
export function Shell({ route, missing = false, children }: { route: Route; /** The address has no page: the tab says so. */ missing?: boolean; children: ReactNode }) {
  const [theme, setTheme] = useTheme();
  const listed = useSiteSections();
  const routeId = idOf(route);
  // A folded component's page is not listed; while it is open, its row shows
  // under Folded names and is the current one.
  const sections = useMemo(() => {
    const open = listed.find((s) => s.id === routeId && s.unlisted);
    if (!open) return listed;
    return listed.filter((s) => s !== open).flatMap((s) => (s.id === 'folded' ? [s, { ...open, unlisted: false, group: s.group }] : [s]));
  }, [listed, routeId]);
  const active = routeId;
  // Each page names itself in the tab and in history: "Data table · Strata".
  const pageLabel = sections.find((s) => s.id === routeId)?.label.replace(/ \(folded\)$/, '');
  useEffect(() => {
    document.title = missing ? 'Page not found · Strata' : route.kind === 'index' || !pageLabel ? 'Strata' : `${pageLabel} · Strata`;
  }, [route.kind, pageLabel, missing]);
  // A route change is said politely, as Next.js and Gatsby announce theirs: a sidebar link keeps focus, so a
  // screen reader would otherwise hear nothing of the new page. Not on the first load, which the page title says.
  const [announced, setAnnounced] = useState('');
  const lastRoute = useRef<string | null>(null);
  useEffect(() => {
    const from = lastRoute.current;
    lastRoute.current = `${routeId}`;
    if (from === null || from === `${routeId}`) return;
    setAnnounced(missing ? 'Page not found' : route.kind === 'index' || !pageLabel ? 'Overview' : pageLabel);
  }, [routeId, route.kind, pageLabel, missing]);
  useEffect(() => {
    // Keep the current page's row in view. Scroll the band only: scrollIntoView would move the page too.
    // An address with no row (not found) leaves the band where it is.
    const band = document.querySelector<HTMLElement>('aside[data-band="section-nav"]');
    const cur = band?.querySelector<HTMLElement>('[aria-current]');
    if (!band || !cur) return;
    const top = cur.getBoundingClientRect().top - band.getBoundingClientRect().top + band.scrollTop;
    if (top < band.scrollTop || top > band.scrollTop + band.clientHeight - 40) band.scrollTop = Math.max(0, top - band.clientHeight / 2);
  }, [active]);
  return (
    <div className="relative flex min-h-screen flex-col bg-canvas text-ink md:h-screen">
      {/* Below `md` the bar wraps (search on its own row) and the whole page scrolls, so nothing needs a sideways scroll at 320 px. */}
      <a
        href="#main-content"
        onClick={(e) => { e.preventDefault(); document.getElementById('main-content')?.focus(); }}
        className="sr-only z-50 rounded-md bg-panel px-3 py-2 text-sm text-ink shadow-raised focus:not-sr-only focus:absolute focus:left-3 focus:top-2"
        data-skip-link
      >
        Skip to content
      </a>
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-edge bg-frame px-4 py-2 md:h-12 md:flex-nowrap md:gap-6 md:py-0">
        <a href="#/" className="flex shrink-0 items-baseline gap-2 rounded-sm">
          <span className="text-sm font-semibold text-ink">Strata</span>
          <span className="text-meta text-ink-muted">{strata.version}</span>
        </a>
        <SiteSearch />
        <nav aria-label="Files" className="flex flex-wrap items-center gap-x-4 gap-y-1 md:ml-auto">
          <a className={HEADER_LINK} href="#/changelog">Changelog</a>
          <a className={HEADER_LINK} href="#/taste">Taste rules</a>
          <a className={HEADER_LINK} href="llms.txt" target="_blank" rel="noopener">llms.txt</a>
        </nav>
        <SegmentedControl
          label="Theme"
          value={theme}
          onChange={(t) => setTheme(t)}
          segments={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
        />
      </header>
      {/* The site's sidebar is the kit's own section band: grouped rows with a glyph each; arrow keys walk the rows. */}
      <div className="flex min-h-0 flex-1">
        <SectionBand title="Strata" navLabel="" basePath="#" items={sections} active={active} onSectionChange={goId}>
          <main id="main-content" tabIndex={-1} className="relative min-w-0 flex-1 px-4 pb-16 pt-6 md:overflow-y-auto md:px-8">
            {/* One content column for every page, the overview included: the same left and right edges. Prose inside it keeps a narrower measure (styles.css). */}
            <div className="mx-auto max-w-[68rem]"><div className="max-w-[60rem]" data-content-column>{children}</div></div>
            {/* Last in main, so it is not part of the page's opening words. */}
            <p role="status" className="sr-only" data-route-announcer>{announced}</p>
          </main>
        </SectionBand>
      </div>
    </div>
  );
}
