/**
 * The kit's error surfaces, from one import path (`@iluisa/strata/kit/errors`).
 * The error contract itself (what an error is, `errorFacts`, the trace
 * opener) is the consumer's, handed in through `KitProvider`.
 */
export { ErrorState } from './ErrorState';
export { InlineError } from './InlineError';
export { ErrorDetails } from './ErrorDetails';
export { KitProvider, useKit, configureKit, KIT_DEFAULTS, type ErrorFacts, type ErrorStep, type KitErrors } from './KitProvider';
