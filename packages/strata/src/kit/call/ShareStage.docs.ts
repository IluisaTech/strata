import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'ShareStage',
  components: ['ShareStage'],
  summary: 'The presenter layout: what is shared fills the stage, with everyone else in a filmstrip (a right rail from 1100px of stage width, a bottom strip below). It shows a shared screen, or a live Iluisa file whose real editor the app mounts in `content`, with follow, edit and access controls in the bar.',
  variants: [
    { name: 'screen', use: 'A shared screen, drawn whole. "Sam is presenting"; your own share says "You\'re presenting" with Stop sharing and a small preview.' },
    { name: 'content + file', use: 'A live file: the bar names it ("Q3 plan · Doc · Shared by Sam"). Viewers follow or look around; the presenter lets others edit, sees who cannot open it, and stops sharing.' },
    { name: 'pinnedId', use: 'A person on the stage instead; the share becomes the first filmstrip slot, a button that swaps back. A live file stays mounted while hidden.' },
  ],
  states: ['Someone else presenting a screen', 'You presenting a screen', 'Live file, viewer following', 'Live file, viewer looking around (Back to Sam)', 'Live file, presenter with Let others edit', 'Presenter with people who cannot open the file', 'A person pinned over the share', 'Rail at 1100px and wider, strip below', 'More people than the strip holds (+N)'],
  do: [
    'Mount the real editor in `content` for a live file, one per viewer, and sync the follow position yourself.',
    'Keep the share mounted while a person is pinned; the stage hides it, so the editor keeps its place.',
    'Pass `noAccessCount` and `onShareWithThem` so the presenter can fix access without leaving the call.',
  ],
  dont: [
    'Stream a picture of a file that everyone could open live.',
    'Show your own screen full size to yourself.',
    'Hide the follow control; a viewer must always find the way back to the presenter.',
  ],
  a11y: [
    'A region named by `label`; the filmstrip is a list named "Everyone in the call".',
    'Following, Stop following, Back to Sam, Let others edit and Stop sharing are named buttons and a switch, in the bar\'s reading order.',
    'The swap back is a button named for what it shows ("Show Q3 plan", "Show Sam\'s screen").',
  ],
  guards: ['call/call.test.tsx', 'call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
