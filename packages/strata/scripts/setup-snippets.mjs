/**
 * The setup text both the package's agent docs (`build-llms.mjs`: llms.txt,
 * AGENTS.md, the skill) and the site's Get started print. One source, so the two
 * cannot drift. No imports: the site bundles it.
 */

/**
 * The create-vite release step 1 pins: the last whose react-ts template
 * scaffolds React 18 (6.2.0 moved to React 19, which the kit does not support
 * yet). Its template also brings ESLint 9, typescript-eslint 8 and TypeScript
 * 5.6, which the lint step uses as they are.
 */
export const CREATE_VITE = '6.1.1';

/** Step 1, the command. */
export const CREATE = `npm create vite@${CREATE_VITE} my-app -- --template react-ts\ncd my-app`;

/** Step 1, why the pin: the agent docs print it; the site says the same in its own markup. */
export const CREATE_WHY = `create-vite ${CREATE_VITE} is the last release that scaffolds React 18; later ones scaffold React 19 and TypeScript 6.1 or later, which the kit and its lint parser do not support yet, so \`npm install\` stops with ERESOLVE. Skip this step in an existing React 18 app.`;

/** Step 4, what to do with the template's own stylesheet: its body styles centre the page, so the kit's replaces it. */
export const CSS_REPLACE = "Replace the template's `src/index.css` with this file (its body styles centre the page), and delete `src/App.css`.";

/** The app's one `<main>`, with the page gutter: the target of a skip link, and the frame every `PageShell` sits in. */
export const APP_MAIN = '<main id="main-content" className="p-8">';

/** The providers, mounted once at the root (`src/main.tsx`). */
export const MAIN_TSX = [
  "import { StrictMode } from 'react';",
  "import { createRoot } from 'react-dom/client';",
  "import { DialogHost, KIT_DEFAULTS, KitProvider, ToastRegion } from '@iluisa/strata/kit';",
  "import './index.css';",
  "import App from './App';",
  '',
  "createRoot(document.getElementById('root')!).render(",
  '  <StrictMode>',
  '    {/* The one seam to your product: links, error facts, strings. Start from the defaults. */}',
  '    <KitProvider value={KIT_DEFAULTS}>',
  '      <App />',
  '      {/* Where confirmDialog(…) opens. Mount it once. */}',
  '      <DialogHost />',
  '      {/* The toast stack, for pushToast(…) and useNotice(). Mount it once. */}',
  '      <ToastRegion />',
  '    </KitProvider>',
  '  </StrictMode>,',
  ');',
].join('\n');

/** The app frame (`src/App.tsx`): one `<main>` with the gutter, each screen a `PageShell` inside it; its page has one primary and a delete that asks for the name (`DialogHost`, step 5). */
export const APP_FRAME = [
  "import { Button, PageHeading, PageShell, confirmDialog } from '@iluisa/strata/kit';",
  '',
  'export default function App() {',
  '  const remove = async () => {',
  '    const ok = await confirmDialog({',
  "      title: 'Delete media-prod?',",
  "      body: 'The bucket and its 1,204 objects are removed. This cannot be undone.',",
  "      confirmLabel: 'Delete bucket',",
  "      tone: 'danger',",
  "      requireText: 'media-prod',",
  '    });',
  '    if (ok) {',
  '      // delete it',
  '    }',
  '  };',
  '  return (',
  `    ${APP_MAIN}`,
  '      <PageShell label="Buckets">',
  '        <PageHeading title="Buckets" action={<Button variant="primary">Create a bucket</Button>} />',
  '        <Button variant="danger" onClick={remove}>Delete media-prod…</Button>',
  '      </PageShell>',
  '    </main>',
  '  );',
  '}',
].join('\n');

