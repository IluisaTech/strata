import type { ComponentDoc } from '../docs/types';
import { POPOVER_KEYS, TRP_FIELD_KEYS, TRP_QUICK_KEYS, keyLines } from './keyboard';

/** The keyboard tables (data; `keyboard.test.tsx` walks them). */
export const keyboard = { quick: TRP_QUICK_KEYS, field: TRP_FIELD_KEYS };

export const doc: ComponentDoc = {
  entry: 'TimeRangePicker',
  components: ['TimeRangePicker', 'resolveRange', 'shiftRange', 'zoomOut'],
  summary: 'The time window of logs, metrics, traces or analytics: quick ranges, now-6h or exact instants, the zone and auto-refresh. From `@iluisa/strata/kit/datetime`; `resolveRange` turns the value into instants.',
  variants: [
    { name: 'value / onChange', use: '`{ from: \'now-1h\', to: \'now\' }`. Each end is relative (`now-15m`, `now/d`, `now-1d/d`, `now/d+8h`; `m` minute, `M` month) or an ISO instant, and stays as given, so a relative range in a URL is read again each time.' },
    { name: 'resolveRange(value, { zone, now })', use: 'The instants at fetch time: `{ start, end, live, words }`, both ends zoned ISO strings. Call it whenever you query, never once at mount.' },
    { name: 'zone / onZoneChange', use: '`\'browser\'` (the default, always named: "Browser time (Europe/Madrid)"), `\'UTC\'`, or an IANA id. With `onZoneChange` the panel offers Browser, UTC and another zone. `now/d` and the other rounded ends count in this zone.' },
    { name: 'quickRanges', use: '`\'observability\'` (Last 5 minutes … Last 30 days, Today so far, Yesterday, This week so far, Previous week, This month so far) or your own `{ label, from, to }` list.' },
    { name: 'refresh', use: '`{ value: \'30s\', options, onChange, onRefreshNow }`: an "Auto-refresh" menu and a "Refresh now" button. Ticks pause while the panel is open and while the tab is hidden.' },
    { name: 'step', use: 'Earlier and Later move by half the span (Later stops at now); Zoom out doubles it, and keeps `now-1h` relative as `now-2h`.' },
    { name: 'maxSpan / minFrom / allowFuture', use: 'What the backend keeps: `{ days: 30 }`, `\'now-90d\'`. A longer quick range is disabled with the reason; an exact range ending in the future needs `allowFuture`.' },
    { name: 'variant="windows"', use: '`value="24h" options={[\'1h\', \'24h\', \'7d\']}`: a fixed set of windows for a small view; a segmented control for four or fewer, a list above that.' },
  ],
  states: ['closed (the window and the zone)', 'open (quick ranges, From and To, a month, recent ranges, zone, Apply)', 'typed text that is not a time (Apply disabled, the reason beside it)', 'an ambiguous date such as 03/04 (refused with both readings)', 'across a clock change (both offsets shown)', 'refresh paused (panel open or tab hidden)', 'disabled'],
  do: [
    'Use it for every time window over minutes to days: logs, metrics, traces, analytics, audit.',
    'Keep the value as given in the URL and resolve it with `resolveRange` at fetch time.',
    'Bind the app\'s own shortcuts (such as `t` then Left arrow) to `shiftRange` and `zoomOut` if you want them; the kit binds none.',
  ],
  dont: [
    'Use it for a period of whole days in a form; that is `DateRangeInput`.',
    'Turn a relative range into instants before storing it; it then stops moving.',
    'Show a time without its zone.',
  ],
  a11y: [
    'Closed: one button whose name starts with the words and zone it shows ("Last 1 hour UTC"; the browser zone adds ", browser time") and whose description is "Time range"; Earlier, Later, Zoom out and Refresh now are icon buttons with tooltips; auto-refresh is a menu button "Auto-refresh: every 30s".',
    'Open: the kit\'s non-modal `Popover` "Time range" (layer stack: Escape closes only it). Focus opens in the filter box, a `combobox` that drives the quick-range `listbox` by `aria-activedescendant`; the applied range is `aria-selected`, one over the limits is `aria-disabled` and described by its reason.',
    'From and To are text fields described by the grammar hint and by the instant they resolve to ("From: 2 Nov 2026, 13:05 Europe/Madrid"), announced politely as it changes. The exact fields under them are minute-level `DateInput`s; the month is `Calendar`\'s grid in range mode.',
    'Apply is disabled while a field is not a time or the range breaks a limit, and is described by the reason, which is shown beside it.',
    ...keyLines(TRP_QUICK_KEYS, 'Quick ranges'),
    ...keyLines(TRP_FIELD_KEYS, 'From and To'),
    ...keyLines(POPOVER_KEYS.filter((r) => r.keys === 'Escape'), 'Popover'),
  ],
  guards: ['TimeRangePicker.test.tsx', 'keyboard.test.tsx', 'datetime.guards.test.tsx', 'timezones.test.ts'],
};
