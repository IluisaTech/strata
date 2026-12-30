import { useState } from 'react';
import { SliderField } from '@iluisa/strata/kit';

export default function SliderFieldExample() {
  const [gpus, setGpus] = useState(4);
  const [disk, setDisk] = useState(100);
  return (
    <div className="page-content-read grid grid-cols-2 gap-6">
      <SliderField
        label="GPUs per node"
        value={gpus}
        onChange={setGpus}
        min={1}
        max={8}
        steps={[1, 2, 4, 8]}
        unit={(v) => `${v} ${v === 1 ? 'GPU' : 'GPUs'} per node`}
      />
      <SliderField
        label="Disk (GB)"
        value={disk}
        onChange={setDisk}
        min={20}
        max={500}
        help="Grows later without a restart."
      />
    </div>
  );
}
