import { Fragment, useEffect } from 'react';
import { PageHeading, Section } from '@iluisa/strata/kit';
import { CodeBlock } from '../site/CodeBlock';
import { inline } from '../site/Markdown';
import {
  APP_CSS, APP_TSX, CREATE, CREATE_WHY, CSS_REPLACE, DARK_MODE, GS_ESLINT_CONFIG, GS_LINT, INSTALL, MAIN_TSX, PAGE_PATTERN_CODE, PAGE_PATTERN_ITEMS, POSTCSS_CONFIG,
  PRODUCT_NAMES_JSON, PRODUCT_WORDS_INTRO, PRODUCT_WORDS_ITEMS, PRODUCT_WORDS_LINT, PRODUCT_WORDS_MAIN, STRATA_SOURCE_NOTE, TAILWIND_CONFIG, kitProvider,
} from './snippets';

const LINK = 'text-accent';

/** The page-pattern bullets in runs, each run ending at a bullet that has code after it. */
function patternRuns(): { items: string[]; code?: [string, string] }[] {
  const runs: { items: string[]; code?: [string, string] }[] = [{ items: [] }];
  PAGE_PATTERN_ITEMS.forEach((t, i) => {
    const run = runs[runs.length - 1];
    run.items.push(t);
    if (PAGE_PATTERN_CODE[i]) { run.code = PAGE_PATTERN_CODE[i]; runs.push({ items: [] }); }
  });
  return runs.filter((r) => r.items.length > 0);
}
const CODE = 'font-mono text-xs';

/**
 * Install and set up: the steps a fresh Vite app follows to render a styled
 * kit component and open a dialog. The snippets come from `snippets.ts`, the
 * text `get-started.test.ts` builds and runs.
 */
