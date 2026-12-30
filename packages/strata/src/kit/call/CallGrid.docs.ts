import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'CallGrid',
  components: ['CallGrid'],
  summary: 'The call\'s stage: everyone in an even grid, or, while someone shares a screen, the share above a filmstrip of people. Tiles keep 16:9 at the largest size the stage allows (the column count is measured, so six people fill a wide stage 3×2). Past a page of tiles the last cell says "+N" and pages on; pinning puts one person on the stage, and spotlighted people come first.',
  variants: [
    { name: 'layout="grid"', use: 'The default: 1, 2, 3 or 4 columns by how many are in the call.' },
    { name: 'layout="gallery"', use: 'Large gallery: up to 49 tiles a page.' },
    { name: 'spotlightIds', use: 'Spotlighted for everyone: first in the grid and the strip, with a Spotlight tag.' },
    { name: 'layout="speaker"', use: 'The speaker (or the pinned person) on the stage and everyone else in the strip.' },
    { name: 'screen', use: 'A share on the stage and the people in the strip; your own share shows a small preview and Stop sharing instead of a hall of mirrors.' },
    { name: 'waiting', use: 'Alone in the call: your tile beside a line such as "Waiting for others" with Copy link.' },
  ],
  states: ['Alone (waiting)', 'Two people', 'Many, with a "+N" tile and a pager', 'Screen share with a filmstrip', 'Your own share', 'Pinned', 'Spotlighted', 'Large gallery (up to 49 a page)', 'Reconnecting (the tiles dim under a status line)'],
  do: [
    'Order by your own rule and pass `speakerId`; the grid keeps the pinned person first and the speaker on the first page.',
    'Keep `pageSize` at 9 or 16 so tiles stay big enough to read a face; use the large gallery for big meetings.',
    'Pass `onStopShare` with a local share so the stage offers Stop sharing.',
  ],
  dont: [
    'Show your own share full size to yourself.',
    'Reflow the grid every time someone speaks; only the strip and the stage follow the speaker.',
    'Put more than one stage tile on the page.',
  ],
  a11y: [
    'A region named by `label` ("Huddle in #infra"); the filmstrip is a list named "Everyone else".',
    'The "+N" tile is a button that moves to the next page; the pager says where you are ("1 of 3") politely.',
    'Reconnecting is a polite status, not only a dimmed picture.',
  ],
  guards: ['call/call.test.tsx'],
};
