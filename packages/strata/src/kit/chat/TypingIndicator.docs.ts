import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'TypingIndicator',
  components: ['TypingIndicator'],
  summary: 'The quiet line under a message box that says who is typing ("Ada is typing…", "Ada and Lin are typing…", "Several people are typing…"), with three pulsing dots. It keeps its height when empty so the box does not move.',
  variants: [
    { name: 'TypingIndicator names', use: 'The display names of the people typing, never you.' },
    { name: 'TypingIndicator fallback', use: 'What the line says when nobody types: a connection state ("Reconnecting…") or nothing.' },
  ],
  states: ['Empty (holds its height)', 'One person', 'Two people', 'Three or more', 'Fallback text'],
  do: [
    'Drop a name a few seconds after its last typing signal.',
    'Use the fallback for the connection state, where the person is looking.',
    'Keep it under the message box, in the box\'s column.',
  ],
  dont: [
    'Show your own name.',
    'Put it in the timeline as a fake message.',
    'Animate the dots when the person asks for reduced motion; they hold still then.',
  ],
  a11y: [
    'The line is `role="status"` and polite, so a change is read once without interrupting.',
    'The dots are hidden from assistive technology; the sentence carries it.',
  ],
  guards: ['chat/chat.test.tsx'],
};
