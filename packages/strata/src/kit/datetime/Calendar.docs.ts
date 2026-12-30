import type { ComponentDoc } from '../docs/types';
import { CALENDAR_KEYS, keyLines } from './keyboard';

/** The keyboard table (data; `keyboard.test.tsx` walks it). */
export { CALENDAR_KEYS as keyboard } from './keyboard';

export const doc: ComponentDoc = {
  entry: 'Calendar',
  components: ['Calendar'],
  summary: 'One month of days to pick one from, on a page of its own or inside `DateInput`. From `@iluisa/strata/kit/datetime`, a lazy entry; values are ISO date strings.',
  variants: [
    { name: 'value / defaultValue', use: 'The picked day, controlled or not, as `\'YYYY-MM-DD\'`; `onChange` gets the same shape.' },
    { name: 'minValue / maxValue', use: 'Days outside the range are disabled and the month buttons stop at the bounds.' },
    { name: 'isDateUnavailable', use: 'Days inside the range that still cannot be picked (a holiday, a full day): struck through, reachable, never picked.' },
    { name: 'firstDayOfWeek / locale', use: 'The first column and the month and weekday names; both default to the page locale.' },
    { name: 'readOnly / disabled', use: 'Read only browses months without picking; disabled does neither.' },
  ],
  states: ['default', 'today (heavier weight, underlined, `aria-current="date"`)', 'selected (the one accent fill)', 'focus-visible (accent ring)', 'disabled (outside min/max, faint)', 'unavailable (struck through, read as "Unavailable")', 'read only', 'disabled calendar'],
  do: [
    'Pass dates as ISO strings and keep them as strings; the day has no time zone.',
    'Name it with `aria-label` or `aria-labelledby`; the month shown is added to the name.',
    'Use `isDateUnavailable` for single days and min/max for ranges.',
  ],
  dont: [
    'Use it for a date the person mostly knows (a birth date); that is a `DateInput`.',
    'Convert values through `Date` and back; a midnight in one zone is the previous day in another.',
    'Colour a day to carry meaning; today, selected and unavailable each have a non-colour mark.',
  ],
  a11y: [
    'The WAI-ARIA APG date picker grid (https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/): a `grid` of `gridcell`s with one Tab stop (roving tabindex) on the focused day; previous and next month are buttons before it.',
    'Each day is named in full ("Wednesday, December 16, 2026"), with "selected" or "Today" added; a disabled day is `aria-disabled`, an unavailable one is also described as "Unavailable".',
    'The month shown is announced when it changes; the weekday letters are hidden from assistive tech (the day names carry the weekday).',
    ...keyLines(CALENDAR_KEYS, 'Grid'),
    'Deviation: the wrapper is React Aria\'s `role="application"` region named "<label>, <month>", and the weekday header cells carry no `abbr`.',
  ],
  guards: ['Calendar.test.tsx', 'keyboard.test.tsx', 'datetime.guards.test.tsx', 'timezones.test.ts'],
};
