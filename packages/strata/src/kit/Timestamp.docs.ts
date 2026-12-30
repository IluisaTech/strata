import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Timestamp',
  components: ['Timestamp'],
  summary: 'When something happened: "3 minutes ago", "2 Nov 2026", or how long it ran, with the exact instant in its tooltip on hover and on keyboard focus.',
  variants: [
    { name: 'Timestamp format="relative"', use: 'Default. Recent things in a list or a feed: "just now", "3 minutes ago", then "on 19 Oct" after `threshold` days.' },
    { name: 'Timestamp format="date"', use: 'A day that matters as a day: a release date, an expiry. A calendar date (`YYYY-MM-DD`) is never moved by a zone.' },
    { name: 'Timestamp format="datetime" seconds', use: 'An audit row or a log line, where the exact time is the fact.' },
    { name: 'Timestamp format="elapsed" since', use: 'How long a run took ("4m 12s"); while `value` is empty it ticks every second.' },
    { name: 'Timestamp zone', use: 'Writes the instant in a named zone ("UTC") and names it; unset, the viewer\'s zone.' },
    { name: 'Timestamp locale', use: 'The words and the date order of a locale; unset, the viewer\'s.' },
  ],
  states: ['Relative (updating)', 'Relative past the threshold (a date)', 'Absolute', 'Elapsed (running, ticking)', 'Elapsed (finished)', 'Empty or invalid ("—")', 'Inside a link (no own Tab stop; the exact time describes the link)'],
  do: [
    'Use relative time where recency is the point, and an absolute date where the date is.',
    'Pass the server\'s instant as it came (ISO with its offset, or epoch milliseconds).',
    'Name the zone with `zone` when the reader compares times across places.',
  ],
  dont: [
    'Format dates by hand next to a `Timestamp`; one page, one notation.',
    'Put a timestamp in a live region; it changes on its own.',
    'Shift a calendar date by a zone; a due date is a day.',
  ],
  a11y: [
    'It is a `<time>` with a machine-readable `dateTime` (UTC with its offset, `…Z`), so the value is exact whatever the text says.',
    'The exact instant ("Mon 2 Nov 2026, 14:05:07 CET (Europe/Madrid) · 13:05:07 UTC") shows on hover and on keyboard focus, and Escape closes it; it is a Tab stop for that reason.',
    'Inside a link or a button it is not a second Tab stop: the exact instant joins that control\'s description.',
    'It is never a live region: an updating text is not announced.',
    'All timestamps on a page share one clock per cadence (10 s under a minute, 60 s under an hour, then none), and one re-renders only when its own text changes.',
  ],
  guards: ['Timestamp.test.tsx'],
};

/** The keyboard map the contract test walks. */
export const keyboard = [
  { keys: 'tab', does: 'Focuses the timestamp and shows the exact instant (a timestamp inside a link or button is not a stop).' },
  { keys: 'esc', does: 'Closes the exact instant.' },
];
