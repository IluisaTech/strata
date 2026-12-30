import { useState } from 'react';
import { PersonFilter, type PersonFilterPerson } from '@iluisa/strata/kit';

const PEOPLE: PersonFilterPerson[] = [
  { id: 'u1', name: 'Lee Wong', sublabel: 'lee@example.com' },
  { id: 'u2', name: 'Ana Ruiz', sublabel: 'ana@example.com' },
  { id: 'u3', name: 'Sam Patel', sublabel: 'sam@example.com' },
];

export default function From() {
  const [from, setFrom] = useState<PersonFilterPerson | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <PersonFilter
        label="From"
        value={from}
        onChange={setFrom}
        search={(q) => PEOPLE.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).slice(0, q ? 8 : 2)}
      />
      <span className="text-sm text-ink-muted">{from ? `Messages from ${from.name}` : 'Messages from anyone'}</span>
    </div>
  );
}
