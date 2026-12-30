import { useEffect } from 'react';
import { DataTable, PageHeading, Section, type Column } from '@iluisa/strata/kit';
import { Markdown } from '../site/Markdown';
import { CodeBlock } from '../site/CodeBlock';
import { entryFor } from '../registry';
import { go, hrefOf } from '../site/router';
import { FOLDED_ROWS, afterCode, beforeCode, type FoldedRow } from './folded';

const columns: Column<FoldedRow>[] = [
  { key: 'name', header: 'Folded name', width: '11rem', render: (r) => <code className="font-mono text-xs text-ink">{r.name}</code> },
  {
    key: 'use',
    header: 'Use instead',
    width: '18rem',
    render: (r) => (
      <span className="flex flex-col gap-0.5">
        <code className="font-mono text-xs text-ink">{r.use}</code>
        {r.to && <a className="text-small text-accent" href={hrefOf({ kind: 'component', slug: r.to })} onClick={(e) => e.stopPropagation()}>{entryFor(r.to)?.name} page</a>}
      </span>
    ),
  },
  { key: 'note', header: 'What changes', flex: true, render: (r) => (r.note ? <Markdown className="text-small text-ink-muted" text={r.note.charAt(0).toUpperCase() + r.note.slice(1)} /> : null) },
];

/**
 * Every name 0.2.0 folds, from the package's own map (`DEPRECATIONS`), so the
 * site cannot list fewer than the kit deprecates. `#/folded/<Name>` (and
 * `#/<Name>`) selects that row and shows its move as code.
 */
export function FoldedPage({ name }: { name?: string }) {
  const row = FOLDED_ROWS.find((r) => r.name === name);
  // The move for the chosen name is what the reader came for: bring its block
  // (Before and After, above the table) to the top. The row stays marked in
  // the table below.
  useEffect(() => {
    if (!row) return;
    document.querySelector<HTMLElement>('[data-folded-selected]')?.scrollIntoView?.({ block: 'start' });
  }, [row]);
  return (
    <article className="space-y-section" data-folded-page>
      <PageHeading
        title="Folded names"
        description={`${FOLDED_ROWS.length} names fold into the core components in 0.2.0. Each still exports and renders as it did, marked @deprecated, for at least six months.`}
        explain="inline"
      />
      {row && (
        <div className="scroll-mt-16" data-folded-selected={row.name}>
          <Section title={<>Moving off <code className="font-mono">{row.name}</code></>} weight="group">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="mb-1 text-small font-medium text-ink">Before</p>
                <CodeBlock code={beforeCode(row)} label={`${row.name} before`} />
              </div>
              <div>
                <p className="mb-1 text-small font-medium text-ink">After</p>
                <CodeBlock code={afterCode(row)} label={`${row.name} after`} />
              </div>
            </div>
            <p className="mt-3 text-sm text-ink">
              Use <code className="font-mono text-xs">{row.use}</code>
              {row.to && <>, documented on the <a className="text-accent" href={hrefOf({ kind: 'component', slug: row.to })} data-folded-to>{entryFor(row.to)?.name} page</a></>}.
            </p>
            {row.note && <Markdown className="mt-1 text-small text-ink-muted" text={row.note.charAt(0).toUpperCase() + row.note.slice(1)} />}
            {row.page && (
              <p className="mt-1 text-small text-ink-muted">
                The old page stays for reference: <a className="text-accent" href={hrefOf({ kind: 'component', slug: row.page })}>{row.name}</a>.
              </p>
            )}
          </Section>
        </div>
      )}
      <DataTable
        caption="Folded names"
        columns={columns}
        rows={FOLDED_ROWS}
        rowKey={(r) => r.name}
        selectedKey={row?.name}
        onRowClick={(r) => go({ kind: 'folded', name: r.name })}
        rowHref={(r) => hrefOf({ kind: 'folded', name: r.name })}
        valign="top"
        height="auto"
      />
      <p className="text-small text-ink-muted">
        The rails rule <code className="font-mono text-xs">folded-component</code> (<code className="font-mono text-xs">@iluisa/strata/rails/drift</code>) lists every place a codebase still uses one of these names.
      </p>
    </article>
  );
}
