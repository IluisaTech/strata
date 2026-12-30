import type { ComponentDoc } from '../docs/types';
import { CALENDAR_KEYS, POPOVER_KEYS, PRESET_KEYS, RANGE_FIELD_KEYS, RANGE_GRID_KEYS, keyLines } from './keyboard';

/** The keyboard tables (data; `keyboard.test.tsx` walks them). The grid's movement keys are `Calendar`'s. */
export const keyboard = { field: RANGE_FIELD_KEYS, presets: PRESET_KEYS, grid: RANGE_GRID_KEYS, moves: CALENDAR_KEYS.filter((r) => !r.picks) };

export const doc: ComponentDoc = {
  entry: 'DateRangeInput',
  components: ['DateRangeInput'],
  summary: 'A from–to period, typed as two dates in one field or picked from presets and two months in a popover. From `@iluisa/strata/kit/datetime`; values are `{ start, end }` ISO dates, the end inclusive.',
  variants: [
    { name: 'value / defaultValue', use: '`{ start: \'YYYY-MM-DD\', end: \'YYYY-MM-DD\' }`; a side not set is `\'\'`. `onChange` gets the same shape, never a partial date.' },
    { name: 'presets', use: '`\'past\'` (Today, Yesterday, Last 7 days, Last 30 days, This month, Last month, This quarter, Year to date), `\'future\'` (Today, Tomorrow, Next 7 days, Next 30 days, End of month), or your own `{ label, range }` list.' },
    { name: 'maxSpan', use: '`{ days: 366 }`: longer presets are disabled with the reason, and while picking, days too far from the first pick cannot end the period.' },
    { name: 'allowOpenEnd', use: 'An empty end is allowed (an open-ended period); the end is read as "end (optional)".' },
    { name: 'minValue / maxValue / isDateUnavailable', use: 'As `DateInput`; a period that breaks one is kept and the field says why.' },
    { name: 'name', use: 'Submits the period as an ISO 8601 interval: `YYYY-MM-DD/YYYY-MM-DD` (start/end), or `YYYY-MM-DD/..` when open.' },
  ],
  states: ['empty', 'start only', 'whole period', 'end before start ("End is before start")', 'too long ("Pick at most N days")', 'popover open (presets and two months; the pending span drawn, the committed one selected)', 'read only', 'disabled'],
  do: [
    'Use it wherever a form asks for a from and a to; it stops an end before the start and offers the common periods.',
    'Convert to instants with `toInterval(range, zone)` when you query: the end becomes the next day\'s midnight, across a clock change.',
    'Pick presets that match the screen: `past` for reports and logs, `future` for schedules.',
  ],
  dont: [
    'Put two `DateInput`s side by side for a period.',
    'Swap or clamp what someone typed; the field says what is wrong.',
    'Use it for a time window of minutes or hours; that is `TimeRangePicker`.',
  ],
  a11y: [
    'One `group` named by the label holds two segment groups, "<label> start" and "<label> end"; Left and Right cross between them, and typing a whole start goes on into the end.',
    'The button is "Choose dates"; the popover is the kit\'s non-modal `Popover` (layer stack: Escape closes only it). Focus opens on the presets, a `listbox` with `aria-activedescendant`; the active preset is `aria-selected`, a preset that breaks a rule is `aria-disabled` and described by its reason.',
    'The grid is `Calendar`\'s (APG date grid) over two months; only the committed period is `aria-selected`, the pending span is drawn but not announced as selected.',
    ...keyLines(RANGE_FIELD_KEYS, 'Field'),
    ...keyLines(PRESET_KEYS, 'Presets'),
    ...keyLines(RANGE_GRID_KEYS, 'Grid'),
    ...keyLines(POPOVER_KEYS.filter((r) => r.keys === 'Escape'), 'Popover'),
  ],
  guards: ['DateRangeInput.test.tsx', 'keyboard.test.tsx', 'datetime.guards.test.tsx', 'timezones.test.ts'],
};
