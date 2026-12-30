# Strata

**A React component library and design system:** accessible components, design tokens, a Tailwind preset and lint rules that keep product UI consistent. Apache-2.0. By [Iluisa](https://iluisa.com).

```sh
npm install @iluisa/strata lucide-react
```

```tsx
import '@iluisa/strata/styles.css';
import { Button, PageHeading, PageShell } from '@iluisa/strata/kit';

export default function Buckets() {
  return (
    <PageShell label="Buckets">
      <PageHeading title="Buckets" />
      <Button onClick={() => alert('Created')}>New bucket</Button>
    </PageShell>
  );
}
```

The npm package is coming; until it is published, `npm install` will not find it. Build from this repository in the meantime.

No Tailwind needed. Dark theme: add `class="dark"` to `<html>`.

## What is in it

- **Components:** forms, dialogs, side panels, tables and data grids, charts, maps, date and time inputs, a Markdown editor and more.
- **Design tokens** in the W3C Design Tokens format, and a Tailwind 3 preset.
- **Lint rules** (ESLint) for the design rules.
- **Files for coding agents:** `llms.txt`, `llms-full.txt`, `AGENTS.md` and a skill, inside the package.

Full setup, entry points and options: [`packages/strata/README.md`](packages/strata/README.md).

This is a 0.x release: names and props can still change between minor versions.

## This repository

| Path | What |
|---|---|
| `packages/strata` | The npm package `@iluisa/strata` |
| `site` | The documentation site, with a live example for every component page |

```sh
npm ci
npm run build
npm run dev -w @iluisa/strata-site    # the documentation site, locally
```

## Help

[Issues](https://github.com/IluisaTech/strata/issues) for bugs and requests. [CONTRIBUTING.md](CONTRIBUTING.md) before a change. [SECURITY.md](SECURITY.md) for anything that could put users at risk.

## Licence

Apache-2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). The Iluisa name and logo are not licensed. Third-party marks and map data are listed in [third-party-notices.md](packages/strata/third-party-notices.md).
