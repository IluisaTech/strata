import { useEffect, useMemo } from 'react';
import { LinkButton, PageHeading, Section } from '@iluisa/strata/kit';
import taste from '@iluisa/strata/TASTE.md?raw';
import changelog from '@iluisa/strata/CHANGELOG.md?raw';
import { Blocks, DocSections, parseDoc, ruleIndex } from '../site/MarkdownDoc';
import { inline } from '../site/Markdown';

/** Changesets writes "### Minor Changes"; the site shows its headings in sentence case (T-07). */
export function sentenceCaseChangeHeadings(md: string): string {
  return md.replace(/^### (Major|Minor|Patch) Changes$/gm, (_, kind: string) => `### ${kind} changes`);
}

/** The two package files a person reads as pages: the taste rules and the changelog. */
export const DOCS = {
  taste: { file: 'TASTE.md', title: 'Taste rules', description: 'The numbered rules (T-xx) the kit and its lint rails apply.', source: taste },
  changelog: { file: 'CHANGELOG.md', title: 'Changelog', description: 'What changed in each version of @iluisa/strata.', source: sentenceCaseChangeHeadings(changelog) },
} as const;
export type DocId = keyof typeof DOCS;

/** A package markdown file rendered in the site frame, with a link to the raw file. `anchor` scrolls to one section (`T-07`). */
export function DocPage({ doc, anchor }: { doc: DocId; anchor?: string }) {
  const d = DOCS[doc];
  const parsed = useMemo(() => parseDoc(d.source), [d.source]);
  useEffect(() => {
    if (!anchor) return;
    const el = document.getElementById(anchor);
    // jsdom has no layout; a browser scrolls the page's column to the section.
    el?.scrollIntoView?.({ block: 'start' });
  }, [anchor]);
  return (
    <article className="space-y-section" data-doc-page={doc} data-doc-prose>
      <PageHeading
        title={d.title}
        description={d.description}
        action={<LinkButton href={d.file} target="_blank" rel="noopener" variant="secondary">Open {d.file}</LinkButton>}
      />
      {parsed.intro.length > 0 && <Blocks blocks={parsed.intro} />}
      {doc === 'taste' && <RuleContents rules={ruleIndex(parsed)} current={anchor} />}
      <DocSections sections={parsed.sections} anchor={anchor} />
    </article>
  );
}

/** The rules in id order, as a contents list: the file groups them by topic, so T-07 comes after T-32. */
function RuleContents({ rules, current }: { rules: { id: string; title: string }[]; current?: string }) {
  return (
    <nav aria-label="Rules by id" data-rule-contents>
      <Section title="All rules" weight="group" count={rules.length}>
        <ol className="columns-3 gap-6 text-sm">
          {rules.map((r) => (
            <li key={r.id} className="break-inside-avoid py-0.5">
              <a
                href={`#/taste/${r.id}`}
                aria-current={r.id === current ? 'location' : undefined}
                className={`hover:underline ${r.id === current ? 'font-medium text-ink' : 'text-link'}`}
              >
                <span className="font-mono text-xs tabular-nums">{r.id}</span> {inline(r.title)}
              </a>
            </li>
          ))}
        </ol>
      </Section>
    </nav>
  );
}
