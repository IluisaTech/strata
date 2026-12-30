import { useState } from 'react';
import { SliderField } from '@iluisa/strata/kit';

export default function CompactInAWhatIf() {
  const [nodes, setNodes] = useState(2);
  return (
    <div className="page-content-read">
      <SliderField
        variant="compact"
        label="Nodes"
        value={nodes}
        onChange={setNodes}
        min={1}
        max={16}
        unit={(v) => `${v} ${v === 1 ? 'node' : 'nodes'}`}
      />
    </div>
  );
}
