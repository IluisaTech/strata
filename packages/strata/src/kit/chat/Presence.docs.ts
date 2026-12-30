import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'PresenceDot',
  components: ['PresenceDot', 'PresenceBadge'],
  summary: 'Whether a person is here: a filled dot for active, a hollow one for away, nothing for offline or unknown. `PresenceDot` sits beside a name; `PresenceBadge` pins the dot to an avatar\'s corner. `presenceOf` normalises a server\'s word.',
  variants: [
    { name: 'PresenceDot', use: 'Inline, before or after a name in a list or a header.' },
    { name: 'PresenceDot labelled', use: 'Where no word beside it says the state: the dot becomes an image named "Active" or "Away".' },
    { name: 'PresenceBadge', use: 'On an avatar in a member list or a direct-message row.' },
  ],
  states: ['Active (filled, the success tone)', 'Away (hollow ring)', 'Offline (nothing drawn)', 'Unknown (nothing drawn; never a guess)'],
  do: [
    'Map the server\'s word with `presenceOf` and show unknown as nothing.',
    'Say the state in words somewhere for a person who cannot see colour (a tooltip, `labelled`).',
    'Keep presence on people; an agent or a service has a status, not presence.',
  ],
  dont: [
    'Draw a grey dot for offline; absence says it.',
    'Use the dot for a build or a service status; that is `StatusDot`.',
    'Guess active from a recent message.',
  ],
  a11y: [
    'Decorative by default; with `labelled` the dot is `role="img"` with the state as its name.',
    'Active and away differ in shape (filled against hollow), not only colour.',
  ],
  guards: ['chat/chat.test.tsx'],
};
