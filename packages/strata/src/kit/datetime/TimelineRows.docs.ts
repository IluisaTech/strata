import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'TimelineRows',
  components: ['TimelineRows'],
  summary: 'A timeline (Gantt) of dated items: a name column, a bar over a day grid from each item\'s start to its end, week labels and a line at today. From `@iluisa/strata/kit/datetime`; dates are calendar dates (`YYYY-MM-DD`), never shifted by zone.',
  variants: [
    { name: 'from / days', use: 'The first day and how many are shown (default 56, eight weeks). Pass the `from` you want the weeks to start on.' },
    { name: 'onRowOpen', use: 'Names become buttons that open the item.' },
    { name: 'tone / done', use: 'The bar\'s tone token; a done item is quiet whatever its tone.' },
    { name: 'prefix', use: 'A quiet key before the name ("ENG-42").' },
    { name: 'timelineLayout', use: 'The same placement as data: `unscheduled` (no dates) and `outside` (wholly out of range) for your own tray or count.' },
  ],
  states: ['bars in range', 'a bar that began before the range or runs past it (cut edge, said in words)', 'a one-date item (a one-day bar)', 'a short bar (dates beside it)', 'done', 'today in range (a line)', 'empty ("Nothing is scheduled in these weeks.")'],
  do: [
    'Draw a tray of unscheduled items from `timelineLayout` beside it, so nothing silently disappears.',
    'Edit dates where the item is edited; the timeline is for reading the plan.',
    'Start `from` on the week start your readers use.',
  ],
  dont: [
    'Use it for hours in a day; EventCalendar draws time of day.',
    'Shift calendar dates through a time zone; a due date is the same day everywhere.',
  ],
  a11y: [
    'The timeline is a `region` named by `label`; the week labels and today line are hidden.',
    'Each bar reads its name and dates ("Ship the importer, Dec 1 – Dec 18"), plus "started before this range" or "runs past this range" when cut.',
    'With `onRowOpen` each name is a button in reading order.',
  ],
  guards: ['schedule.test.ts', 'schedule.components.test.tsx'],
};
