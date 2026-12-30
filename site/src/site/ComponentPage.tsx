import { Callout, HeadingLevel, LinkButton, PageHeading, Section } from '@iluisa/strata/kit';
import type { ComponentEntry } from '../registry/types';
import { entryFor } from '../registry';
import { configFor } from '../configs';
import { examplesFor, type Example } from './examples';
import { CodeBlock } from './CodeBlock';
import { Configurator } from './Configurator';
import { API, PropsTable } from './PropsTable';
import { hrefOf } from './router';
import { FOLDED_ROWS, afterCode, beforeCode } from '../pages/folded';
import { Markdown, inline } from './Markdown';
import { STAGE, stayOnStage, useQuietLoading, useStageScroll } from './stage';
import { IsolatedFrame } from './IsolatedFrame';

/** A component page: name and sentence, examples with code, usage. */
export function ComponentPage({ entry }: { entry: ComponentEntry }) {
  const examples = examplesFor(entry.slug);
  const config = configFor(entry.slug);
  return (
    <article className="space-y-section" data-component-page={entry.slug}>
      <PageHeading
        title={entry.name}
        description={entry.summary}
        explain="inline"
        action={entry.deprecated ? undefined : (
          <LinkButton href={`llms/components/${entry.slug}.md`} target="_blank" rel="noopener" variant="secondary" data-agent-card>Agent card</LinkButton>
        )}
      />
      {entry.deprecated && <FoldedNotice entry={entry} />}

      {config && !entry.deprecated && (
        <div data-try-it>
          <Section id="try-it" title="Try it" ruled>
            <Configurator key={entry.slug} config={config} />
          </Section>
        </div>
      )}

      <Section id="examples" title="Examples" ruled>
        <div className="space-y-section">
          {examples.map((ex) => <ExampleBlock key={ex.path} example={ex} />)}
        </div>
      </Section>

      <Section id="usage" title="Usage" ruled>
        <Usage entry={entry} />
      </Section>
    </article>
  );
}

/** The same code chip the note's Markdown draws, so one sentence has one kind of code (N9). */
const CHIP = 'rounded-sm bg-sunken px-0.5 font-mono text-xs text-ink';

/**
 * A folded component's page leads with its replacement: the exact call, a
 * link to that page, what changes, and the move as code.
 */
function FoldedNotice({ entry }: { entry: ComponentEntry }) {
  const row = FOLDED_ROWS.find((r) => r.name === entry.name);
  const to = row?.to ?? entry.deprecated!.to;
  const target = entryFor(to);
  return (
    <div className="space-y-block" data-deprecated-notice>
      <Callout tone="warning" title="Folded in 0.2.0">
        Use <code className={CHIP}>{row?.use ?? entry.deprecated!.use}</code>
        {target && <> (<a className="text-accent" href={hrefOf({ kind: 'component', slug: to })}>{target.name}</a>)</>}.
        {' '}<code className={CHIP}>{entry.name}</code> still works and is marked <code className={CHIP}>@deprecated</code>.
        {row?.note && <Markdown className="mt-1" text={row.note.charAt(0).toUpperCase() + row.note.slice(1)} />}
      </Callout>
      {row && (
        <div className="space-y-3" data-folded-move>
          <div>
            <p className="mb-1 text-small font-medium text-ink">Before</p>
            <CodeBlock code={beforeCode(row)} label={`${row.name} before`} />
          </div>
          <div>
            <p className="mb-1 text-small font-medium text-ink">After</p>
            <CodeBlock code={afterCode(row)} label={`${row.name} after`} />
          </div>
        </div>
      )}
    </div>
  );
}

function ExampleBlock({ example }: { example: Example }) {
  const { Component } = example;
  const stage = useStageScroll(`${example.title} preview`);
  useQuietLoading(stage);
  return (
    <div data-example={example.path}>
      <Section title={example.title} weight="group">
        <div ref={stage} className={STAGE} data-preview onClickCapture={stayOnStage} onAuxClickCapture={stayOnStage}>
          {/* The example's headings sit under its h3 title: a page heading at h3, a section at h4. */}
          {example.isolated
            ? <IsolatedFrame title={`${example.title} (example)`}><HeadingLevel value={3}><Component /></HeadingLevel></IsolatedFrame>
            : <HeadingLevel value={3}><Component /></HeadingLevel>}
        </div>
        <div className="mt-2">
          <CodeBlock code={example.source} label={`${example.title} code`} />
        </div>
      </Section>
    </div>
  );
}

function Usage({ entry }: { entry: ComponentEntry }) {
  const { when, whenNot, useInsteadOf } = entry.usage;
  return (
    <div className="space-y-section">
      <div className="grid gap-8 sm:grid-cols-2">
        <Section title="When to use" weight="group">
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
            {when.map((w) => <li key={w}>{inline(w)}</li>)}
          </ul>
        </Section>
        <Section title="When not to" weight="group">
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
            {whenNot.map((w) => (
              <li key={w.text}>
                {inline(w.text)}
                {w.to && entryFor(w.to) && (
                  <> Use <a className="text-accent" href={hrefOf({ kind: 'component', slug: w.to })}>{entryFor(w.to)!.name}</a>.</>
                )}
              </li>
            ))}
          </ul>
        </Section>
      </div>
      {useInsteadOf.length > 0 && (
        <div data-use-instead-of>
          <Section title="Replaces" weight="group">
            <ul className="space-y-1 text-sm">
              {useInsteadOf.map((f) => (
                <li key={f.name}>{/\s/.test(f.name) ? <span className="text-ink">{inline(f.name)}</span> : <code className="font-mono text-xs text-ink">{f.name}</code>} <span className="text-ink-muted">— {inline(f.note)}</span></li>
              ))}
            </ul>
          </Section>
        </div>
      )}
      {/* A page whose tables include a function's options or return value is an API, not only props. */}
      <Section title={entry.props.some((n) => API[n]?.kind) ? 'API' : 'Props'} weight="group">
        <div className="space-y-block">
          {entry.props.map((name) => (
            entry.props.length > 1
              ? <Section key={name} title={<code className="font-mono">{name}</code>} weight="legend"><PropsTable name={name} /></Section>
              : <PropsTable key={name} name={name} />
          ))}
          {entry.note && <p className="text-small text-ink-muted">{typeof entry.note === 'string' ? inline(entry.note) : entry.note}</p>}
        </div>
      </Section>
    </div>
  );
}
