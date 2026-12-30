import { ParticipantsPanel, type CallParticipant } from '@iluisa/strata/kit';
import { useState } from 'react';

const IN_CALL: CallParticipant[] = [
  { id: 'me', name: 'Lin Park', isLocal: true, role: 'host' },
  { id: 'p1', name: 'Ada Moss', role: 'presenter' },
  { id: 'p2', name: 'Sam Okafor', hand: 1, muted: true },
  { id: 'p3', name: 'Rafael Costa', kind: 'guest', muted: true },
];
const WAITING: CallParticipant[] = [{ id: 'g1', name: 'Iris Novak', kind: 'guest' }];

export default function HostWithALobby() {
  const [people, setPeople] = useState(IN_CALL);
  const [lobby, setLobby] = useState(WAITING);
  const admit = (id: string) => {
    const p = lobby.find((x) => x.id === id);
    setLobby((l) => l.filter((x) => x.id !== id));
    if (p) setPeople((all) => [...all, p]);
  };
  return (
    <div className="relative h-96 w-80">
      <ParticipantsPanel
        isHost
        participants={people}
        lobby={lobby}
        onAdmit={admit}
        onDeny={(id) => setLobby((l) => l.filter((x) => x.id !== id))}
        onAdmitAll={() => lobby.forEach((p) => admit(p.id))}
        onAction={(action, id) => { if (action === 'remove') setPeople((all) => all.filter((x) => x.id !== id)); }}
        inviteLink="https://example.com/m/weekly-infra"
      />
    </div>
  );
}
