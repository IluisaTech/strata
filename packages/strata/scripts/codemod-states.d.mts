/** Types for the states codemod (see the .mjs header). */
export declare const STATEFUL: Set<string>;
export interface StatesReport { line: number; reason: string }
/** Rewrite `loading ? <Skeleton/> : <Kit…/>` into the component's `state`. */
export declare function mapStates(src: string, fileName?: string): { out: string; changed: number; reports: StatesReport[] };
/** Remove a `Skeleton` named import that nothing uses any more. */
export declare function dropUnusedSkeleton(src: string, fileName?: string): string;
export declare function runCli(argv?: string[], root?: string): number;
