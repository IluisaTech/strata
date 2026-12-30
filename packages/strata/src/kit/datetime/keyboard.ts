/**
 * The date family's keyboard contract, as data. `Calendar.docs.ts` and
 * `DateInput.docs.ts` render it as their keyboard tables, and
 * `keyboard.test.tsx` walks every row, so a documented key that stops working,
 * or a key that changes without its row, fails the tests.
 *
 * Every grid row starts on Wednesday 16 December 2026 in `en-US` (weeks start
 * on Sunday), nothing picked, no bounds.
 */
export interface KeyRow {
  /** The key as people read it. */
  keys: string;
  /** The same key in `user-event` syntax. */
  press: string;
  /** What it does, one sentence. */
  does: string;
  /** The day that has focus afterwards (grid rows), as an ISO date. */
  focus?: string;
  /** The day picked afterwards, as an ISO date. */
  picks?: string;
  /** The field's value afterwards (field rows), as an ISO date, `''` for empty. */
  value?: string;
  /** Where focus is afterwards when it leaves the grid or the field. */
  lands?: 'trigger' | 'popover-day' | 'next-segment' | 'previous-segment' | 'end-side' | 'presets' | 'previous-month' | 'out';
  /** The preset that is active afterwards (preset rows), by label. */
  active?: string;
  /** The period picked afterwards, as an ISO 8601 interval of the two dates (`start/end`). */
  range?: string;
  /** The popover is still open afterwards. */
  open?: boolean;
}

/** The start of every `CALENDAR_KEYS` row. */
export const GRID_START = '2026-12-16';

export const CALENDAR_KEYS: KeyRow[] = [
  { keys: 'Right arrow', press: '{ArrowRight}', does: 'Moves to the next day.', focus: '2026-12-17' },
  { keys: 'Left arrow', press: '{ArrowLeft}', does: 'Moves to the previous day.', focus: '2026-12-15' },
  { keys: 'Down arrow', press: '{ArrowDown}', does: 'Moves to the same day next week.', focus: '2026-12-23' },
  { keys: 'Up arrow', press: '{ArrowUp}', does: 'Moves to the same day last week.', focus: '2026-12-09' },
  { keys: 'Page down', press: '{PageDown}', does: 'Moves to the same day next month, and shows that month.', focus: '2027-01-16' },
  { keys: 'Page up', press: '{PageUp}', does: 'Moves to the same day last month.', focus: '2026-11-16' },
  { keys: 'Shift+Page down', press: '{Shift>}{PageDown}{/Shift}', does: 'Moves to the same day next year.', focus: '2027-12-16' },
  { keys: 'Shift+Page up', press: '{Shift>}{PageUp}{/Shift}', does: 'Moves to the same day last year.', focus: '2025-12-16' },
  { keys: 'Home', press: '{Home}', does: 'Moves to the first day of the week.', focus: '2026-12-13' },
  { keys: 'End', press: '{End}', does: 'Moves to the last day of the week.', focus: '2026-12-19' },
  { keys: 'Enter', press: '{Enter}', does: 'Picks the day that has focus.', focus: '2026-12-16', picks: '2026-12-16' },
  { keys: 'Space', press: ' ', does: 'Picks the day that has focus.', focus: '2026-12-16', picks: '2026-12-16' },
];

/** Field rows start on the month segment of an empty `en-US` field. */
export const FIELD_KEYS: KeyRow[] = [
  { keys: 'Digits', press: '12312026', does: 'Fill the segment and move on to the next one when it is full.', value: '2026-12-31' },
  { keys: 'Up arrow', press: '{ArrowUp}', does: 'Steps the segment up (an empty segment starts at today\'s).' },
  { keys: 'Down arrow', press: '{ArrowDown}', does: 'Steps the segment down.' },
  { keys: 'Right arrow', press: '{ArrowRight}', does: 'Moves to the next segment.', lands: 'next-segment' },
  { keys: 'Left arrow', press: '{ArrowRight}{ArrowLeft}', does: 'Moves to the previous segment.', lands: 'previous-segment' },
  { keys: 'Backspace', press: '12312026{Backspace}', does: 'Clears the last digit of the segment, then the segment; the value is empty until the date is whole again.', value: '' },
  { keys: 'Alt+Down arrow', press: '{Alt>}{ArrowDown}{/Alt}', does: 'Opens the calendar on the picked day (else today).', lands: 'popover-day' },
];

/** Inside the open popover. */
export const POPOVER_KEYS: KeyRow[] = [
  { keys: 'Escape', press: '{Escape}', does: 'Closes the calendar without picking; focus goes back to the calendar button. Inside a dialog, the dialog stays open.', lands: 'trigger' },
  { keys: 'Enter', press: '{Enter}', does: 'Picks the day, closes the calendar and puts focus back on the calendar button.', lands: 'trigger' },
];

/** The rows as the docs' accessibility lines. */
export function keyLines(rows: KeyRow[], where: string): string[] {
  return rows.map((r) => `${where}: ${r.keys}. ${r.does}`);
}

/** `DateInput granularity="minute" timeZone="Europe/Madrid"`, from the month segment of an empty `en-US` field. */
export const DATETIME_FIELD_KEYS: KeyRow[] = [
  { keys: 'Digits', press: '110220260230p', does: 'Fill the date, then the hour and minute; A or P sets the half of the day. The value is zoned.', value: '2026-11-02T14:30:00+01:00[Europe/Madrid]' },
  { keys: 'Right arrow', press: '{ArrowRight}{ArrowRight}{ArrowRight}', does: 'Moves on through the date into the time.', lands: 'next-segment' },
  { keys: 'Backspace', press: '110220260230p{Backspace}', does: 'Clears the last segment; the value is empty until the date and time are whole again.', value: '' },
];

