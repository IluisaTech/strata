import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'UnconfiguredState',
  components: ['UnconfiguredState'],
  summary: 'This feature exists but is not set up, said as a statement rather than a failing button. It answers what is missing, who can fix it and what they would do, and renders no affordance that would fail.',
  variants: [
    { name: 'who', use: 'Who can turn it on; "A platform administrator" by default.' },
    { name: 'action', use: 'The one step this reader can take, if any (retry a probe, open the administrator\'s page when they are the administrator). Usually nothing.' },
    { name: 'error', use: 'The failure that told us the feature is off; rendered as an `InlineError` with its Details.' },
  ],
  states: ['default', 'with the failure that told us', 'with an action'],
  do: [
    'Write `title` as a sentence about the reader\'s object: "Payments are not set up on this platform."',
    'Make `what` concrete enough to forward to the person named in `who`.',
    'Pass the thrown value to `error` when a failed call is how you know.',
  ],
  dont: [
    'Render the button that would fail (a portal link that returns 503).',
    'Use it for a list that is merely empty; that is `EmptyState`.',
    'Name an environment variable or a service codename in `what`.',
  ],
  a11y: [
    'Plain text in reading order: title, what, then the fixed sentence "<who> can turn this on. Until then there is nothing to do on this page."',
    'The settings glyph is `aria-hidden`; there is no live region, so it is read in document order.',
    'An `error` renders through `InlineError`, which is `role="alert"`.',
  ],
};
