import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'ErrorState / InlineError',
  components: ['ErrorState', 'InlineError'],
  summary: 'The error contract\'s two surfaces. `ErrorState` is a region that failed to load, drawn where the content would have been, with Retry; `InlineError` is the same surface at the size of a form, a card footer or a dashboard panel. Both take the thrown value, never a string.',
  variants: [
    { name: 'ErrorState lead', use: 'The page\'s own first sentence before the mapped message ("The events could not be read."); the message follows in muted ink.' },
    { name: 'ErrorState framed', use: 'A bordered note on the panel instead of the bare rule, for a failure in a table\'s or a panel\'s place.' },
    { name: 'ErrorState onRetry / retryLabel', use: 'A Retry button as the region\'s action; most callers have a `reload` to hand.' },
    { name: 'ErrorState secondary', use: 'A second way out after Retry, for a failure Retry cannot fix (a board that moved: "All boards"). A ghost `Button size="sm"`.' },
    { name: 'ErrorState traceId / requestId', use: 'Overrides, when the caller already read the ids off the response.' },
    { name: 'InlineError onRetry', use: 'A small text action beside the message.' },
    { name: 'InlineError className', use: 'Takes the type scale and spacing of the layout it sits in; it has no box of its own.' },
  ],
  states: ['message (mapped from the thrown value)', 'with Retry', 'Details closed', 'Details open (status, code, trace id, request id, route, time, one Copy details button)'],
  do: [
    'Pass the thrown value: `setError(err)`, not `setError(err.message)`.',
    'Use `ErrorState` for a failed load and `InlineError` inside a form or a tight panel.',
    'Offer `onRetry` whenever reading again could help.',
  ],
  dont: [
    'Draw your own line of red text.',
    'Put a status, a code or a trace id beside the sentence; they live in Details.',
    'Render an empty `StateMessage` beside an `ErrorState`, or toast a failed load as well.',
  ],
  a11y: [
    'Both render `role="alert"`, so the sentence is announced when it appears.',
    'Details is a native `<details>` whose summary is named "Details of this failure"; the copy buttons inside are kit buttons with their own names.',
    'Retry in `ErrorState` is a kit button; in `InlineError` it is a native button with an accent focus ring. Glyphs are `aria-hidden`.',
    'Each surface claims its thrown value, so the same failure is not also read out from a toast.',
  ],
};
