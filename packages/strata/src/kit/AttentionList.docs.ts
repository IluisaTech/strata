import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'AttentionList',
  components: ['AttentionList'],
  summary: 'What needs a person, one row each: the state, what it is, where it came from and the one action that clears it (on a home page, an environment, a cluster). A row whose action succeeds leaves the list.',
  variants: [
    { name: 'AttentionItem.secondary', use: 'A second, quieter way in ("Logs" beside "Open run"), a ghost small button before the one action.' },
    { name: 'action.variant="ghost"', use: 'A quiet action ("Open") on a row that only points somewhere.' },
    { name: 'action.primary', use: 'The one row that leads: the primary button.' },
    { name: 'showCount / noun', use: 'Off by default: the rows are the count. Opt in only where nothing else counts the rows.' },
    { name: 'unboxed (the one treatment)', use: 'A section title and ruled rows on the page, as on Home; the row rules run edge to edge like a full-bleed table and the text sits on the gutter.' },
    { name: 'action.href', use: 'The fix happens on another page.' },
    { name: 'action.onClick', use: 'The fix is one call; the row leaves when it resolves (anything but `false`).' },
    { name: 'hideTitle', use: 'Under a page heading that already names the rows (a board): the heading row is visually hidden; the section keeps its name for assistive tech.' },
    { name: 'empty', use: 'What to say when nothing needs a look; omit it to draw nothing.' },
  ],
  states: ['Several rows in different tones', 'A row acting (busy)', 'A row cleared', 'Empty'],
  do: [
    'Give each row one action that clears it, named with its verb.',
    'Order rows worst first.',
  ],
  dont: [
    'Add a dismiss; a thing leaves the list when it is fixed.',
    'Put healthy things in it.',
    'Wrap it in a bordered card; it is a list on the page, the same on Home and in every app.',
  ],
  a11y: [
    'The list is a section headed with its title and count; each row is a list item.',
    'Each row says its state in words; the action is a real button or link.',
    'A row that clears is removed without moving focus to the page start.',
  ],
};
