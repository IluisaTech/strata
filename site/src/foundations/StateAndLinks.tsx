import { DataTable, Section } from '@iluisa/strata/kit';
import { CodeBlock } from '../site/CodeBlock';

interface Place { where: string; what: string; why: string; hook: string }

const PLACES: Place[] = [
  {
    where: 'The address',
    what: 'The view: a tab, the search, a filter, the sort, a page, an opened item, a map\'s view.',
    why: 'A link opens what the sender saw, Back undoes a step, and a reload keeps the place.',
    hook: 'useUrlState, useListState({ url })',
  },
  {
    where: 'Kept for the person',
    what: 'How this person likes to see a screen: a collapsed panel, a density, a column width.',
    why: 'It is about the person, not the view, so it never travels in a link; it should hold next visit.',
    hook: 'usePersistedState',
  },
  {
    where: 'Component state',
    what: 'Work in progress: a selection, a draft, an open menu, a hover.',
    why: 'A link never carries a half-finished action, and a draft is guarded by the unsaved-changes question instead.',
    hook: 'useState, useListState selection, useUnsavedChanges',
  },
  {
    where: 'The app\'s data layer',
    what: 'What the server says: rows, a record, counts.',
    why: 'Fetching, caching and refetching are a data library\'s job. We pair the kit with TanStack Query; the kit\'s hooks only hold what is shown.',
    hook: 'useResource, or your data library',
  },
];

const REACT_ROUTER = `import { useEffect } from 'react';
import { Link as RouterLink, useBlocker, useLocation, useNavigate } from 'react-router-dom';
import { KIT_DEFAULTS, type KitConfig } from '@iluisa/strata/kit';
import type { KitRouter } from '@iluisa/strata/kit/state';

const router: KitRouter = {
  useSearch() {
    const { search, pathname, hash } = useLocation();
    const navigate = useNavigate();
    return { search, setSearch: (next, how) => navigate({ pathname, search: next, hash }, { replace: how === 'replace' }) };
  },
  // useBlocker needs a data router (createBrowserRouter), React Router 6.4 and later.
  useBlocker(when, ask) {
    const blocker = useBlocker(when);
    useEffect(() => {
      if (blocker.state === 'blocked') void ask().then((ok) => (ok ? blocker.proceed() : blocker.reset()));
    }, [blocker.state]);
  },
};

export const kitConfig: KitConfig = { ...KIT_DEFAULTS, Link: RouterLink, router };`;

const NEXT = `'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { KitRouter } from '@iluisa/strata/kit/state';

// The App Router has no navigation blocker: unsaved changes are held for
// closing the tab and for confirmLeave(); hold your own links with it.
const router: KitRouter = {
  useSearch() {
    const params = useSearchParams();
    const pathname = usePathname();
    const r = useRouter();
    const search = params.toString();
    return {
      search: search ? \`?\${search}\` : '',
      setSearch: (next, how) => (how === 'push' ? r.push : r.replace)(\`\${pathname}\${next}\`, { scroll: false }),
    };
  },
};`;

const SERVER_PREFS = `import type { KitStorage } from '@iluisa/strata/kit/state';

// Reads from a cache the app filled at sign-in; writes go to the server too.
export function serverPreferences(cache: Map<string, string>, save: (key: string, value: string | null) => void): KitStorage {
  return {
    get: (key) => cache.get(key) ?? null,
    set: (key, value) => { cache.set(key, value); save(key, value); },
    remove: (key) => { cache.delete(key); save(key, null); },
  };
}`;

/** The design rule: what goes in the address, what is kept for the person, and what stays in the component. */
export function StateAndLinks() {
  return (
    <div className="space-y-section">
      <Section title="Where state lives" ruled>
        <DataTable<Place>
          caption="Where state lives"
          rows={PLACES}
          rowKey={(p) => p.where}
          height="auto"
          valign="top"
          columns={[
            { key: 'where', header: 'Where', width: '11rem', render: (p) => <span className="font-medium text-ink">{p.where}</span> },
            { key: 'what', header: 'What goes there', flex: true, render: (p) => <span className="text-small">{p.what}</span> },
            { key: 'why', header: 'Why', width: '20rem', render: (p) => <span className="text-small text-ink-muted">{p.why}</span> },
            { key: 'hook', header: 'With', width: '12rem', render: (p) => <code className="font-mono text-xs text-ink">{p.hook}</code> },
          ]}
        />
      </Section>
      <Section title="Replace or push" ruled>
        <div className="max-w-3xl space-y-2 text-small leading-relaxed">
          <p>Refining what is shown replaces the history entry: filter text, a filter, the sort, a map&apos;s pan and zoom. Back then leaves the page instead of replaying every keystroke.</p>
          <p>Going somewhere pushes one: a tab, a page of results, an opened item. Back returns to it.</p>
          <p>A value equal to its default is left out of the address, so a shared link carries only what differs. Text in a link that does not read shows the default and is left alone.</p>
        </div>
      </Section>
      <Section title="Your router" ruled>
        <div className="max-w-3xl space-y-3 text-small leading-relaxed">
          <p>The hooks read and write the address through the KitProvider <code>router</code>. The default is the History API; with a router, pass an adapter so its navigation and the hooks agree. The kit imports neither router.</p>
          {/* Router names are proper nouns, not title-case labels. */}
          {/* eslint-disable strata/sentence-case */}
          <CodeBlock label="React Router" title="React Router" code={REACT_ROUTER} />
          <CodeBlock label="Next.js" title="Next.js App Router" code={NEXT} />
          {/* eslint-enable strata/sentence-case */}
        </div>
      </Section>
      <Section title="Preferences on your server" ruled>
        <div className="max-w-3xl space-y-3 text-small leading-relaxed">
          <p>usePersistedState goes through the KitProvider <code>storage</code>. The default is this browser&apos;s storage, falling back to memory when it is blocked. To follow a person across devices, pass an adapter over your preferences.</p>
          <CodeBlock label="Server preferences" title="Server preferences" code={SERVER_PREFS} />
        </div>
      </Section>
    </div>
  );
}
