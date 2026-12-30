/**
 * The kit as a machine-readable catalog.
 *
 * One object an agent, the design surface or a validator can read without
 * parsing TypeScript: every component with its props (extracted from the
 * types), its family's variants, states, do/don't and accessibility contract
 * (the colocated `*.docs.ts`), the layout primitives a design may use, and every
 * token with both theme values. `catalog.generated.json` is this, written out
 * for consumers outside a frontend build (agent tools); it is regenerated with
 * the package.
 */
import { API, DOCS, type PropDoc } from './index';
import { TOKENS, TOKEN_META, type TokenName } from '../../tokens/tokens';
import { LAYOUT_PRIMITIVES } from './designDoc';

export const CATALOG_VERSION = 1;

export interface CatalogComponent {
  name: string;
  /** The family doc it belongs to (the gallery entry). */
  family: string;
  file: string;
  summary: string;
  props: PropDoc[];
  extends: string[];
  variants: { name: string; use: string }[];
  states: string[];
  do: string[];
  dont: string[];
  a11y: string[];
}

export interface CatalogToken { name: TokenName; id: string; group: string; type: string; description: string; light: string; dark: string; themed: boolean }

export interface Catalog {
  format: 'iluisa.catalog/v1';
  version: number;
  components: Record<string, CatalogComponent>;
  layout: typeof LAYOUT_PRIMITIVES;
  tokens: CatalogToken[];
}

export function buildCatalog(): Catalog {
  const components: Record<string, CatalogComponent> = {};
  for (const name of Object.keys(API).sort()) {
    const d = DOCS.find((x) => x.components.includes(name));
    components[name] = {
      name,
      family: d?.entry ?? name,
      file: API[name].file,
      summary: d?.summary ?? '',
      props: API[name].props,
      extends: API[name].extends,
      variants: d?.variants ?? [],
      states: d?.states ?? [],
      do: d?.do ?? [],
      dont: d?.dont ?? [],
      a11y: d?.a11y ?? [],
    };
  }
  const tokens = (Object.keys(TOKEN_META) as TokenName[]).map((n) => ({
    name: n, ...TOKEN_META[n], light: TOKENS.light[n], dark: TOKENS.dark[n],
  }));
  return { format: 'iluisa.catalog/v1', version: CATALOG_VERSION, components, layout: LAYOUT_PRIMITIVES, tokens };
}
