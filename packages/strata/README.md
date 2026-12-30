# @iluisa/strata

The Iluisa design language as one package: design tokens, a React component kit, its CSS, a Tailwind preset and lint rules that enforce the design rules. Apache-2.0.

This is a 0.x release: names and props can still change between minor versions. The changelog says what moved.

## Install

```sh
npm install @iluisa/strata lucide-react
```

Peers: `react` and `react-dom` 18.2 or later, and `lucide-react`. Everything else is optional and only needed for the entry that uses it (maps, charts of the world, Markdown, the editor, date inputs, the lint rules).

## First example

No Tailwind needed: the package ships its stylesheet.

```css
/* src/index.css */
@import '@iluisa/strata/styles.css';
```

```tsx
import { Button, DialogHost, PageHeading, PageShell, confirmDialog } from '@iluisa/strata/kit';
import './index.css';

export default function App() {
  const remove = async () => {
    const ok = await confirmDialog({ title: 'Delete media-prod?', confirmLabel: 'Delete bucket', tone: 'danger' });
    if (ok) {
      // delete it
    }
  };
  return (
    <main>
      <PageShell label="Buckets">
        <PageHeading title="Buckets" />
        <Button variant="danger" onClick={remove}>Delete media-prod</Button>
      </PageShell>
      <DialogHost />
    </main>
  );
}
```

The kit's own guide is [`dist/src/kit/README.md`](dist/src/kit/README.md) (`@iluisa/strata/kit/README.md`).

## With Tailwind 3

```js
// tailwind.config.js (ESM, as in a Vite app; a tailwind.config.cjs uses require and module.exports)
import strata from '@iluisa/strata/tailwind';

export default {
  presets: [strata],
  content: [...strata.content, './index.html', './src/**/*.{ts,tsx}'],
};
```

```css
/* the app stylesheet, before @tailwind */
@import '@iluisa/strata/css';
```

```tsx
import { Button, PageShell, KitProvider } from '@iluisa/strata/kit';
```

A preset's `content` is not merged into the consumer's, so spread `strata.content` (the package's `dist/kit`) or
Tailwind will not see the kit's classes. The kit reads the product through one seam, `KitProvider` /
`configureKit` (links, error facts, the trace opener, strings).

| Subpath | What |
|---|---|
| `/kit`, `/kit/*` | The kit barrel; any module by name (`/kit/Button`, `/kit/charts/format`, `/kit/docs/catalog`) |
| `/kit/charts`, `/kit/maps`, `/kit/markdown`, `/kit/errors` | Charts; the world map (needs `d3-geo`); `IdMeta`/`Disclosure`; error surfaces |
| `/tokens` | `TOKENS`, `TOKEN_META`, `TokenName` |
| `/tokens/*.json` | The DTCG source |
| `/tailwind` | Tailwind 3 preset (CommonJS) |
| `/css`, `/css/theme.css` | Token variables, the alias layer and the kit recipes; the Tailwind 4 `@theme inline` |
| `/rails`, `/rails/eslint`, `/rails/codemod` | Guard functions (drift, cascade, `expectRails`, `assertRails`, JSX comments); ESLint selectors; the token codemod |

The preset needs Tailwind 3. The rails also load `typescript`, `postcss` and `tailwindcss` from your project when used.
React 19 is in the peer range and newer to this kit than React 18: report what you find.

Dark mode: the kit's dark theme follows a `dark` class on `<html>` (the preset sets `darkMode: 'class'`). Write
`<html class="dark">` for dark always, or toggle the class from `matchMedia('(prefers-color-scheme: dark)')` to follow
the system.

Rails: `tasteConfig()` from `@iluisa/strata/rails/eslint` is one ESLint flat-config block. Give it your product's
names, `tasteConfig({ properNouns: ['Acme Cloud'] })`, the same list as `KitProvider`'s `properNouns`, or the
sentence-case rule (T-07) reports them. `AGENTS.md` ("Your product's words") keeps the list in one file for both.

Coding agents: `AGENTS.md`, `llms.txt` and `TASTE.md` at the package root, and the skill in `skills/strata-ui/`.

## Folded names

0.2.0 folds 30 older components into fewer (`Card`, `Panel` and `Well` into `Surface`; `EmptyState` into
`StateMessage`; and so on). Each still exports and renders as before, marked `@deprecated`, and is removed no
sooner than six months after 0.2.0, with a codemod. The map is in the package:

```ts
import { DEPRECATIONS } from '@iluisa/strata/kit';
DEPRECATIONS.EmptyState; // { use: 'StateMessage kind="empty"', note: '…', since: '0.2.0' }
```

`FOLDED_NAMES` is the same set as a list, and the opt-in drift rule `folded-component` (`/rails/drift`) flags
each use.

## Accessibility

Components follow the WAI-ARIA patterns for their roles, keyboard use included. `@iluisa/strata/kit/testing` runs axe checks in your own tests. No conformance claim is made.

## Licences

Apache-2.0 (`LICENSE`, `NOTICE`). Questions and bugs: https://github.com/IluisaTech/strata/issues. The Iluisa name and logo are not licensed. Third-party marks and map data are listed in `third-party-notices.md`.