/** A settings page as the rules want it: read width, sections a gap apart, field groups as `FormSection`s. */
export const SETTINGS_PAGE = [
  "import { useState } from 'react';",
  "import { Button, Checkbox, FormActions, FormSection, PageHeading, PageShell, TextField } from '@iluisa/strata/kit';",
  '',
  'export function SettingsPage() {',
  "  const [name, setName] = useState('Payments');",
  '  const [sleep, setSleep] = useState(true);',
  '  return (',
  '    <PageShell className="page-content-read space-y-section">',
  '      <PageHeading title="Settings" />',
  '      <form className="space-y-section" onSubmit={(e) => e.preventDefault()}>',
  '        <FormSection title="General">',
  '          <TextField label="Name" value={name} onChange={setName} />',
  '        </FormSection>',
  '        <FormSection title="Idle">',
  '          <Checkbox checked={sleep} onChange={setSleep} label="Sleep after 30 minutes idle" />',
  '        </FormSection>',
  '        <FormActions cancel={<Button>Cancel</Button>} primary={<Button variant="primary" type="submit">Save</Button>} />',
  '      </form>',
  '    </PageShell>',
  '  );',
  '}',
].join('\n');

/** A list page: the heading with its one primary action, the page's one table filling the width, a row that opens its object, a row-actions menu. */
export const LIST_PAGE = [
  "import { MoreHorizontal } from 'lucide-react';",
  "import { Button, DataTable, Menu, NameCell, PageHeading, PageShell, StateMessage, StatusTag, type Column } from '@iluisa/strata/kit';",
  '',
  "type Service = { id: string; name: string; env: string; state: 'ready' | 'pending' | 'failed' };",
  '',
  'const SERVICES: Service[] = [',
  "  { id: 'svc-1', name: 'payments', env: 'prod', state: 'ready' },",
  "  { id: 'svc-2', name: 'notifier', env: 'staging', state: 'pending' },",
  '];',
  '',
  'export function ServicesPage({ onOpen }: { onOpen: (id: string) => void }) {',
  '  const columns: Column<Service>[] = [',
  "    { key: 'name', header: 'Name', flex: true, render: (s) => <NameCell name={s.name} sub={s.env} /> },",
  "    { key: 'state', header: 'State', width: '9rem', render: (s) => <StatusTag state={s.state} /> },",
  '    {',
  "      key: 'actions',",
  '      header: <span className="sr-only">Actions</span>,',
  "      width: '3rem',",
  "      align: 'right',",
  '      render: (s) => (',
  '        <Menu',
  '          variant="ghost"',
  '          size="icon-sm"',
  '          align="end"',
  '          aria-label={`Actions for ${s.name}`}',
  '          icon={<MoreHorizontal aria-hidden className="h-4 w-4" />}',
  "          items={[{ label: 'Restart', onSelect: () => {} }]}",
  '        />',
  '      ),',
  '    },',
  '  ];',
  '  return (',
  '    <PageShell className="space-y-section">',
  '      <PageHeading title="Services" action={<Button variant="primary">Create a service</Button>} />',
  '      <DataTable',
  '        caption="Services"',
  '        columns={columns}',
  '        rows={SERVICES}',
  '        rowKey={(s) => s.id}',
  '        rowHref={(s) => `/services/${s.id}`}',
  '        onRowClick={(s) => onOpen(s.id)}',
  '        empty={<StateMessage kind="empty" compact what="No services yet." />}',
  '        height="fill"',
  '      />',
  '    </PageShell>',
  '  );',
  '}',
].join('\n');

/** A detail page: the object named at title size, then its sections a gap apart, the first one 2rem under the heading. */
export const DETAIL_PAGE = [
  "import { Button, DataTable, KeyValue, KeyValues, PageHeading, PageShell, Section, StatusTag } from '@iluisa/strata/kit';",
  '',
  "const DEPLOYS = [{ id: 'd-2', commit: 'a41c9e0', when: '2 hours ago' }, { id: 'd-1', commit: '7be03d2', when: 'Yesterday' }];",
  '',
  'export function ServicePage() {',
  '  return (',
  '    <PageShell className="space-y-section">',
  '      <PageHeading title="payments" description="Takes card payments for checkout." explain="inline" action={<Button>Restart</Button>} />',
  '      <Section title="Overview">',
  '        <KeyValues>',
  '          <KeyValue label="State"><StatusTag state="ready" /></KeyValue>',
  '          <KeyValue label="Environment">prod</KeyValue>',
  '          <KeyValue label="Replicas">3</KeyValue>',
  '        </KeyValues>',
  '      </Section>',
  '      <Section title="Recent deploys">',
  '        <DataTable',
  '          caption="Recent deploys"',
  '          rows={DEPLOYS}',
  '          rowKey={(d) => d.id}',
  '          columns={[',
  "            { key: 'commit', header: 'Commit', flex: true, mono: true, render: (d) => d.commit },",
  "            { key: 'when', header: 'Deployed', width: '10rem', render: (d) => d.when },",
  '          ]}',
  '        />',
  '      </Section>',
  '    </PageShell>',
  '  );',
  '}',
].join('\n');

