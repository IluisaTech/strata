import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'StageLanes',
  components: ['StageLanes', 'StageCard'],
  summary: 'An environment\'s things in lanes by stage (Build · Deploy · Serve, or Dev · Staging · Production), worst first inside each lane. `StageCard` is one thing in a lane: its name, its status and a meta line; a link or a selectable button. `worstFirst()` is the ordering on its own.',
  variants: [
    { name: 'lanes', use: 'Two to four lanes; the page names them in its own place words.' },
    { name: 'keepEmpty', use: 'Draw a lane with nothing in it, with `empty` as its line, when the stage itself matters.' },
    { name: 'StageCard href', use: 'The card opens the thing\'s page.' },
    { name: 'StageCard onSelect + selected', use: 'The card fills a readout beside the lanes.' },
  ],
  states: ['Lanes with cards in every tone', 'An empty lane hidden', 'An empty lane kept with its line', 'A selected card', 'One column at 390 px'],
  do: [
    'Order each lane worst first; the failing thing is the first one read.',
    'Use the kit\'s status words (`statusOf`) on the cards.',
  ],
  dont: [
    'Use more than four lanes; a fifth stage is a filter, not a lane.',
    'Colour a lane; the cards carry the state.',
  ],
  a11y: [
    'The lanes are a group named by `label`; each lane is a section headed with its name and count.',
    'A selectable card is a button with `aria-pressed`; a linked card is a link.',
    'Each card says its state in words, never by colour alone.',
  ],
};
