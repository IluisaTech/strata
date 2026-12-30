# ParticipantsPanel

> The people in a call: the lobby to admit, raised hands in order, then everyone by role, with a host's menu per person.

Import: `import { ParticipantsPanel } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- The People panel beside a meeting's stage.
- Pass isHost and onAction for the host's mute, spotlight and remove.
- Pass lobby with onAdmit and onDeny for a meeting with a waiting room.

## Use something else when
- For an organisation's member list; that is a list. → `List` ([card](list.md))

## Variants
- `isHost + onAction`: Row menus for the host; your own row has none.
- `lobby`: An In the lobby section with Admit and Deny per person, and Admit all for two or more.
- `roles`: With roles, Presenters and Attendees; without, everyone is under In the call.

## States
- Everyone in the call
- With a lobby
- With raised hands
- With guests
- Host row menus
- Search with matches
- Search with no matches

## Do
- Pass `hand` as the place in line so Raised hands is ordered.
- Show the lobby count on the People control so the host sees someone waiting.
- Confirm Remove from meeting in the app when the meeting needs it.

## Don't
- Give attendees the host's menu.
- Admit people automatically from the panel; the host chooses.
- Unmute someone for them; ask instead.

## Accessibility
- A complementary landmark named "People"; each section is named by its heading with its count.
- Admit, Deny and the row menus are named for the person ("Admit Lee Wong", "Actions for Sam Okafor").
- Raised hand and muted are said in words in each row, not only drawn.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| ParticipantsPanel | `participants` (required) | `CallParticipant[]` |  | Everyone in the call, you included. Their `role`, `hand`, `muted` and `hostMuted` place and mark them. |
| ParticipantsPanel | `lobby` | `CallParticipant[]` | `[]` | Who waits in the lobby. |
| ParticipantsPanel | `isHost` | `boolean` | `false` | You run the meeting: the row menus, and the lobby's actions. |
| ParticipantsPanel | `onAdmit` | `((id: string) => void)` |  | Lets someone in. |
| ParticipantsPanel | `onDeny` | `((id: string) => void)` |  | Turns someone away. |
| ParticipantsPanel | `onAdmitAll` | `(() => void)` |  | Lets everyone in the lobby in. |
| ParticipantsPanel | `onAction` | `((action: ParticipantAction, id: string) => void)` |  | A host action on someone. Without it there are no row menus. |
| ParticipantsPanel | `spotlightIds` | `string[]` | `[]` | Spotlighted for everyone: their menu offers Stop spotlight. |
| ParticipantsPanel | `inviteLink` | `string` |  | The meeting's link, with a copy button. |
| ParticipantsPanel | `onInvite` | `(() => void)` |  | Invites people (a people picker). |
| ParticipantsPanel | `onClose` | `(() => void)` |  | Closes the panel. |
| ParticipantsPanel | `className` | `string` | `''` |  |

## Example

The code the site runs on its ParticipantsPanel page (`#/participants-panel`).

```tsx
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
```