/** The one seam to the product, printed after the step 5 code. Its two props are named here, so it points at no component card. */
export const kitProvider = () => `\`KitProvider\` is the one seam to your product. Its \`value\` is a \`KitConfig\`: start from \`KIT_DEFAULTS\` and override what differs: \`Link\` (your router's link), \`errorFacts\` and \`errors\` (how a failure is described), \`openTrace\`, \`strings\` (the kit's own words), \`timing\` (the loading clock) and \`properNouns\` (see "Your product's words"). It takes that \`value\` and \`children\`; a component reads the value back with \`useKit()\`.`;

/** Page patterns, one Markdown bullet each (without the dash); `PAGE_PATTERN_CODE` names the code that follows a bullet. */
export const PAGE_PATTERN_ITEMS = [
  '**Sections stack with a gap.** A page is a stack of `Section`s inside `<div className="space-y-section">` (2rem apart). A `Section` adds no outer margin of its own, so siblings without that wrapper touch.',
  '**A settings page** (T-27, T-29): `<PageShell className="page-content-read space-y-section">` (48rem, left-aligned, 2rem under the heading), a `PageHeading`, then a form whose groups stack in `space-y-section` too. A group of fields saved together is a `FormSection` (a `fieldset` whose legend names the group); `Section weight="legend"` is only a quiet label over a few facts. Every control in the form waits for Save, so a yes/no is a `Checkbox`; a `Switch` takes effect the moment it flips and belongs outside a form with Save. A list of records (sessions, tokens) is a boxed `List`. The form ends with `FormActions`.',
  '**A list page** (T-29) fills the width: no `page-content-read`, no `max-w-*`. `<PageShell className="space-y-section">`, a `PageHeading` with the one primary action, then the page\'s one `DataTable` with `height="fill"` and its `empty` message (no second primary: the heading has it). A row opens its object: `rowHref` makes the name a real link (new tab, copy link) and `onRowClick` is your router\'s navigate; the last column is a row-actions `Menu` named "Actions for" and the row\'s name, whose clicks and keys stay its own.',
  '**A detail page** fills the width too: `<PageShell className="space-y-section">`, so the first `Section` sits 2rem under the `PageHeading` that names the object, and each section after it 2rem further. Facts are `KeyValues`; a list of records is a `DataTable` inside its `Section`.',
  '**A disabled control says why.** `Button` and a `Toolbar` action take `disabledReason`; a `Menu` item takes `reason` (a muted line under its label). On a `Button`, `reasonShown` (you draw the reason elsewhere; it stays in a tooltip), `reasonOnScreen` (you draw it right by the button; no tooltip) and `reasonDescribed` (your own `aria-describedby` already carries it) only say where the words already are. A page\'s main action off for a reason the reader must know first is `PageHeading reason`.',
];

/** The code after a page-pattern bullet, by the bullet's index: [file name, code]. */
export const PAGE_PATTERN_CODE = {
  1: ['SettingsPage.tsx', SETTINGS_PAGE],
  2: ['ServicesPage.tsx', LIST_PAGE],
  3: ['ServicePage.tsx', DETAIL_PAGE],
};

/** Your product's words: what the three lists are. */
export const PRODUCT_WORDS_INTRO = 'Three lists only you know. Until you give them, the rails report no codename and no banned word, and keep the capitals of the built-in vendor names only. The copy rules read JSX text, copy attributes (`label`, `title`, `placeholder` …) and `label`/`title` properties; a string in a plain constant is not checked.';
export const PRODUCT_WORDS_ITEMS = [
  '**Product names** keep their capitals mid-sentence. One list feeds both places: `KitConfig.properNouns` (the runtime: `StateMessage kind="unconfigured"` keeps "Set up Billing") and `tasteConfig({ properNouns })` (the lint: T-07 sentence case). Keep it in one file, `product-names.json` at the project root, and read it in both.',
  '**Codenames** (`strata/no-codename`, T-08): internal service names a reader does not know. Matched as whole words in any case ("Open atlas"), except a lower-case word after an article or a possessive ("Upload an atlas"), which is the common noun. The codename gets T-08; the rest of the string is still checked for T-07 ("Open Atlas Settings" gets both), whether you set the rule through `tasteConfig({ rules })` or in a `{ rules }` block of its own. Never list your product name as a codename.',
  '**Banned words** (`strata/banned-words`, T-09): words your product never uses, each with the word to use instead. `use` is printed as written after "Use ", so put the quotes in it: `{ word: \'master\', use: \'"main"\' }` ends the message with Use "main".',
];

