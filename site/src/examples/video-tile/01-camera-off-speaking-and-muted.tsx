import { VideoTile, type CallParticipant } from '@iluisa/strata/kit';
import { useState } from 'react';

// No camera is opened here: with `media` unset each tile draws the person's avatar, as a camera that is off does.
const PEOPLE: CallParticipant[] = [
  { id: 'p1', name: 'Ada Moss', level: 0.6 },
  { id: 'p2', name: 'Sam Okafor', muted: true, hand: 1 },
  { id: 'p3', name: 'Lin Park', quality: 'poor', kind: 'guest' },
];

export default function CameraOffSpeakingAndMuted() {
  const [pinned, setPinned] = useState<string | null>(null);
  return (
    <div className="grid grid-cols-3 gap-2">
      {PEOPLE.map((p) => (
        // The tile fills its cell; the cell gives it the picture's shape.
        <div key={p.id} className="aspect-video">
          <VideoTile participant={{ ...p, cameraOff: true }} qualityHoldMs={0} pinned={pinned === p.id} onPin={(on) => setPinned(on ? p.id : null)} />
        </div>
      ))}
    </div>
  );
}
