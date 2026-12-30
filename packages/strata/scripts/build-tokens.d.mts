/** Types for the token generator (`scripts/build-tokens.mjs`), for tests and consumers' tooling. */
export interface FlatToken {
  /** Path in the semantic/component tier, e.g. `surface.canvas`. */
  id: string;
  group: string;
  /** The CSS custom property, e.g. `--bg-canvas`. */
  css: string;
  type: string;
  description: string;
  /** The light (and theme-invariant) value, as CSS. */
  light: string;
  /** The dark value, as CSS; undefined for a theme-invariant token. */
  dark: string | undefined;
  /** The primitive it aliases, when it does. */
  alias?: string;
}
export interface ParsedTokens { tree: Record<string, unknown>; tokens: FlatToken[]; primitive: Record<string, unknown>; tailwind: Record<string, unknown> }
export declare const PATHS: { primitive: string; semantic: string; component: string; css: string; ts: string; preset: string; theme: string };
export declare const BEGIN: string;
export declare const END: string;
export declare function readTokens(sources?: Partial<Record<"primitive" | "semantic" | "component", string>>): ParsedTokens;
export declare function renderCss(parsed: ParsedTokens): string;
export declare function renderTs(parsed: ParsedTokens): string;
export declare function renderPreset(parsed: ParsedTokens): string;
export declare function renderTheme(parsed: ParsedTokens): string;
export declare function spliceCss(css: string, block: string): string;
export declare function currentBlock(css: string): string | null;
export declare function declarations(block: string): { light: [string, string][]; dark: [string, string][] };
export declare function outputs(parsed: ParsedTokens, css?: string): { css: string; ts: string; preset: string; theme: string };
