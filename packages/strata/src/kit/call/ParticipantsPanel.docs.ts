import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'ParticipantsPanel',
  components: ['ParticipantsPanel'],
  summary: 'The call\'s People panel: a search, the invite link, and sections for the lobby (Admit, Deny, Admit all), raised hands in order, presenters, attendees and guests. For the host, each row has a menu to mute, ask to unmute, change role, spotlight for everyone or remove.',
  variants: [
    { name: 'isHost + onAction', use: 'Row menus for the host; your own row has none.' },
    { name: 'lobby', use: 'An In the lobby section with Admit and Deny per person, and Admit all for two or more.' },
    { name: 'roles', use: 'With roles, Presenters and Attendees; without, everyone is under In the call.' },
  ],
  states: ['Everyone in the call', 'With a lobby', 'With raised hands', 'With guests', 'Host row menus', 'Search with matches', 'Search with no matches'],
  do: [
    'Pass `hand` as the place in line so Raised hands is ordered.',
    'Show the lobby count on the People control so the host sees someone waiting.',
    'Confirm Remove from meeting in the app when the meeting needs it.',
  ],
  dont: [
    'Give attendees the host\'s menu.',
    'Admit people automatically from the panel; the host chooses.',
    'Unmute someone for them; ask instead.',
  ],
  a11y: [
    'A complementary landmark named "People"; each section is named by its heading with its count.',
    'Admit, Deny and the row menus are named for the person ("Admit Lee Wong", "Actions for Sam Okafor").',
    'Raised hand and muted are said in words in each row, not only drawn.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
