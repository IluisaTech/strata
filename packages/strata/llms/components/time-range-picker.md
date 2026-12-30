# TimeRangePicker

> The time window of logs, metrics, traces or analytics: quick ranges, now-6h or exact instants, the zone and auto-refresh.

Import: `import { TimeRangePicker, resolveRange, shiftRange, zoomOut } from '@iluisa/strata/kit/datetime';` · Core component. · Category: Forms.

## When to use it
- Every time window over minutes to days: logs, metrics, traces, analytics, audit.
- Import it from @iluisa/strata/kit/datetime. Keep the value as given in the URL, and call resolveRange each time you fetch.
- Use variant="windows" for a small view with a fixed set of windows.
- The kit binds no keyboard shortcuts. To give people t then an arrow, bind them in your app to shiftRange and zoomOut and show them with Kbd.

## Use something else when
- For a period of whole days in a form. → `DateRangeInput` ([card](date-range-input.md))
- For a single moment. → `DateInput` ([card](date-input.md))

## It replaces
- a Select of "Last hour" … "Last 7 days": it cannot take exact instants, name the zone or refresh; TimeRangePicker does all three and keeps relative ranges relative.

## Variants
- `value / onChange`: `{ from: 'now-1h', to: 'now' }`. Each end is relative (`now-15m`, `now/d`, `now-1d/d`, `now/d+8h`; `m` minute, `M` month) or an ISO instant, and stays as given, so a relative range in a URL is read again each time.
- `resolveRange(value, { zone, now })`: The instants at fetch time: `{ start, end, live, words }`, both ends zoned ISO strings. Call it whenever you query, never once at mount.
- `zone / onZoneChange`: `'browser'` (the default, always named: "Browser time (Europe/Madrid)"), `'UTC'`, or an IANA id. With `onZoneChange` the panel offers Browser, UTC and another zone. `now/d` and the other rounded ends count in this zone.
- `quickRanges`: `'observability'` (Last 5 minutes … Last 30 days, Today so far, Yesterday, This week so far, Previous week, This month so far) or your own `{ label, from, to }` list.
- `refresh`: `{ value: '30s', options, onChange, onRefreshNow }`: an "Auto-refresh" menu and a "Refresh now" button. Ticks pause while the panel is open and while the tab is hidden.
- `step`: Earlier and Later move by half the span (Later stops at now); Zoom out doubles it, and keeps `now-1h` relative as `now-2h`.
- `maxSpan / minFrom / allowFuture`: What the backend keeps: `{ days: 30 }`, `'now-90d'`. A longer quick range is disabled with the reason; an exact range ending in the future needs `allowFuture`.
- `variant="windows"`: `value="24h" options={['1h', '24h', '7d']}`: a fixed set of windows for a small view; a segmented control for four or fewer, a list above that.

## States
- closed (the window and the zone)
- open (quick ranges, From and To, a month, recent ranges, zone, Apply)
- typed text that is not a time (Apply disabled, the reason beside it)
- an ambiguous date such as 03/04 (refused with both readings)
- across a clock change (both offsets shown)
- refresh paused (panel open or tab hidden)
- disabled

## Do
- Use it for every time window over minutes to days: logs, metrics, traces, analytics, audit.
- Keep the value as given in the URL and resolve it with `resolveRange` at fetch time.
- Bind the app's own shortcuts (such as `t` then Left arrow) to `shiftRange` and `zoomOut` if you want them; the kit binds none.

## Don't
- Use it for a period of whole days in a form; that is `DateRangeInput`.
- Turn a relative range into instants before storing it; it then stops moving.
- Show a time without its zone.

