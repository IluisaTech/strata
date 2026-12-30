import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'TimeZoneSelect',
  components: ['TimeZoneSelect'],
  summary: 'An IANA time zone picked by city, id or offset. From `@iluisa/strata/kit/datetime`; the kit\'s `SearchSelect` over the runtime\'s zones.',
  variants: [
    { name: 'value', use: 'An IANA id (`\'Europe/Madrid\'`). A legacy alias (`\'Asia/Calcutta\'`) shows as its current id; an unknown one shows as stored and is marked invalid.' },
  ],
  states: ['empty', 'chosen ("Madrid (GMT+1)", without the id or "your zone", so it fits a form column)', 'open (the viewer\'s zone and UTC first, then by offset)', 'no match', 'unknown stored zone', 'disabled'],
  do: [
    'Use it for every zone field, beside `TimeInput` or `DateInput granularity="minute"`.',
    'Store the id it returns; offsets change with the season.',
  ],
  dont: [
    'Ask for a zone as free text.',
    'Store an offset ("GMT+1") as a zone.',
  ],
  a11y: [
    '`SearchSelect`\'s contract (the APG combobox): Enter or Down opens, typing filters, Up and Down move, Enter picks, Escape closes.',
    'Each option reads "Madrid (GMT+1)" with the id; the viewer\'s zone says ", your zone". Offsets are today\'s, and the control is described as such.',
    'Search matches the city, the id, or the offset ("+1", "GMT+5:30", "UTC-3").',
  ],
  guards: ['TimeZoneSelect.test.tsx'],
};
