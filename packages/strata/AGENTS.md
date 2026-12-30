# AGENTS.md: building UI with @iluisa/strata

For a coding agent writing React UI with this package (`@iluisa/strata` 0.4.0). Generated from the package sources; do not edit.

## Read first

1. `llms.txt`: setup, how to pick a component, the core set, the specialists, the rule list and the folded names.
2. `TASTE.md`: the numbered rules (T-xx), each with wrong vs right, scope and how it is enforced. When two rules disagree, the later, narrower one wins inside its scope.
3. `llms/components/<slug>.md`: the card for each component you use, with its props and an example.

`llms-full.txt` holds all of it in one file. The same guidance as a skill is `skills/strata-ui/SKILL.md`.

## Requirements

React 18 (React 19 is not supported yet), Tailwind 3, and the setup in `llms.txt` (Get started): the Tailwind preset with its `content` spread, the kit's `src/index.css` in place of the template's (whose body styles centre the page), and `KitProvider`, `DialogHost` and `ToastRegion` mounted once at the root. Never mount `DialogHost` or `ToastRegion` in a component.

New app: `npm create vite@6.1.1 my-app -- --template react-ts`. create-vite 6.1.1 is the last release that scaffolds React 18; later ones scaffold React 19 and TypeScript 6.1 or later, which the kit and its lint parser do not support yet, so `npm install` stops with ERESOLVE. Skip this step in an existing React 18 app.

Install: `npm install @iluisa/strata lucide-react`.

Your app renders the one `<main id="main-content">` with the page gutter; every routed screen is a `PageShell` inside it (llms.txt Get started step 6).

An app whose own sidebar should draw a `SectionBand`'s sections provides `SectionBandHost` (a context whose value is `{ adopt(band) => cleanup }`) around the app and passes `adoptable` on the band.

## The rules that most often go wrong

| Id | Rule |
|---|---|
| T-02 | Green means status, and only status |
| T-04 | A status takes its colour from the one map |
| T-07 | Sentence case |
| T-08 | No service codenames in labels |
| T-14 | Use the kit component when one covers the job |
| T-16 | Folded names are deprecated |
| T-17 | One component, all its states |
| T-20 | One page title, from PageHeading; section headings from Section |
| T-26 | A top-level table is boxed |
| T-33 | Fewer descriptors |
| T-34 | Buttons name the action; one primary per page |
| T-35 | Destructive actions look and confirm alike |
| T-36 | A disabled action says why |
| T-37 | Never ask for a raw id |

## Run the rails

The rails are one ESLint flat-config block. If the project already has an `eslint.config.js` (a Vite react-ts app does), keep it whole and add two lines: the import, and `tasteConfig({ files: ['src/**/*.{ts,tsx}'] })` as the last entry of its `tseslint.config(…)` call or its exported array. Replacing the file drops the project's own rules, such as react-hooks.

```js
// Your eslint.config.js: keep every line, add the two below
import { tasteConfig } from '@iluisa/strata/rails/eslint'
// …your existing imports

export default tseslint.config(
  // …your existing blocks, unchanged
  tasteConfig({ files: ['src/**/*.{ts,tsx}'] }),
)
```

Your product's names keep their capitals once the rails know them: `tasteConfig({ files: ['src/**/*.{ts,tsx}'], properNouns: ['Acme Cloud'] })`, the same list you give `KitProvider` as `properNouns` ("Your product's words"). Until then T-07 (sentence case) reports "Open Acme Cloud".

Only if the project has no `eslint.config.js`, install ESLint and write this file:

```sh
npm install -D eslint@9 @typescript-eslint/parser@8
npx eslint src
```

```js
// eslint.config.js (ESLint 8.57 or 9, flat config, "type": "module")
import { tasteConfig } from '@iluisa/strata/rails/eslint'

// tasteConfig() is one flat-config block: the parser, the plugin and the rules.
export default [tasteConfig()]
```

Every message reads `T-xx: <rule>. Use <right pattern>.`, so the id leads to `TASTE.md`.

`tasteConfig({ level: 'strict' })` makes every rule an error.

## Your product's words

Three lists only you know. Until you give them, the rails report no codename and no banned word, and keep the capitals of the built-in vendor names only. The copy rules read JSX text, copy attributes (`label`, `title`, `placeholder` …) and `label`/`title` properties; a string in a plain constant is not checked.

- **Product names** keep their capitals mid-sentence. One list feeds both places: `KitConfig.properNouns` (the runtime: `StateMessage kind="unconfigured"` keeps "Set up Billing") and `tasteConfig({ properNouns })` (the lint: T-07 sentence case). Keep it in one file, `product-names.json` at the project root, and read it in both.
- **Codenames** (`strata/no-codename`, T-08): internal service names a reader does not know. Matched as whole words in any case ("Open atlas"), except a lower-case word after an article or a possessive ("Upload an atlas"), which is the common noun. The codename gets T-08; the rest of the string is still checked for T-07 ("Open Atlas Settings" gets both), whether you set the rule through `tasteConfig({ rules })` or in a `{ rules }` block of its own. Never list your product name as a codename.
- **Banned words** (`strata/banned-words`, T-09): words your product never uses, each with the word to use instead. `use` is printed as written after "Use ", so put the quotes in it: `{ word: 'master', use: '"main"' }` ends the message with Use "main".

