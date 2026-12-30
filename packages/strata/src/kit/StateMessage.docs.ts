import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'StateMessage',
  components: ['StateMessage'],
  summary: 'The one message for a region with nothing to show: empty, nothing matches, failed, refused, not set up, or turned off. Four fixed slots: what, why, who can fix it, one action.',
  variants: [
    { name: 'kind="empty"', use: 'A read that succeeded with nothing in it.' },
    { name: 'kind="empty-filtered"', use: 'Filters hide everything; `onClear` adds "Clear filters".' },
    { name: 'kind="error"', use: 'A failed read; the sentence and trace come from the thrown value (`error`), with Retry (`onRetry`).' },
    { name: 'kind="denied"', use: 'The reader may not see this; `who` names whom to ask.' },
    { name: 'kind="unconfigured"', use: 'Not set up yet; with `gate` the gate\'s needs become the who-line, under `what` (default: the gate\'s reason, else the `feature` sentence, "Health is not set up yet.") and `why` (folds NotAvailable).' },
    { name: 'kind="off"', use: 'Set up but switched off.' },
    { name: 'compact', use: 'One line, for a table body, a list or a section of a longer page.' },
  ],
  states: ['each kind, full and compact', 'with and without an action', 'error with Retry and with a refusal (no Retry)'],
  do: [
    'Say what the region would show and why it does not, in one sentence.',
    'Name who can fix it as a role ("an org admin"), not a person.',
    'Give at most one action. It is `secondary` (or a `link`) when the page already has its primary, as a list page\'s heading does (T-34); `primary` only when the empty state is the whole page.',
  ],
  dont: [
    'Draw it beside the data component; pass the component `state` and it draws this inside its frame.',
    'Use it for a page-level message about the page; that is a `Callout`.',
    'Catch a failed read into `kind="empty"`.',
  ],
  a11y: [
    'Plain paragraphs, read in order: what, why, who, action.',
    '`kind="error"` is an `ErrorState` (role alert) or, compact, an `InlineError`.',
    'The icon is decorative (`aria-hidden`).',
  ],
};