/** `TimeInput`, from the hour segment of an empty `en-US` field (12-hour). */
export const TIME_KEYS: KeyRow[] = [
  { keys: 'Digits', press: '0230p', does: 'Fill the hour and the minute; A or P sets the half of the day.', value: '14:30' },
  { keys: 'Up arrow', press: '{ArrowUp}', does: 'Steps the segment up.' },
  { keys: 'Down arrow', press: '{ArrowDown}', does: 'Steps the segment down.' },
  { keys: 'Right arrow', press: '{ArrowRight}', does: 'Moves to the next segment.', lands: 'next-segment' },
  { keys: 'Left arrow', press: '{ArrowRight}{ArrowLeft}', does: 'Moves to the previous segment.', lands: 'previous-segment' },
  { keys: 'Backspace', press: '0230p{Backspace}', does: 'Clears the segment; the value is empty until the time is whole again.', value: '' },
];

/** `DateRangeInput`'s field, from the start's month segment of an empty `en-US` field. */
export const RANGE_FIELD_KEYS: KeyRow[] = [
  { keys: 'Digits', press: '1201202612312026', does: 'Fill the start; typing goes on into the end.', range: '2026-12-01/2026-12-31' },
  { keys: 'Right arrow at the end of the start', press: '{ArrowRight}{ArrowRight}{ArrowRight}', does: 'Crosses into the end.', lands: 'end-side' },
  { keys: 'Alt+Down arrow', press: '{Alt>}{ArrowDown}{/Alt}', does: 'Opens the presets and the calendar; focus starts on the presets.', lands: 'presets' },
];

/** The preset list, from its first option (`presets="past"`, nothing picked, today 16 December 2026). */
export const PRESET_KEYS: KeyRow[] = [
  { keys: 'Down arrow', press: '{ArrowDown}', does: 'Moves to the next preset.', active: 'Yesterday', open: true },
  { keys: 'Up arrow', press: '{ArrowDown}{ArrowUp}', does: 'Moves to the previous preset.', active: 'Today', open: true },
  { keys: 'End', press: '{End}', does: 'Moves to the last preset.', active: 'Year to date', open: true },
  { keys: 'Home', press: '{End}{Home}', does: 'Moves to the first preset.', active: 'Today', open: true },
  { keys: 'Enter', press: '{ArrowDown}{ArrowDown}{Enter}', does: 'Picks the preset, closes the popover and puts focus back on the calendar button.', range: '2026-12-10/2026-12-16', lands: 'trigger' },
  { keys: 'Space', press: ' ', does: 'Picks the preset, like Enter.', range: '2026-12-16/2026-12-16', lands: 'trigger' },
  { keys: 'Tab', press: '{Tab}', does: 'Moves on to the month buttons, then the grid.', lands: 'previous-month', open: true },
];

/** Picking a period on the two-month grid (no presets; focus starts on today, 16 December 2026). The movement keys are `CALENDAR_KEYS`. */
export const RANGE_GRID_KEYS: KeyRow[] = [
  { keys: 'Enter (first)', press: '{Enter}', does: 'Sets the start and moves focus to the next day, so the span shows; the span follows focus until the end is picked. A one-day period is Enter, Left arrow, Enter.', focus: '2026-12-17', open: true },
  { keys: 'Enter (second)', press: '{Enter}{ArrowRight}{Enter}', does: 'Sets the end, commits the period, closes the popover and puts focus back on the calendar button.', range: '2026-12-16/2026-12-18', lands: 'trigger' },
  { keys: 'Space', press: ' {ArrowDown} ', does: 'Picks, like Enter.', range: '2026-12-16/2026-12-24', lands: 'trigger' },
  { keys: 'Escape', press: '{Enter}{ArrowRight}{Escape}', does: 'Closes without changing the period, also mid-pick; focus goes back to the calendar button. Inside a dialog, the dialog stays open.', range: '', lands: 'trigger' },
];

/**
 * `TimeRangePicker`'s quick ranges, from the filter box of the open panel
 * (`value` Last 1 hour, `zone="UTC"`). `range` is the applied `from/to`, `''` when nothing is applied.
 */
export const TRP_QUICK_KEYS: KeyRow[] = [
  { keys: 'Down arrow', press: '{ArrowDown}', does: 'Moves to the next quick range; focus stays in the filter box.', active: 'Last 3 hours', open: true },
  { keys: 'Up arrow', press: '{ArrowUp}', does: 'Moves to the previous quick range.', active: 'Last 30 minutes', open: true },
  { keys: 'Typing', press: '24', does: 'Filters the quick ranges; a window such as 15m or 3 hours is offered even when it is not in the list.', active: 'Last 24 hours', open: true },
  { keys: 'Enter', press: '{ArrowDown}{Enter}', does: 'Applies the quick range, closes the panel and puts focus back on the time range button.', range: 'now-3h/now', lands: 'trigger' },
  { keys: 'Escape', press: '{ArrowDown}{Escape}', does: 'Closes without applying anything; focus goes back to the time range button. Inside a dialog, the dialog stays open.', range: '', lands: 'trigger' },
];

/** `TimeRangePicker`'s From field, its text selected (`now-1h`). */
export const TRP_FIELD_KEYS: KeyRow[] = [
  { keys: 'Enter', press: 'now-6h{Enter}', does: 'Applies the range when it is valid, closes the panel and puts focus back on the time range button.', range: 'now-6h/now', lands: 'trigger' },
  { keys: 'Enter (not valid)', press: 'soon{Enter}', does: 'Applies nothing; the panel stays open and says why next to Apply.', range: '', open: true },
  { keys: 'Escape', press: 'now-6h{Escape}', does: 'Closes without applying what was typed; focus goes back to the time range button.', range: '', lands: 'trigger' },
];
