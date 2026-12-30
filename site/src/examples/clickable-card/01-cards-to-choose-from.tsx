import { useState } from 'react';
import { Surface } from '@iluisa/strata/kit';

const plans = [
  { id: 'shared', name: 'Shared', facts: 'Scales to zero · billed per second' },
  { id: 'dedicated', name: 'Dedicated', facts: 'Always on · one node of your own' },
];

export default function CardsToChooseFrom() {
  const [chosen, setChosen] = useState('shared');
  return (
    <div className="page-content-read grid grid-cols-2 gap-3">
      {plans.map((p) => (
        <Surface key={p.id} selected={chosen === p.id} onClick={() => setChosen(p.id)}>
          <div className="text-sm font-medium text-ink">{p.name}</div>
          <div className="mt-1 text-small text-ink-muted">{p.facts}</div>
        </Surface>
      ))}
    </div>
  );
}
