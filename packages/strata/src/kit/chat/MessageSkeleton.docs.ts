import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'MessageSkeleton',
  components: ['MessageSkeleton'],
  summary: 'Placeholder messages the shape of real ones (an avatar circle, a name line, one or two text lines), so the timeline does not jump when the messages land.',
  variants: [
    { name: 'MessageSkeleton', use: 'The first load of a conversation, in place of the `MessageList`.' },
    { name: 'MessageSkeleton rows', use: 'Fewer rows in a thread panel or a search result (2–3).' },
  ],
  states: ['Loading (busy, announced once; the bars pulse, still under reduced motion)'],
  do: [
    'Show it only for the first load; later loads keep the messages and show progress at the edge.',
    'Match the rows to the space: four in a channel, two in a thread.',
    'Replace it with the list in one step when the messages arrive.',
  ],
  dont: [
    'Show it for a few hundred milliseconds of a fast load; a quick load can show nothing.',
    'Keep it up after a failure; show the error with a retry.',
    'Use it for a list that is not messages; that is `Skeleton`.',
  ],
  a11y: [
    'The region is `aria-busy` with one visually hidden status ("Loading messages…"); the shapes are hidden from assistive technology.',
  ],
  guards: ['chat/chat.test.tsx'],
};