export function GetStartedPage({ step }: { step?: string } = {}) {
  useEffect(() => {
    if (!step) return;
    // jsdom has no layout; a browser scrolls the page's column to the step.
    document.getElementById(step)?.scrollIntoView?.({ block: 'start' });
  }, [step]);
  return (
    <article className="space-y-section" data-get-started data-doc-prose>
      <PageHeading title="Get started" description="Eight steps from an empty folder to a styled kit component." explain="inline" />
      <Section id="create-an-app" title="1. Create an app" weight="group">
        <p className="mb-2 text-sm text-ink">
          Strata needs React 18 and Tailwind 3. {inline(CREATE_WHY)}
        </p>
        <CodeBlock label="Terminal" title="Terminal" code={CREATE} maxHeight={false} />
      </Section>
      <Section id="install" title="2. Install" weight="group">
        {STRATA_SOURCE_NOTE && <p className="mb-2 text-sm text-ink" data-install-source>{inline(STRATA_SOURCE_NOTE)}</p>}
        <p className="mb-2 text-sm text-ink">The kit draws its icons with <code className={CODE}>lucide-react</code>, a peer dependency.</p>
        <CodeBlock label="Terminal" title="Terminal" code={INSTALL} maxHeight={false} />
      </Section>
      <Section id="tailwind" title="3. Tailwind" weight="group">
        <p className="mb-2 text-sm text-ink">The preset carries the tokens. Spread its <code className={CODE}>content</code> into yours, or the kit renders unstyled.</p>
        <div className="space-y-3">
          <CodeBlock label="tailwind.config.cjs" title="tailwind.config.cjs" code={TAILWIND_CONFIG} maxHeight={false} />
          <CodeBlock label="postcss.config.cjs" title="postcss.config.cjs" code={POSTCSS_CONFIG} maxHeight={false} />
        </div>
      </Section>
      <Section id="css" title="4. CSS" weight="group">
        <p className="mb-2 text-sm text-ink">The token variables and the kit styles come before the Tailwind layers. {inline(CSS_REPLACE)}</p>
        <CodeBlock label="src/index.css" title="src/index.css" code={APP_CSS} maxHeight={false} />
      </Section>
      <Section id="providers" title="5. Providers" weight="group">
        <p className="mb-2 text-sm text-ink">
          Mount each once, at the root. Without <code className={CODE}>DialogHost</code>, <a className={LINK} href="#/dialog">confirmDialog</a> opens nothing; without <code className={CODE}>ToastRegion</code>, toasts never show.
        </p>
        <CodeBlock label="src/main.tsx" title="src/main.tsx" code={MAIN_TSX} maxHeight={false} />
        <p className="mt-3 text-sm text-ink" data-kit-provider>{inline(kitProvider())}</p>
      </Section>
      <Section id="a-component" title="6. A component" weight="group">
        <p className="mb-2 text-sm text-ink">
          Your app renders the one <code className={CODE}>&lt;main&gt;</code>, with the page gutter; every routed screen is a <a className={LINK} href="#/page-shell">PageShell</a> inside it. The kit ships no app frame of its own. Run <code className={CODE}>npm run dev</code>: a page with its one primary action, and a delete that asks for the name first. Every component page has examples to copy; <a className={LINK} href="#/overview">Overview</a> lists them all.
        </p>
        <CodeBlock label="src/App.tsx" title="src/App.tsx" code={APP_TSX} maxHeight={false} />
      </Section>
      <Section id="lint" title="7. Lint" weight="group">
        <p className="mb-2 text-sm text-ink">
          The rails turn the <a className={LINK} href="#/taste">taste rules</a> into lint messages that name the rule and the right pattern. The template already installs ESLint 9 and typescript-eslint: add the rails to its <code className={CODE}>eslint.config.js</code> as one more block.
        </p>
        <div className="space-y-3">
          <CodeBlock label="eslint.config.js" title="eslint.config.js" code={GS_ESLINT_CONFIG} maxHeight={false} />
          <CodeBlock label="Terminal" title="Terminal" code={GS_LINT} maxHeight={false} />
        </div>
      </Section>
      <Section id="dark-mode" title="8. Dark mode" weight="group">
        <p className="mb-2 text-sm text-ink">
          The kit&apos;s dark theme follows a <code className={CODE}>dark</code> class on <code className={CODE}>&lt;html&gt;</code> (the preset sets <code className={CODE}>darkMode: &apos;class&apos;</code>). For dark always, write <code className={CODE}>&lt;html class=&quot;dark&quot;&gt;</code> in <code className={CODE}>index.html</code>; to follow the system setting, add this to <code className={CODE}>src/main.tsx</code>.
        </p>
        <CodeBlock label="src/main.tsx" title="src/main.tsx" code={DARK_MODE} maxHeight={false} />
      </Section>
      <Section id="page-patterns" title="Page patterns" weight="group">
        {/* The bullets, each page's code after the bullet that describes it (llms.txt prints the same order). */}
        {patternRuns().map(({ items, code }) => (
          <Fragment key={items[0]}>
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink" data-page-patterns>
              {items.map((t) => <li key={t}>{inline(t)}</li>)}
            </ul>
            {code && (
              <div className="my-3">
                <CodeBlock label={code[0]} title={code[0]} code={code[1]} maxHeight={false} />
              </div>
            )}
          </Fragment>
        ))}
      </Section>
      <Section id="product-words" title="Your product's words" weight="group">
        <p className="mb-2 text-sm text-ink" data-product-words>{inline(PRODUCT_WORDS_INTRO)}</p>
        <ul className="mb-3 list-disc space-y-1 pl-5 text-sm text-ink" data-product-words>
          {PRODUCT_WORDS_ITEMS.map((t) => <li key={t}>{inline(t)}</li>)}
        </ul>
        <div className="space-y-3">
          <CodeBlock label="product-names.json" title="product-names.json" code={PRODUCT_NAMES_JSON} maxHeight={false} />
          <CodeBlock label="src/main.tsx" title="src/main.tsx: the KitProvider line" code={PRODUCT_WORDS_MAIN} maxHeight={false} />
          <CodeBlock label="eslint.config.js" title="eslint.config.js: the tasteConfig() entry" code={PRODUCT_WORDS_LINT} maxHeight={false} />
        </div>
      </Section>
      <p className="text-small text-ink-muted">
        Setting up a coding agent? See <a className={LINK} href="#/agents">For coding agents</a>: the same steps are at the top of <a className={LINK} href="llms.txt" target="_blank" rel="noopener">llms.txt</a>.
      </p>
    </article>
  );
}
