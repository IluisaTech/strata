/**
 * Types for the token codemod.
 *
 * The codemod is `.mjs` so it runs under bare `node` with no transpile step;
 * its mapping tables are typed here so a TypeScript caller can import them.
 */
export declare const PAIR_MAP: Map<string, string>;
export declare const SINGLE_MAP: Map<string, string>;
export declare const TYPE_MAP: Map<string, string>;
export declare const UNDECIDED: Map<string, string>;
export declare const RESOLVED: Readonly<Record<string, string>>;
export declare const DROP: RegExp[];

/** Blank comments, keeping line structure, so documentation is not class text. */
export declare function blankComments(src: string): string;

/** Rewrite one whitespace-separated class list. */
export declare function mapClassName(value: string): { value: string; undecided: string[] };

/** Rewrite every class string in a source file. */
export declare function mapSource(
  src: string,
  opts?: { constants?: boolean },
): { out: string; changed: number; undecided: string[] };

/**
 * Resolve one palette class to a token by rule, or `null` if the rule has
 * nothing to say — `dark:` and any opacity suffix are dropped, every other
 * variant survives.
 */
export declare function resolveClass(cls: string): string | null;

/** Is this string a Tailwind class list rather than prose? */
export declare function looksLikeClassList(text: string): boolean;

/** Every raw palette class and arbitrary type size, comments excluded. */
export declare function scanRawTokens(src: string): { palette: string[]; type: string[] };

/** Every non-test `.ts`/`.tsx` file under `dir`, recursively. */
export declare function sources(dir: string, out?: string[]): string[];

/** The command line, against `root` (default: the working directory). */
export declare function runCli(argv?: string[], root?: string): void;
