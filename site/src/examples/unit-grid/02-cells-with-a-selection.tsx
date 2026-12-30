import { useState } from 'react';
import { UnitGrid, type Unit } from '@iluisa/strata/kit';

const rack: Unit[] = Array.from({ length: 16 }, (_, i) => ({
  id: `n${i + 1}`,
  label: String(i + 1),
  name: `Node ${i + 1}`,
  state:
    i === 6 ? 'failed' : i === 4 ? 'checking' : i < 12 ? 'ready' : i === 12 ? 'empty' : 'other',
}));

export default function CellsWithASelection() {
  const [selected, setSelected] = useState<string | undefined>('n7');
  return (
    <div className="page-content-read">
      <UnitGrid
        label="Rack 12"
        size="cell"
        units={rack}
        onSelect={setSelected}
        selectedId={selected}
      />
    </div>
  );
}
