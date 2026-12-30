/**
 * Where the kit's module-level stores leave their test resets, so the resets
 * ship only through `@iluisa/strata/kit/testing` and never as an export of the
 * component modules. Not part of the package's exports (`./kit/internal/*` is
 * closed in package.json).
 */
type ResetName = 'dialogs' | 'toasts' | 'probes';
type ResetOptions = { memoryOnly?: boolean };
const resets = new Map<ResetName, (opts?: ResetOptions) => void>();

export function registerTestReset(name: ResetName, reset: (opts?: ResetOptions) => void): void {
  resets.set(name, reset);
}

export function runTestReset(name: ResetName, opts?: ResetOptions): void {
  resets.get(name)?.(opts);
}
