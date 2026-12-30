import { useState } from 'react';
import { SegmentedControl } from '@iluisa/strata/kit';

export default function LongerLabels() {
  const [nodes, setNodes] = useState('min');
  return (
    <SegmentedControl
      label="Nodes"
      value={nodes}
      onChange={setNodes}
      segments={[
        { value: 'exact', label: 'Exactly 20' },
        { value: 'min', label: 'At least 16, up to 20' },
        { value: 'node', label: 'Node by node' },
      ]}
    />
  );
}
