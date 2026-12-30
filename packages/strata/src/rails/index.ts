/**
 * Strata rails: the design-language guards as functions a consumer
 * runs against its own root. Baselines and product-specific guards stay with
 * the consumer; this module holds the rules.
 *
 * Node-side (vitest, scripts). `assertRails` is the browser half (Playwright),
 * `expectRails` the jsdom half. The token codemod is
 * `@iluisa/strata/rails/codemod`; the ESLint selectors are
 * `@iluisa/strata/rails/eslint` (CommonJS, for `.eslintrc.cjs`).
 */
export {
  RULES, PROPER, DRIFT_EXCLUDE, isTitleCase, scanSource, inScope, count,
  type DriftRule, type DriftHit, type DriftCounts, type DriftOptions,
  STATE_RULES, scanStates, countStates, type StateDriftRule, type StateDriftHit, type StateDriftCounts,
  scanRawUtilities, countRawUtilities, type ClassSet, type RawUtilityHit,
} from './drift';
export * from './tailwindCascade';
export { strataCascadeFor, rulesFromCss, type StrataCascadeOptions } from './strataCascade';
export {
  ID_PATTERNS, BANNED_TEXT, UNAVAILABLE, MAX_ROW_ACTIONS, ROWS, isHidden, hasReason, railsViolations, expectRails,
  type RailsOptions, type RailsCheck,
} from './expectRails';
export { assertRails, formatRails, type AssertRailsOptions, type BrowserRailsCheck, type RailsViolation, type RailsPage } from './assertRails';
export { findLeftBars, scanLeftBars, judgeLeftBars, type LeftBarHit, type LeftBarAllow } from './leftBars';
export { tsxFiles, jsxTextComments, jsxCommentsUnder } from './jsxComment';
export { sourceFiles, type SourceFile } from './sources';
/** The folded names, for `scanStates`/`countStates` (the same list the kit exports). */
export { FOLDED_NAMES, DEPRECATIONS } from '../kit/deprecations';