/** Your product's words: one list of product names feeds the runtime and the lint. */
export const PRODUCT_NAMES_JSON = '["Acme", "Acme Cloud"]';
export const PRODUCT_WORDS_MAIN = [
  "import PRODUCT_NAMES from '../product-names.json';",
  '',
  '<KitProvider value={{ ...KIT_DEFAULTS, properNouns: PRODUCT_NAMES }}>',
].join('\n');
export const PRODUCT_WORDS_LINT = [
  "import { readFileSync } from 'node:fs';",
  '',
  "const PRODUCT_NAMES = JSON.parse(readFileSync(new URL('./product-names.json', import.meta.url), 'utf8'));",
  '',
  'tasteConfig({',
  "  files: ['src/**/*.{ts,tsx}'],",
  '  properNouns: PRODUCT_NAMES,',
  '  rules: {',
  "    'strata/no-codename': ['error', { names: ['Atlas', 'Nimbus'] }],",
  "    'strata/banned-words': ['error', { words: ['whitelist', { word: 'master', use: '\"main\"' }] }],",
  '  },',
  '}),',
].join('\n');

/**
 * A test of a screen that opens a confirm or raises a toast (llms.txt, AGENTS.md,
 * the skill and the site's "For coding agents" page print this text and code).
 */
export const A11Y_HOSTS = "A screen that calls `confirmDialog` (or raises a toast) needs the app root's hosts in its test too: render it inside `KitProvider` with one `DialogHost` (and a `ToastRegion` for toasts), or the dialog never opens. Between tests, `cleanup()` unmounts the screen (Vitest does not do it for you without `globals: true`), and `__resetDialogsForTests()` and `__resetToastsForTests()` from `@iluisa/strata/kit/testing` drop a confirm or toast still queued. The test runs in jsdom: its first line, `// @vitest-environment jsdom`, says so (or set `test: { environment: 'jsdom' }` in `vitest.config.ts` for every test); without it `render` fails with \"document is not defined\". Under jsdom, axe logs \"Not implemented: HTMLCanvasElement.prototype.getContext\"; that is noise, and the check still runs.";
/** The test dependencies the hosts test needs, one line. */
export const A11Y_TEST_INSTALL = 'npm install -D vitest jsdom @testing-library/react axe-core';

/** The Get started screen's test (`src/App.test.tsx`, beside `src/App.tsx`): the confirm opens and passes axe. */
export const A11Y_HOSTS_TEST = [
  '// @vitest-environment jsdom',
  '// src/App.test.tsx, beside the Get started screen in src/App.tsx',
  "import type { ReactNode } from 'react';",
  "import { afterEach, expect, it } from 'vitest';",
  "import { cleanup, fireEvent, render, screen } from '@testing-library/react';",
  "import { DialogHost, KIT_DEFAULTS, KitProvider } from '@iluisa/strata/kit';",
  "import { __resetDialogsForTests, __resetToastsForTests, axeCheck } from '@iluisa/strata/kit/testing';",
  "import App from './App';",
  '',
  'const renderApp = (ui: ReactNode) =>',
  '  render(<KitProvider value={KIT_DEFAULTS}>{ui}<DialogHost /></KitProvider>);',
  '',
  'afterEach(() => { cleanup(); __resetDialogsForTests(); __resetToastsForTests(); });',
  '',
  "it('asks before it deletes a bucket', async () => {",
  '  renderApp(<App />);',
  "  fireEvent.click(screen.getByRole('button', { name: 'Delete media-prod…' }));",
  "  const dialog = await screen.findByRole('dialog', { name: 'Delete media-prod?' });",
  '  expect(await axeCheck(dialog)).toEqual([]);',
  '});',
].join('\n');
