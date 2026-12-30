import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'CallControls',
  components: ['CallControls'],
  summary: 'The call\'s controls: microphone and camera with their device menus, Share, Effects, Reactions, Raise hand, Chat, People, a More menu (settings, layout, lock meeting) and Leave, split for the host into End meeting for everyone. Cmd/Ctrl+D toggles the microphone, Cmd/Ctrl+E the camera and Cmd/Ctrl+Shift+K the hand; a blocked or missing device says so on the control itself.',
  variants: [
    { name: 'size="md"', use: 'Under the stage on the call page.' },
    { name: 'size="sm"', use: 'Inside the docked `CallBar`: icon buttons, Leave as an icon, and expand to open the call page.' },
    { name: 'devices', use: 'Adds a chevron menu beside the microphone and the camera with the device lists.' },
    { name: 'onShareOpen', use: 'Share opens the `SharePicker` (screen or a live file) instead of toggling a screen share.' },
    { name: 'onChatChange / onPeopleChange', use: 'Chat and People toggle their side panels, with unread and lobby counts on the button.' },
    { name: 'isHost + onEndForAll', use: 'Leave becomes a split button with End meeting for everyone, confirmed first; More adds Lock meeting.' },
    { name: 'callNoun', use: 'What End for everyone calls the call ("meeting" by default, "huddle" for a huddle).' },
    { name: 'more', use: 'An overflow menu for the rest (start recording, copy link, settings).' },
  ],
  states: ['Microphone on and off', 'Camera on and off', 'Sharing (pressed)', 'Share unavailable (disabled with its reason)', 'Device blocked (an amber mark, a menu that says how to allow it)', 'No device (disabled with its reason)', 'Hand raised (pressed)', 'Chat with unread messages', 'People with someone in the lobby', 'Meeting locked (checked in More)', 'Ending for everyone (confirm dialog)'],
  do: [
    'Keep Leave last and apart from the rest.',
    'Say why share is unavailable in `shareDisabledReason`.',
    'Pass `onRetryAccess` so a blocked device can ask the browser again.',
  ],
  dont: [
    'Colour a muted microphone red; the struck glyph and the label say it.',
    'Mount two sets that both answer the shortcuts; the newest set owns them.',
    'Ask for the camera before the person turns it on.',
  ],
  a11y: [
    'A group named "Call controls"; every button has a name that says what it will do ("Mute", "Turn on camera", "Leave"), with counts in words ("Chat, 3 unread", "People, 8, 2 waiting in the lobby").',
    'The shortcuts are in the tooltip and in `aria-keyshortcuts`.',
    'A blocked device\'s menu is reached by the same button and explains itself in text.',
  ],
  guards: ['call/call.test.tsx'],
};
