import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'FreeBusyStrip',
  components: ['FreeBusyStrip'],
  summary: 'When the people in a meeting are busy on one day: a row each over working hours, busy blocks shaded, tentative ones hatched, the chosen slot outlined across every row with a verdict, and the times everyone is free as one-click suggestions. From `@iluisa/strata/kit/datetime`; pair it with `freeSlots` for the suggestions.',
  variants: [
    { name: 'chosen', use: 'The slot being planned, outlined; the head says "Everyone is free then" or "Someone is busy then".' },
    { name: 'suggestions + onPick', use: 'Times from `freeSlots(people.map((p) => p.busy), day, 7, { length, notBefore: now })`, each a button; the picked one is pressed. A click on a track picks that time too.' },
    { name: 'hours / step', use: 'The working hours shown (default 8–18) and what a click rounds down to (default 30 minutes).' },
    { name: 'state', use: '`loading` pulses the rows; `error` says so with Try again (`onRetry`).' },
    { name: 'headEnd', use: 'Your own controls in the head: a day stepper or a date field.' },
  ],
  states: ['ready', 'chosen slot free', 'chosen slot in conflict (danger outline and verdict)', 'loading', 'error with Try again', 'no people ("No one to check yet.")', 'no suggestions ("No time everyone is free in working hours")'],
  do: [
    'Count tentative blocks as busy, as the suggestions do.',
    'Put it under the time fields of a meeting form, so a pick fills them.',
    'Offer the next free times across several days, not only today.',
  ],
  dont: [
    'Show event titles; free/busy shares only when, not what.',
    'Use it for one person\'s day; EventCalendar shows that.',
  ],
  a11y: [
    'The rows are a `table` named "Busy times on Wed, Dec 2"; each person is a `rowheader` and their track a `cell` read as words ("busy 09:00–10:00, busy 13:00–14:00 (maybe)" or "free").',
    'The verdict is a `status` line; the error is an `alert`.',
    'Suggestions are a `group` named "Suggested times" of buttons with `aria-pressed`; a track click is a pointer shortcut for the same choice.',
  ],
  guards: ['schedule.test.ts', 'schedule.components.test.tsx'],
};
