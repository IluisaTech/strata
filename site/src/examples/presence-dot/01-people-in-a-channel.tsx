import { Avatar, PresenceBadge, PresenceDot, type PresenceState } from '@iluisa/strata/kit';

const PEOPLE: { id: string; name: string; state: PresenceState; word: string }[] = [
  { id: 'u-12', name: 'Ada Moss', state: 'active', word: 'Active' },
  { id: 'u-41', name: 'Lee Wong', state: 'away', word: 'Away' },
  { id: 'u-55', name: 'Ines Ruiz', state: 'offline', word: 'Offline' },
];

export default function PeopleInAChannel() {
  return (
    <ul className="grid gap-3 text-sm text-ink">
      {PEOPLE.map((p) => (
        <li key={p.id} className="flex items-center gap-2">
          <PresenceBadge state={p.state}><Avatar person={p} /></PresenceBadge>
          <span>{p.name}</span>
          <span className="flex items-center gap-1.5 text-small text-ink-muted"><PresenceDot state={p.state} />{p.word}</span>
        </li>
      ))}
    </ul>
  );
}
