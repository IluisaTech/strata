import { Search } from 'lucide-react';
import { Button, List, PageHeading, Section, type ListItem } from '@iluisa/strata/kit';
import { ENTRIES } from '../registry';
import { FOUNDATIONS } from '../foundations/Foundations';
import { hrefOf, suggest } from '../site/router';
import { FOLDED_ROWS } from './folded';

interface Target { name: string; href: string; kind: string }

const TARGETS: Target[] = [
  ...ENTRIES.filter((e) => !e.deprecated).map((e) => ({ name: e.name, href: hrefOf({ kind: 'component', slug: e.slug }), kind: e.category })),
  ...FOUNDATIONS.map((f) => ({ name: f.title, href: hrefOf({ kind: 'foundation', page: f.page }), kind: 'Foundations' })),
  ...FOLDED_ROWS.map((r) => ({ name: r.name, href: hrefOf({ kind: 'folded', name: r.name }), kind: `Folded into ${r.use.match(/^[A-Z][A-Za-z]+/)?.[0] ?? r.use}` })),
];

/** Where to go from an address with no near match: the pages most people come for. */
const START: ListItem[] = [
  { id: 'overview', title: 'Overview', meta: 'Every component at a glance', href: '#/overview' },
  { id: 'start', title: 'Get started', meta: 'Install, the Tailwind preset, the first screen', href: hrefOf({ kind: 'start' }) },
  { id: 'colour', title: 'Colour', meta: 'The colour roles from the tokens, in both themes', href: hrefOf({ kind: 'foundation', page: 'colour' }) },
  { id: 'agents', title: 'For coding agents', meta: 'llms.txt, the rules and the lint', href: hrefOf({ kind: 'agents' }) },
  { id: 'changelog', title: 'Changelog', meta: 'What changed in each version', href: hrefOf({ kind: 'doc', doc: 'changelog' }) },
];

/** Puts the reader in the header's search field, which opens its list. */
const openSearch = () => document.querySelector<HTMLInputElement>('[data-site-search] input')?.focus();

/** An address the site has no page for: what was asked, the closest pages (or the usual places to start), and the search. */
export function NotFound({ path }: { path: string }) {
  const close = suggest(path.split('/').pop() ?? path, TARGETS);
  const items: ListItem[] = close.map((t) => ({ id: t.href, title: t.name, meta: t.kind, href: t.href }));
  return (
    <div className="space-y-section" data-not-found>
      <PageHeading
        title={`No page called “${path}”`}
        description="The address may be old or mistyped; search the docs, or try a page below."
        explain="inline"
        action={<Button variant="secondary" icon={<Search aria-hidden className="h-4 w-4" />} aria-keyshortcuts="/" onClick={openSearch} data-not-found-search>Search the docs</Button>}
      />
      <Section title={items.length > 0 ? 'Did you mean' : 'Start here'} weight="page-section">
        <div className="max-w-xl" data-suggestions={items.length > 0 || undefined} data-start-here={items.length > 0 ? undefined : true}>
          <List label={items.length > 0 ? 'Did you mean' : 'Start here'} items={items.length > 0 ? items : START} />
        </div>
      </Section>
    </div>
  );
}
