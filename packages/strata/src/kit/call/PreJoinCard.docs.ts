import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'PreJoinCard',
  components: ['PreJoinCard'],
  summary: 'The card on a meeting\'s page before you join: your preview with the microphone and camera toggles and devices, the meeting\'s name and time, who is already in it, and Join. Huddles never show one; they join straight away.',
  variants: [
    { name: 'state="ready"', use: 'The default: Join, and Join with audio off (a secondary button).' },
    { name: 'joinLabel / details', use: 'A different verb ("Join now") and a line under the time, as `MeetingJoinCard` uses.' },
    { name: 'joinDisabledReason', use: 'Join off with the reason beside it ("This meeting isn\'t set up yet."), the kit `Button`\'s `disabledReason`; Join with audio off is not offered meanwhile.' },
    { name: 'narrow (a 280–420px join card)', use: 'Under about 40rem the side wraps under the preview; the name plate stops short of the toggles at any width and the name ellipsizes ("Lee Wo… (you)").' },
    { name: 'guest', use: 'Signed out through a guest link: a name field and Ask to join.' },
    { name: 'state="lobby"', use: 'A guest waiting to be let in.' },
    { name: 'state="expired" / "denied"', use: 'One sentence in place of the card.' },
  ],
  states: ['Ready', 'Joining (Join busy)', 'Camera off (avatar)', 'Microphone or camera blocked', 'Nobody in the call yet', 'Guest without a name (Ask to join disabled)', 'Join disabled with a reason', 'Narrow card (stacked; long name ellipsized clear of the toggles)', 'Lobby', 'Expired link', 'No access'],
  do: [
    'Start with the camera and microphone as the person last left them.',
    'Say who is already in the call by name.',
    'Read the same "no access" for a missing meeting and a closed one.',
    'Say why Join is off with `joinDisabledReason`, never a bare disabled button.',
  ],
  dont: [
    'Show a pre-join card for a huddle.',
    'Ask a signed-in person for their name.',
  ],
  a11y: [
    'The meeting\'s name is the heading.',
    'The toggles are named for what they will do ("Turn off microphone").',
    'The lobby, expired and denied lines are polite statuses.',
  ],
  guards: ['call/call.test.tsx'],
};
