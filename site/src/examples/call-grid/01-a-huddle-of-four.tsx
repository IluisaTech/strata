import { CallGrid, type CallParticipant } from '@iluisa/strata/kit';
import { useState } from 'react';

// Pass each person's stream as `media` (or an `attach` callback); without one the tile draws the avatar.
const PEOPLE: CallParticipant[] = [
  { id: 'me', name: 'Lin Park', isLocal: true, cameraOff: true },
  { id: 'p1', name: 'Ada Moss', cameraOff: true, level: 0.5 },
  { id: 'p2', name: 'Sam Okafor', cameraOff: true, muted: true },
  { id: 'p3', name: 'Notes agent', kind: 'agent', forPerson: { id: 'p2', name: 'Sam Okafor' }, cameraOff: true, muted: true },
];

export default function AHuddleOfFour() {
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  return (
    <div className="h-80">
      <CallGrid label="Huddle in #infra" participants={PEOPLE} speakerId="p1" pinnedId={pinnedId} onPin={setPinnedId} />
    </div>
  );
}
