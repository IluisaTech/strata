import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'CallBar',
  components: ['CallBar'],
  summary: 'The docked call at the foot of the left column, which stays while you move around the app: where the call is and for how long, who is in it (a level meter only on whoever speaks, a hand when it is up, a connection glyph only once it has stayed poor), one line about the call\'s state with its action, and the controls.',
  variants: [
    { name: 'status="connected"', use: 'In the call; the line shows only when there is something to say.' },
    { name: 'status="connecting" / "reconnecting"', use: 'While joining, or after the network drops; the faces dim.' },
    { name: 'status="failed"', use: 'The call server cannot be reached; the facts and Try again.' },
    { name: 'status="ended"', use: 'The call ended; its length and Rejoin while it is still live.' },
    { name: 'qualityHoldMs', use: 'How long a poor connection must last before its glyph shows; 0 shows it at once.' },
    { name: 'spotlight', use: 'A share or a camera grows a small tile above the controls.' },
  ],
  states: ['Connecting', 'Asking for the microphone', 'Alone (waiting or ringing, with Copy link)', 'Two or more people', 'Someone speaking', 'A hand raised', 'A poor connection that lasted', 'Your share', 'Someone else\'s share', 'Video paused for a poor connection', 'Reconnecting', 'Failed', 'Ended', 'Recording and notes on'],
  do: [
    'Pass the same participants the call page draws so the faces and the announcements agree.',
    'Make the scope a button to the channel or meeting it came from.',
    'Show Recording whenever the call is recorded.',
  ],
  dont: [
    'Stack several notices; the bar shows the one that matters most.',
    'Hide the controls while reconnecting; leaving must stay one press away.',
    'Announce joins twice; turn `announceChanges` off where the page already announces.',
  ],
  a11y: [
    'A region named "Huddle in #infra".',
    'The state line is a polite status; people joining and leaving are announced ("Ada Moss joined").',
    'Each face has its name and "muted" or "speaking" in text.',
  ],
  guards: ['call/call.test.tsx'],
};
