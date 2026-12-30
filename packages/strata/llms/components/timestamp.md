# Timestamp

> When something happened: "3 min ago", with the exact time and zone on hover and focus.

Import: `import { Timestamp } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- Any time a person reads: a run finished, a key was made, a page was edited.
- Use format="date" or "datetime" where the exact day matters more than how long ago.
- Use format="elapsed" with since for a duration that is still running.

## Use something else when
- For a date a person enters. → `Input` ([card](input.md))

## It replaces
- `<span title={exact}>`{ago}`</span>`: a title is not reachable by keyboard or touch; Timestamp shows the exact time on focus too.
- `<time>` built by hand: Timestamp writes the machine-readable dateTime and keeps the text current.

## Variants
- `Timestamp format="relative"`: Default. Recent things in a list or a feed: "just now", "3 minutes ago", then "on 19 Oct" after `threshold` days.
- `Timestamp format="date"`: A day that matters as a day: a release date, an expiry. A calendar date (`YYYY-MM-DD`) is never moved by a zone.
- `Timestamp format="datetime" seconds`: An audit row or a log line, where the exact time is the fact.
- `Timestamp format="elapsed" since`: How long a run took ("4m 12s"); while `value` is empty it ticks every second.
- `Timestamp zone`: Writes the instant in a named zone ("UTC") and names it; unset, the viewer's zone.
- `Timestamp locale`: The words and the date order of a locale; unset, the viewer's.

## States
- Relative (updating)
- Relative past the threshold (a date)
- Absolute
- Elapsed (running, ticking)
- Elapsed (finished)
- Empty or invalid ("—")
- Inside a link (no own Tab stop; the exact time describes the link)

## Do
- Use relative time where recency is the point, and an absolute date where the date is.
- Pass the server's instant as it came (ISO with its offset, or epoch milliseconds).
- Name the zone with `zone` when the reader compares times across places.

## Don't
- Format dates by hand next to a `Timestamp`; one page, one notation.
- Put a timestamp in a live region; it changes on its own.
- Shift a calendar date by a zone; a due date is a day.

## Accessibility
- It is a `<time>` with a machine-readable `dateTime` (UTC with its offset, `…Z`), so the value is exact whatever the text says.
- The exact instant ("Mon 2 Nov 2026, 14:05:07 CET (Europe/Madrid) · 13:05:07 UTC") shows on hover and on keyboard focus, and Escape closes it; it is a Tab stop for that reason.
- Inside a link or a button it is not a second Tab stop: the exact instant joins that control's description.
- It is never a live region: an updating text is not announced.
- All timestamps on a page share one clock per cadence (10 s under a minute, 60 s under an hour, then none), and one re-renders only when its own text changes.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Timestamp | `value` (required) | `DateInput` |  | The instant: an ISO string, epoch milliseconds, a `Date`; or a calendar date `YYYY-MM-DD`. For `elapsed`, the end (empty while still running). |
| Timestamp | `format` | `'time' \| 'date' \| 'elapsed' \| 'relative' \| 'datetime'` | `'relative'` | `relative` (default): "3 minutes ago", then "on 19 Oct" past `threshold` days. `date`, `datetime`, `time`: absolute. `elapsed`: from `since` to `value` (or now). |
| Timestamp | `since` | `DateInput` |  | `elapsed`: when it started. |
| Timestamp | `seconds` | `boolean` | `false` | Show seconds in `datetime` and `time`. Default `false`. |
| Timestamp | `zone` | `string` |  | An IANA zone to write the instant in ("UTC", "Europe/Madrid"). Default: the viewer's zone. Named in the text when given. |
| Timestamp | `locale` | `string` |  | A BCP 47 locale for the words and the date order. Default: the viewer's. |
| Timestamp | `threshold` | `number` | `30` | `relative`: after this many days the text is the date ("on 19 Oct"). Default 30. |
| Timestamp | `now` | `number` |  | Fixes "now" (tests, a snapshot of a past page). Unset, the shared clock is used. |
| Timestamp | `className` | `string` | `''` |  |

## Example

The code the site runs on its Timestamp page (`#/timestamp`), which has 1 more.

```tsx
import { KeyValue, KeyValues, Timestamp } from '@iluisa/strata/kit';

export default function RelativeAndExact() {
  return (
    <KeyValues>
      <KeyValue label="Finished"><Timestamp value="2026-06-15T10:27:00Z" /></KeyValue>
      <KeyValue label="Created"><Timestamp value="2026-05-02" format="date" /></KeyValue>
      <KeyValue label="Rotated"><Timestamp value="2026-06-14T21:04:09Z" format="datetime" seconds zone="UTC" /></KeyValue>
    </KeyValues>
  );
}
```
