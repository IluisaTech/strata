import { useState } from 'react';
import { StatusTag, Surface } from '@iluisa/strata/kit';

const POOLS = [
  { id: 'shared', name: 'Shared', facts: 'Scales to zero · billed per second' },
  { id: 'dedicated', name: 'Dedicated', facts: 'Always on · one node of your own' },
];

export default function AsATarget() {
  const [pick, setPick] = useState('shared');
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3">
        {POOLS.map((p) => (
          <Surface key={p.id} title={p.name} onClick={() => setPick(p.id)} selected={pick === p.id}>
            <p className="text-small text-ink-muted">{p.facts}</p>
          </Surface>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Surface href="#/components/surface" title="prod" status={<StatusTag state="ready" />}>
          <p className="text-small text-ink-muted">us-east · 3 services</p>
        </Surface>
        <Surface href="#/components/surface" title="staging" status={<StatusTag state="pending" />}>
          <p className="text-small text-ink-muted">us-east · 2 services</p>
        </Surface>
      </div>
    </div>
  );
}
