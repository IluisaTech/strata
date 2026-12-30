import { useState } from 'react';
import { SegmentedControl } from '@iluisa/strata/kit';

export default function WithADisabledOption() {
  const [gpus, setGpus] = useState('2');
  return (
    <SegmentedControl
      label="GPUs per node"
      value={gpus}
      onChange={setGpus}
      segments={[
        { value: '1', label: '1' },
        { value: '2', label: '2' },
        { value: '4', label: '4' },
        { value: '8', label: '8', disabled: true, disabledReason: 'No node has 8 free GPUs' },
      ]}
    />
  );
}
