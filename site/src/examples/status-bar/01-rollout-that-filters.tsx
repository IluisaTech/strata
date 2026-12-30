import { useState } from 'react';
import { StatusBar } from '@iluisa/strata/kit';

export default function RolloutThatFilters() {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <div className="page-content-read">
      <StatusBar
        label="Rollout of 16 products"
        total={16}
        selected={selected}
        onSelect={setSelected}
        segments={[
          { state: 'up_to_date', count: 12, label: 'Up to date' },
          { state: 'upgrading', count: 1, label: 'Upgrading' },
          { state: 'blocked', count: 2, label: 'Blocked' },
          { state: 'pinned', count: 1, label: 'Pinned' },
        ]}
      />
    </div>
  );
}
