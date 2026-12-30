import type { ComponentDoc } from '../docs/types';
import { DATETIME_FIELD_KEYS, FIELD_KEYS, POPOVER_KEYS, keyLines } from './keyboard';

/** The keyboard tables (data; `keyboard.test.tsx` walks them). */
export const keyboard = { field: FIELD_KEYS, popover: POPOVER_KEYS, datetime: DATETIME_FIELD_KEYS };

export const doc: ComponentDoc = {
  entry: 'DateInput',
  components: ['DateInput'],
  summary: 'A date, or a date and time with `granularity`, typed segment by segment in the locale\'s order, with a calendar in a popover beside it. From `@iluisa/strata/kit/datetime`, a lazy entry; values are ISO date strings, and inside a `Field` it takes the label, help, error and `required` like the kit\'s other inputs.',
  variants: [
    { name: 'value / defaultValue', use: 'The date, controlled or not, as `\'YYYY-MM-DD\'`; `onChange` gets the whole date or `\'\'`, never a partial one.' },
    { name: 'minValue / maxValue', use: 'A date outside the range is kept, marked invalid and named in the message ("Pick a date on or after Jan 1, 2026").' },
    { name: 'isDateUnavailable', use: 'Single days that cannot be chosen; typed, they are refused with "<date> is not available; pick another date".' },
    { name: 'granularity="minute"', use: 'The date-time picker (also `hour`, `second`): hour and minute segments follow the date, the zone is named after them, and the value is zoned (`\'2026-11-02T14:05:00+01:00[Europe/Madrid]\'`). No separate DateTimeInput.' },
    { name: 'timeZone / disambiguation', use: 'The zone the time is in (defaults to the viewer\'s, always named). A time in a spring-forward gap moves forward and the field says so; one in a fall-back overlap is the first, and the field offers the second. `reject` refuses both.' },
    { name: 'hourCycle', use: '12 or 24 hours; defaults to the locale\'s.' },
    { name: 'calendar={false}', use: 'A bare typed field, for a date the person knows by heart.' },
    { name: 'name / form / required', use: 'Submits the ISO date in a form; a refused submit says "Enter a date" or "Enter a whole date".' },
    { name: 'locale / firstDayOfWeek', use: 'Segment order and month names (`en-GB` is day, month, year) and the calendar\'s first column.' },
  ],
  states: ['empty (placeholder segments)', 'filled', 'focus-within (accent border and halo; the segment being typed is inverted)', 'partial (shown as "Enter a whole date" once focus leaves)', 'invalid (danger border, the message under the field)', 'calendar open (the button takes the open fill)', 'narrower than its value (the segments never shrink or overlap; the value scrolls, as in a native input, and the segment being typed scrolls into view)', 'read only', 'disabled'],
  do: [
    'Put it in a `Field` so the label, help and error are wired for you.',
    'Keep the value an ISO string end to end; the day has no time zone.',
    'Let the field say what is wrong; pass `Field error` only for a reason the field cannot know.',
  ],
  dont: [
    'Clamp or rewrite what someone typed; the field keeps it and says why it is wrong.',
    'Add a placeholder like "mm/dd/yyyy"; the empty segments already show the order.',
    'Squeeze a date-time field below its value in a form row (about 17rem in en-US with the zone and the calendar button); give it the wider column.',
    'Use a native date input next to it; one date control per surface.',
  ],
  a11y: [
    'The field is a `group` named by the `Field` label; each part is a `spinbutton` with its own name ("month, Expires"), and the literals between them are hidden. A press on the label focuses the first part.',
    'The calendar button is "Choose date" with `aria-haspopup="dialog"`; the popover is the kit\'s non-modal `Popover` (layer stack: Escape closes only it, also inside a `Dialog`), titled "Choose date", and focus opens on the picked day (else today).',
    'Validity: the parts carry `aria-invalid` and `aria-describedby` points at the message (`role="alert"`); the hidden input carries the same sentence as its custom validity, so a form submit is refused with it.',
    ...keyLines(FIELD_KEYS, 'Field'),
    ...keyLines(DATETIME_FIELD_KEYS, 'Date and time'),
    ...keyLines(POPOVER_KEYS, 'Calendar popover'),
    'With a time, picking a day keeps the time; when the time is empty, focus goes to the hour so it is typed next. The zone after the segments is read with the field ("Time zone Europe/Madrid, GMT+1"), and a clock-change note is a `status` line tied to the field.',
    'Deviation from the APG date picker dialog: the popover is non-modal and has no OK or Cancel; a pick commits and closes, Escape cancels (the kit\'s Popover contract).',
  ],
  guards: ['DateInput.test.tsx', 'DateTimeInput.test.tsx', 'keyboard.test.tsx', 'datetime.guards.test.tsx', 'timezones.test.ts'],
};
