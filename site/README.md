# Strata site

The documentation site for `@iluisa/strata`: a Vite + React app built from the kit's registry (`*.docs.ts` and
`gallery`). Each component page has a live, configurable preview with its exact source, a states matrix, the props
table and do/don't; foundations come from the tokens. The theme follows the system, or is set to light or dark per page.

```sh
npm run dev      # local site
npm run build    # static build in dist/
npx vitest run   # site tests
```

`node scripts/verify-get-started.mjs` runs the Get started page as written against the real scaffold (network needed); it is a manual or CI check, not part of the unit gate.
