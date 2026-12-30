# TimelineRows

> A timeline of dated items: a name column, a bar from start to end over the weeks, today marked.

Import: `import { TimelineRows } from '@iluisa/strata/kit/datetime';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- A plan over weeks: tasks with start and due dates, releases, migrations.
- Import it from @iluisa/strata/kit/datetime; dates are calendar dates (YYYY-MM-DD), never shifted by zone.
- Use timelineLayout for the unscheduled items and draw them in a tray beside it.

## Use something else when
- For times within a day. → `EventCalendar` ([card](event-calendar.md))
- When order matters more than dates; a table reads faster. → `DataTable` ([card](data-table.md))

## It replaces
- a Gantt library: it brings drag editing, dependencies and its own theme you mostly do not need; TimelineRows reads the plan on the tokens and says cut edges in words.

## Variants
- `from / days`: The first day and how many are shown (default 56, eight weeks). Pass the `from` you want the weeks to start on.
- `onRowOpen`: Names become buttons that open the item.
- `tone / done`: The bar's tone token; a done item is quiet whatever its tone.
- `prefix`: A quiet key before the name ("ENG-42").
- `timelineLayout`: The same placement as data: `unscheduled` (no dates) and `outside` (wholly out of range) for your own tray or count.

## States
- bars in range
- a bar that began before the range or runs past it (cut edge, said in words)
- a one-date item (a one-day bar)
- a short bar (dates beside it)
- done
- today in range (a line)
- empty ("Nothing is scheduled in these weeks.")

## Do
- Draw a tray of unscheduled items from `timelineLayout` beside it, so nothing silently disappears.
- Edit dates where the item is edited; the timeline is for reading the plan.
- Start `from` on the week start your readers use.

## Don't
- Use it for hours in a day; EventCalendar draws time of day.
- Shift calendar dates through a time zone; a due date is the same day everywhere.

## Accessibility
- The timeline is a `region` named by `label`; the week labels and today line are hidden.
- Each bar reads its name and dates ("Ship the importer, Dec 1 – Dec 18"), plus "started before this range" or "runs past this range" when cut.
- With `onRowOpen` each name is a button in reading order.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| TimelineRows | `label` (required) | `string` |  | The timeline's accessible name. |
| TimelineRows | `rows` (required) | `readonly T[]` |  |  |
| TimelineRows | `from` (required) | `string` |  | The first day shown (`YYYY-MM-DD`). |
| TimelineRows | `days` | `number` | `56` | How many days are shown. Default 56 (eight weeks). |
| TimelineRows | `today` | `string` |  | Today (`YYYY-MM-DD`), marked with a line when it is in range. |
| TimelineRows | `onRowOpen` | `((row: T) => void)` |  | A row's name was clicked. Absent, names are text. |
| TimelineRows | `nameHeader` | `ReactNode` |  | The name column's heading. Default "{n} scheduled". |
| TimelineRows | `emptyText` | `string` | `'Nothing is scheduled in these weeks.'` | Said when no row falls in the range. Default "Nothing is scheduled in these weeks." |
| TimelineRows | `className` | `string` | `''` |  |

## Example

The code the site runs on its TimelineRows page (`#/timeline-rows`).

```tsx
import { useState } from 'react';
import { TimelineRows, type TimelineRow } from '@iluisa/strata/kit/datetime';

const ROWS: TimelineRow[] = [
  { id: '1', prefix: 'ENG-12', label: 'Migrate billing', start: '2026-11-09', end: '2026-12-03', done: true },
  { id: '2', prefix: 'ENG-18', label: 'Ship the importer', start: '2026-12-01', end: '2026-12-18' },
  { id: '3', prefix: 'ENG-21', label: 'Fix login on Safari', end: '2026-12-04', tone: 'danger' },
  { id: '4', prefix: 'ENG-24', label: 'Custom domains', start: '2026-12-14', end: '2027-02-12', tone: 'info' },
];

export default function APlan() {
  const [open, setOpen] = useState('');
  return (
    <div className="space-y-2">
      <TimelineRows label="Plan" rows={ROWS} from="2026-11-30" days={56} today="2026-12-02" onRowOpen={(r) => setOpen(r.label)} />
      <p className="text-sm text-ink-muted" aria-live="polite">{open && `Opened ${open}`}</p>
    </div>
  );
}
```
