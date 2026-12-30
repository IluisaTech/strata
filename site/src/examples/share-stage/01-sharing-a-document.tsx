import { ShareStage, type CallParticipant } from '@iluisa/strata/kit';
import { useState } from 'react';

const PEOPLE: CallParticipant[] = [
  { id: 'p1', name: 'Ada Moss', cameraOff: true },
  { id: 'p2', name: 'Sam Okafor', cameraOff: true, muted: true },
  { id: 'p3', name: 'Lin Park', cameraOff: true },
];

// The shared file's live content is yours to draw (`content`); the stage frames it, names the presenter and keeps the people in a strip.
export default function SharingADocument() {
  const [following, setFollowing] = useState(true);
  return (
    <div className="h-96">
      <ShareStage
        label="Huddle in #infra"
        presenter={{ id: 'p1', name: 'Ada Moss' }}
        participants={PEOPLE}
        file={{ id: 'f1', name: 'Rollout plan', kind: 'doc' }}
        following={following}
        onFollowChange={setFollowing}
        content={(
          <div className="space-y-2 p-6 text-sm text-ink">
            <p className="font-semibold">Rollout plan</p>
            <p className="text-ink-muted">Ingress change to 50% of regions, then all after an hour of flat errors.</p>
          </div>
        )}
      />
    </div>
  );
}
