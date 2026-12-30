import { Mail } from 'lucide-react';
import { SourceTile, SourceTileGrid, type SourceTileState } from '@iluisa/strata/kit';

const states: [SourceTileState, string][] = [
  ['ready', 'Ready'],
  ['connected', 'Connected'],
  ['connect', 'Connect'],
  ['sign-in', 'Sign in'],
  ['ask-admin', 'Ask your admin'],
  ['set-up', 'Set up (you are the admin)'],
  ['checking', 'Checking'],
  ['error', 'Could not check'],
  ['coming-soon', 'Coming soon'],
];

/** Every state. Coming soon and Checking stay focusable and do nothing; Error retries the check on a pick. */
export default function States() {
  return (
    <SourceTileGrid label="Tile states">
      {states.map(([state, name]) => (
        <SourceTile key={state} name={name} icon={<Mail />} state={state} onSelect={() => {}} />
      ))}
    </SourceTileGrid>
  );
}