## Accessibility
- Closed: one button whose name starts with the words and zone it shows ("Last 1 hour UTC"; the browser zone adds ", browser time") and whose description is "Time range"; Earlier, Later, Zoom out and Refresh now are icon buttons with tooltips; auto-refresh is a menu button "Auto-refresh: every 30s".
- Open: the kit's non-modal `Popover` "Time range" (layer stack: Escape closes only it). Focus opens in the filter box, a `combobox` that drives the quick-range `listbox` by `aria-activedescendant`; the applied range is `aria-selected`, one over the limits is `aria-disabled` and described by its reason.
- From and To are text fields described by the grammar hint and by the instant they resolve to ("From: 2 Nov 2026, 13:05 Europe/Madrid"), announced politely as it changes. The exact fields under them are minute-level `DateInput`s; the month is `Calendar`'s grid in range mode.
- Apply is disabled while a field is not a time or the range breaks a limit, and is described by the reason, which is shown beside it.
- Quick ranges: Down arrow. Moves to the next quick range; focus stays in the filter box.
- Quick ranges: Up arrow. Moves to the previous quick range.
- Quick ranges: Typing. Filters the quick ranges; a window such as 15m or 3 hours is offered even when it is not in the list.
- Quick ranges: Enter. Applies the quick range, closes the panel and puts focus back on the time range button.
- Quick ranges: Escape. Closes without applying anything; focus goes back to the time range button. Inside a dialog, the dialog stays open.
- From and To: Enter. Applies the range when it is valid, closes the panel and puts focus back on the time range button.
- From and To: Enter (not valid). Applies nothing; the panel stays open and says why next to Apply.
- From and To: Escape. Closes without applying what was typed; focus goes back to the time range button.
- Popover: Escape. Closes the calendar without picking; focus goes back to the calendar button. Inside a dialog, the dialog stays open.

## Functions
- `resolveRange(range: TimeRange, opts?: ResolveOptions & { quickRanges?: QuickRange[]; }): ResolvedRange | null`: A stored range as instants in a zone, or null when an end does not parse. Relative ends are read against `now` each call, so call it at fetch time.
- `shiftRange(range: TimeRange, dir: 1 | -1, opts?: ResolveOptions & { allowFuture?: boolean; }): TimeRange | null`: The range moved by half its span, earlier (`-1`) or later (`1`), as instants; a later step stops at now unless `allowFuture`.
- `zoomOut(range: TimeRange, opts?: ResolveOptions & { allowFuture?: boolean; }): TimeRange | null`: The range twice as long around its middle; `now-1h`…`now` stays relative as `now-2h`…`now`.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| TimeRangePicker | `value` (required) | `string \| TimeRange` |  | The range: each end is relative grammar (`now-1h`, `now/d`) or an ISO instant; kept as given. The window: `'15m'`, `'1h'`, `'24h'`, `'7d'`. |
| TimeRangePicker | `onChange` (required) | `((range: TimeRange) => void) \| ((value: string) => void)` |  | Called with the applied range. Relative ends stay relative. |
| TimeRangePicker | `variant` | `'full' \| 'windows'` |  | `'full'` (the default) is the trigger with quick ranges, From and To; `variant="windows"` is the compact fixed set of windows. The compact form: a fixed set of windows ending now, for small views. |
| TimeRangePicker | `className` | `string` |  |  |

## Example

The code the site runs on its TimeRangePicker page (`#/time-range-picker`), which has 3 more.

```tsx
import { useState } from 'react';
import { TimeRangePicker, type TimeRange, type TimeZoneChoice } from '@iluisa/strata/kit/datetime';

export default function StepAndRefresh() {
  const [range, setRange] = useState<TimeRange>({ from: 'now-1h', to: 'now' });
  const [zone, setZone] = useState<TimeZoneChoice>('UTC');
  const [every, setEvery] = useState('off');
  return (
    <TimeRangePicker
      value={range}
      onChange={setRange}
      zone={zone}
      onZoneChange={setZone}
      quickRanges="observability"
      step
      maxSpan={{ days: 30 }}
      minFrom="now-90d"
      refresh={{ value: every, onChange: setEvery, onRefreshNow: () => {} }}
    />
  );
}
```
