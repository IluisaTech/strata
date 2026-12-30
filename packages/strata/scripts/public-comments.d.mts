/** Types for `scripts/public-comments.mjs` (the public-comment cleaner and the leak gate), for tests. */
export declare const INTERNAL: RegExp;
export declare const LEAKS: RegExp;
export declare const LEAKS_CASED: RegExp;
export declare const LEAK_ALLOW: RegExp;
export declare const NO_LEAKS: RegExp;
/** The first internal word in `text`, after the allowed uses are blanked; null when clean. */
export declare function findLeak(text: string): string | null;
export declare function cleanProse(text: string): string;
export declare function cleanBlock(raw: string, indent?: string, options?: { tags?: boolean }): string;
export declare function cleanLine(raw: string): string;
export declare function cleanSource(src: string, fileName?: string): string;
export declare function cleanCss(css: string): string;
/** Comments a bundler or a tool reads (`@__PURE__`, `@vite-ignore`, …). */
export declare const DIRECTIVE: RegExp;
/** A compiled `.js` file with every comment removed but the directives. */
export declare function stripComments(src: string, fileName?: string): string;
export declare function cleanTokens(json: string): string;
