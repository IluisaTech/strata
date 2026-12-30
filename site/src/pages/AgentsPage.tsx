import { PageHeading, Section } from '@iluisa/strata/kit';
import { CodeBlock } from '../site/CodeBlock';
import { ruleLinks } from '../site/Markdown';
import { A11Y_HOSTS, A11Y_HOSTS_TEST, A11Y_TEST_INSTALL, LINT_CONFIG, LINT_INSTALL, MERGE_CONFIG, MERGE_INTRO, PRODUCT_WORDS_LINT, STARTER_PROMPT, TYPE_CHECK } from './snippets';

const LINK = 'text-accent';

/** Plain text with `code` spans, as the shared llms wording writes it. */
function withCode(text: string) {
  return text.split('`').map((part, i) => (i % 2 ? <code key={i} className="whitespace-nowrap font-mono text-xs">{part}</code> : part));
}

/** A short page for a coding agent (and the person setting one up): what to read, in what order, and how the rules are checked. */
export function AgentsPage() {
  return (
    <article className="space-y-section" data-agents-page data-doc-prose>
      <PageHeading title="For coding agents" description="Strata ships its docs as plain text, so an agent can build UI in this design language from the package alone." explain="inline" />
      <Section title="Setup" weight="group">
        <p className="text-sm text-ink">
          The kit needs the Tailwind preset, its CSS and a provider before anything renders styled: <a className={LINK} href="#/get-started">Get started</a> has the steps, and llms.txt opens with them.
        </p>
      </Section>
      <Section title="Read these, in order" weight="group">
        <ol className="list-decimal space-y-2 pl-5 text-sm text-ink">
          <li><a className={LINK} href="llms.txt" target="_blank" rel="noopener">llms.txt</a>: how to pick a component, the core set with a card per component, and the folded names.</li>
          <li><a className={LINK} href="TASTE.md" target="_blank" rel="noopener">TASTE.md</a>: the numbered rules (T-xx), also <a className={LINK} href="#/taste">readable on the site</a>. When two rules disagree, the later, narrower one wins inside its scope.</li>
          <li>The card of every component you use: <code className="font-mono text-xs">llms/components/&lt;slug&gt;.md</code>, linked from llms.txt and from each component page (for example <a className={LINK} href="llms/components/data-table.md" target="_blank" rel="noopener">the DataTable card</a>). Each card has the props, the rules that name it and an example the site runs.</li>
          <li><a className={LINK} href="llms-full.txt" target="_blank" rel="noopener">llms-full.txt</a>: all of the above in one file, for a context window that takes it.</li>
        </ol>
        <p className="mt-2 text-small text-ink-muted">
          The same files ship inside the package, beside its <code className="font-mono text-xs">package.json</code>, with two that point an agent at them: <a className={LINK} href="AGENTS.md" target="_blank" rel="noopener">AGENTS.md</a> and the skill <a className={LINK} href="skills/strata-ui/SKILL.md" target="_blank" rel="noopener">skills/strata-ui/SKILL.md</a>. Both are generated with llms.txt from the same text as <a className={LINK} href="#/get-started">Get started</a>, so their setup, page patterns and lint config match the site.
        </p>
      </Section>
      <Section title="Check the work" weight="group">
        <p className="mb-2 text-sm text-ink">The rails turn the rules into lint messages: errors, and warnings for the few that read a shape rather than a fact (such as one primary per view). <code className="font-mono text-xs">{"tasteConfig({ level: 'strict' })"}</code> makes every one an error. Every message names its rule and the right pattern.</p>
        <p className="mb-2 text-sm text-ink" data-merge-intro>
          {withCode(MERGE_INTRO)} <a className={LINK} href="#/get-started">Get started</a> step 7 shows the Vite template's file whole.
        </p>
        <CodeBlock label="eslint.config.js" title="eslint.config.js: an existing file" code={MERGE_CONFIG} />
        <p className="mb-2 mt-3 text-sm text-ink">Only if the project has no <code className="font-mono text-xs">eslint.config.js</code>, install ESLint and write this file:</p>
        <div className="space-y-3">
          <CodeBlock label="Terminal" title="Terminal" code={LINT_INSTALL} />
          <CodeBlock label="eslint.config.js" title="eslint.config.js: a project with none" code={LINT_CONFIG} />
        </div>
        <div className="mt-3" data-codename-option>
          <p className="mb-2 text-sm text-ink">
            Three rules know nothing until you tell them about your product: {ruleLinks('T-08')} (no codenames in labels) and {ruleLinks('T-09')} (words your product never uses) check nothing without your lists, and your product names keep their capitals under sentence case ({ruleLinks('T-07')}) once listed. <a className={LINK} href="#/get-started/product-words">Your product&apos;s words</a> has the setup: one <code className="font-mono text-xs">product-names.json</code> of product names, read by the runtime and the lint alike, and your codenames and words in the <code className="font-mono text-xs">tasteConfig()</code> entry:
          </p>
          <CodeBlock label="eslint.config.js" title="eslint.config.js: the tasteConfig() entry" code={PRODUCT_WORDS_LINT} />
        </div>
        <p className="mt-3 text-sm text-ink" data-type-check>{withCode(TYPE_CHECK)}</p>
        <div className="mt-3" data-test-hosts>
          <p className="mb-2 break-words text-sm text-ink">{withCode(A11Y_HOSTS)}</p>
          <div className="space-y-3">
            <CodeBlock label="Terminal" title="Terminal: the test dependencies" code={A11Y_TEST_INSTALL} />
            <CodeBlock label="App.test.tsx" title="App.test.tsx: the Get started screen opens its confirm" code={A11Y_HOSTS_TEST} />
          </div>
        </div>
      </Section>
      <Section title="A starter prompt" weight="group">
        <p className="mb-2 text-sm text-ink">Paste it into the agent with your task in place of the last line.</p>
        <CodeBlock label="Prompt" code={STARTER_PROMPT} />
      </Section>
      <Section title="Common mistakes" weight="group">
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
          <li>Hand-rolled markup a kit component covers: a raw <code className="font-mono text-xs">&lt;button&gt;</code>, <code className="font-mono text-xs">&lt;table&gt;</code> or bordered box ({ruleLinks('T-14, T-15')}).</li>
          <li>A folded name such as <code className="font-mono text-xs">Panel</code> or <code className="font-mono text-xs">Modal</code> ({ruleLinks('T-16')}). The <a className={LINK} href="#/folded">folded names</a> table maps each to its replacement.</li>
          <li>A loading ternary instead of the component's own <code className="font-mono text-xs">state</code> ({ruleLinks('T-17')}).</li>
        </ul>
      </Section>
    </article>
  );
}
