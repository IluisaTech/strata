import type { ComponentDoc } from '../docs/types';
import { TIME_KEYS, keyLines } from './keyboard';

/** The keyboard table (data; `keyboard.test.tsx` walks it). */
export const keyboard = TIME_KEYS;

export const doc: ComponentDoc = {
  entry: 'TimeInput',
  components: ['TimeInput'],
  summary: 'A wall-clock time such as 02:00, typed by segment. From `@iluisa/strata/kit/datetime`; values are `HH:mm` strings with no zone: pair it with `TimeZoneSelect`.',
  variants: [
    { name: 'value / defaultValue', use: '`\'02:00\'`, 24-hour, whatever the display; `onChange` gets the same, or `\'\'`, never a partial time.' },
    { name: 'granularity', use: '`minute` (default), `second` (`HH:mm:ss`), or `hour`.' },
    { name: 'hourCycle', use: '12 or 24; defaults to the locale\'s. In 12-hour locales an AM/PM segment follows.' },
    { name: 'minValue / maxValue', use: 'Times outside are kept and marked ("Pick a time at or after 9:00 AM").' },
  ],
  states: ['empty', 'filled', 'partial ("Enter a whole time" once focus leaves)', 'invalid', 'read only', 'disabled'],
  do: [
    'Pair it with `TimeZoneSelect`, and say the next run in the viewer\'s zone with `nextOccurrence(time, zone)`.',
    'Keep the value a string end to end.',
  ],
  dont: [
    'Use a native time input.',
    'Store a schedule time without its zone.',
  ],
  a11y: [
    'A `group` named by the `Field` label; hour, minute (second) and AM/PM are `spinbutton`s. No popover: typing is faster than a clock face.',
    ...keyLines(TIME_KEYS, 'Field'),
    'DST is the zone\'s: `nextOccurrence` places a 02:30 that a clock change skips at 03:30, and a repeated 02:30 at the first one.',
  ],
  guards: ['TimeInput.test.tsx', 'keyboard.test.tsx', 'timezones.test.ts'],
};
