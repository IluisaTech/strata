import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'DictationButton',
  components: ['DictationButton', 'useDictation', 'useDictationShortcut', 'micProblemText'],
  summary: 'The microphone at a text box: speak, and the words land where the caret was. Every state of a take is one pill in the mic’s place, so nothing around it moves.',
  variants: [
    { name: 'state', use: '`idle` (the mic), `requesting` (Allow microphone…), `listening` (red dot, level, clock, Stop), `processing` (Transcribing…), `waiting` (offline, sent when back), `error` (the sentence and its actions).' },
    { name: 'disabledReason', use: 'Off here (the organization, the spend limit, another box dictating, a view-only text): the mic stays, disabled, the reason in its tip.' },
    { name: 'reasonAction', use: 'With `disabledReason`: the mic opens a small panel with the reason and what to do (an owner’s settings link, Ask for more).' },
    { name: 'onModeChange', use: 'A mode menu beside the mic: Clean up (default) and As said; `cleanDisabledReason` turns Clean up off with why.' },
    { name: 'size', use: '`md` beside 32 px toolbar glyphs, `sm` in a composer bar.' },
  ],
  states: ['Ready', 'Off for a reason', 'Off, with an action', 'Asking for the microphone', 'Listening', 'Listening, near the cap (amber clock)', 'Push-to-talk (Release to finish)', 'Transcribing', 'Waiting for connection', 'Failed, with Retry and Discard', 'Microphone blocked, with Try again'],
  do: [
    'Drive it from `useDictation` and `useDictationShortcut`, and put the words in through the editor’s `anchor()` and `insertAt()`.',
    'Keep the clip on a failure and offer Retry; a dictation is never lost.',
    'Pass the composer’s own reason when the box cannot be written in.',
    'Put it at the toolbar’s end (`toolbarEnd`) or just left of Send.',
  ],
  dont: [
    'Send a message when dictation ends: the words land in the draft to read first.',
    'Hide the mic for a reason the person or an owner can fix; hide it only when dictation is not deployed.',
    'Draw the listening state in any colour but the red dot; amber only for the clock near the cap.',
  ],
  a11y: [
    'One toggle named Dictate in every state (`aria-pressed` while listening), so focus and its name stay put.',
    'Listening, Transcribing and failures are said through the kit’s announcer (a failure assertively); the clock is a timer, not said each second.',
    'The key is Mod+Shift+Space, in the tip and the editor’s shortcuts; Escape cancels.',
    'Cancel and Dismiss are named glyph buttons.',
  ],
  guards: ['dictation/dictation.test.tsx', 'dictation/dictation.plainCss.test.ts'],
};