```json
["Acme", "Acme Cloud"]
```

In `src/main.tsx`:

```tsx
import PRODUCT_NAMES from '../product-names.json';

<KitProvider value={{ ...KIT_DEFAULTS, properNouns: PRODUCT_NAMES }}>
```

In `eslint.config.js`, the `tasteConfig` entry becomes:

```js
import { readFileSync } from 'node:fs';

const PRODUCT_NAMES = JSON.parse(readFileSync(new URL('./product-names.json', import.meta.url), 'utf8'));

tasteConfig({
  files: ['src/**/*.{ts,tsx}'],
  properNouns: PRODUCT_NAMES,
  rules: {
    'strata/no-codename': ['error', { names: ['Atlas', 'Nimbus'] }],
    'strata/banned-words': ['error', { words: ['whitelist', { word: 'master', use: '"main"' }] }],
  },
}),
```

## Page patterns

- **Sections stack with a gap.** A page is a stack of `Section`s inside `<div className="space-y-section">` (2rem apart). A `Section` adds no outer margin of its own, so siblings without that wrapper touch.
- **A settings page** (T-27, T-29): `<PageShell className="page-content-read space-y-section">` (48rem, left-aligned, 2rem under the heading), a `PageHeading`, then a form whose groups stack in `space-y-section` too. A group of fields saved together is a `FormSection` (a `fieldset` whose legend names the group); `Section weight="legend"` is only a quiet label over a few facts. Every control in the form waits for Save, so a yes/no is a `Checkbox`; a `Switch` takes effect the moment it flips and belongs outside a form with Save. A list of records (sessions, tokens) is a boxed `List`. The form ends with `FormActions`.

```tsx
import { useState } from 'react';
import { Button, Checkbox, FormActions, FormSection, PageHeading, PageShell, TextField } from '@iluisa/strata/kit';

export function SettingsPage() {
  const [name, setName] = useState('Payments');
  const [sleep, setSleep] = useState(true);
  return (
    <PageShell className="page-content-read space-y-section">
      <PageHeading title="Settings" />
      <form className="space-y-section" onSubmit={(e) => e.preventDefault()}>
        <FormSection title="General">
          <TextField label="Name" value={name} onChange={setName} />
        </FormSection>
        <FormSection title="Idle">
          <Checkbox checked={sleep} onChange={setSleep} label="Sleep after 30 minutes idle" />
        </FormSection>
        <FormActions cancel={<Button>Cancel</Button>} primary={<Button variant="primary" type="submit">Save</Button>} />
      </form>
    </PageShell>
  );
}
```

- **A list page** (T-29) fills the width: no `page-content-read`, no `max-w-*`. `<PageShell className="space-y-section">`, a `PageHeading` with the one primary action, then the page's one `DataTable` with `height="fill"` and its `empty` message (no second primary: the heading has it). A row opens its object: `rowHref` makes the name a real link (new tab, copy link) and `onRowClick` is your router's navigate; the last column is a row-actions `Menu` named "Actions for" and the row's name, whose clicks and keys stay its own.

```tsx
import { MoreHorizontal } from 'lucide-react';
import { Button, DataTable, Menu, NameCell, PageHeading, PageShell, StateMessage, StatusTag, type Column } from '@iluisa/strata/kit';

type Service = { id: string; name: string; env: string; state: 'ready' | 'pending' | 'failed' };

const SERVICES: Service[] = [
  { id: 'svc-1', name: 'payments', env: 'prod', state: 'ready' },
  { id: 'svc-2', name: 'notifier', env: 'staging', state: 'pending' },
];

export function ServicesPage({ onOpen }: { onOpen: (id: string) => void }) {
  const columns: Column<Service>[] = [
    { key: 'name', header: 'Name', flex: true, render: (s) => <NameCell name={s.name} sub={s.env} /> },
    { key: 'state', header: 'State', width: '9rem', render: (s) => <StatusTag state={s.state} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: '3rem',
      align: 'right',
      render: (s) => (
        <Menu
          variant="ghost"
          size="icon-sm"
          align="end"
          aria-label={`Actions for ${s.name}`}
          icon={<MoreHorizontal aria-hidden className="h-4 w-4" />}
          items={[{ label: 'Restart', onSelect: () => {} }]}
        />
      ),
    },
  ];
  return (
    <PageShell className="space-y-section">
      <PageHeading title="Services" action={<Button variant="primary">Create a service</Button>} />
      <DataTable
        caption="Services"
        columns={columns}
        rows={SERVICES}
        rowKey={(s) => s.id}
        rowHref={(s) => `/services/${s.id}`}
        onRowClick={(s) => onOpen(s.id)}
        empty={<StateMessage kind="empty" compact what="No services yet." />}
        height="fill"
      />
    </PageShell>
  );
}
```

- **A detail page** fills the width too: `<PageShell className="space-y-section">`, so the first `Section` sits 2rem under the `PageHeading` that names the object, and each section after it 2rem further. Facts are `KeyValues`; a list of records is a `DataTable` inside its `Section`.

```tsx
import { Button, DataTable, KeyValue, KeyValues, PageHeading, PageShell, Section, StatusTag } from '@iluisa/strata/kit';

const DEPLOYS = [{ id: 'd-2', commit: 'a41c9e0', when: '2 hours ago' }, { id: 'd-1', commit: '7be03d2', when: 'Yesterday' }];

export function ServicePage() {
  return (
    <PageShell className="space-y-section">
      <PageHeading title="payments" description="Takes card payments for checkout." explain="inline" action={<Button>Restart</Button>} />
      <Section title="Overview">
        <KeyValues>
          <KeyValue label="State"><StatusTag state="ready" /></KeyValue>
          <KeyValue label="Environment">prod</KeyValue>
          <KeyValue label="Replicas">3</KeyValue>
        </KeyValues>
      </Section>
      <Section title="Recent deploys">
        <DataTable
          caption="Recent deploys"
          rows={DEPLOYS}
          rowKey={(d) => d.id}
          columns={[
            { key: 'commit', header: 'Commit', flex: true, mono: true, render: (d) => d.commit },
            { key: 'when', header: 'Deployed', width: '10rem', render: (d) => d.when },
          ]}
        />
      </Section>
    </PageShell>
  );
}
```

- **A disabled control says why.** `Button` and a `Toolbar` action take `disabledReason`; a `Menu` item takes `reason` (a muted line under its label). On a `Button`, `reasonShown` (you draw the reason elsewhere; it stays in a tooltip), `reasonOnScreen` (you draw it right by the button; no tooltip) and `reasonDescribed` (your own `aria-describedby` already carries it) only say where the words already are. A page's main action off for a reason the reader must know first is `PageHeading reason`.

## Before you call it done

- `npx eslint src` is clean, or every warning is answered.
- Your project's type-check passes: `npm run build`. In a Vite app (project references) that is `tsc -b && vite build`, or run `npx tsc -b`; `npx tsc --noEmit` checks nothing there, because the root `tsconfig.json` only references the others. In a project with one `tsconfig.json` and its own `include`, `npx tsc --noEmit` is the check.
- Your screens' tests run the kit's accessibility checks from `@iluisa/strata/kit/testing` (install `axe-core` as a dev dependency): `expect(await axeCheck(container)).toEqual([])` fails on serious and critical axe findings, `focusableInsideAriaHidden(container)` finds a tab stop a screen reader is told is not there, and `labelInNameMismatches(container)` finds a control whose name does not contain the words it shows. They need a DOM test environment: Vitest or Jest with jsdom or happy-dom (for Vitest, `npm i -D vitest jsdom @testing-library/react`, and `// @vitest-environment jsdom` as the test file's first line or `test: { environment: 'jsdom' }` in `vitest.config.ts`). Under jsdom, `focusableInsideAriaHidden` is the check that catches a tab stop inside `aria-hidden`, which axe can miss there. Colour contrast, target size and reflow need a real browser: run axe there too (the same `axeCheck` with `{ layout: true }`, which does not work under jsdom).
- A screen that calls `confirmDialog` (or raises a toast) needs the app root's hosts in its test too: render it inside `KitProvider` with one `DialogHost` (and a `ToastRegion` for toasts), or the dialog never opens. Between tests, `cleanup()` unmounts the screen (Vitest does not do it for you without `globals: true`), and `__resetDialogsForTests()` and `__resetToastsForTests()` from `@iluisa/strata/kit/testing` drop a confirm or toast still queued. The test runs in jsdom: its first line, `// @vitest-environment jsdom`, says so (or set `test: { environment: 'jsdom' }` in `vitest.config.ts` for every test); without it `render` fails with "document is not defined". Under jsdom, axe logs "Not implemented: HTMLCanvasElement.prototype.getContext"; that is noise, and the check still runs.

  ```tsx
  // @vitest-environment jsdom
  // src/App.test.tsx, beside the Get started screen in src/App.tsx
  import type { ReactNode } from 'react';
  import { afterEach, expect, it } from 'vitest';
  import { cleanup, fireEvent, render, screen } from '@testing-library/react';
  import { DialogHost, KIT_DEFAULTS, KitProvider } from '@iluisa/strata/kit';
  import { __resetDialogsForTests, __resetToastsForTests, axeCheck } from '@iluisa/strata/kit/testing';
  import App from './App';

  const renderApp = (ui: ReactNode) =>
    render(<KitProvider value={KIT_DEFAULTS}>{ui}<DialogHost /></KitProvider>);

  afterEach(() => { cleanup(); __resetDialogsForTests(); __resetToastsForTests(); });

  it('asks before it deletes a bucket', async () => {
    renderApp(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete media-prod…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete media-prod?' });
    expect(await axeCheck(dialog)).toEqual([]);
  });
  ```

- You looked at the rendered screen, light and dark (T-45). Rules marked *review* in `TASTE.md` are only caught there.
