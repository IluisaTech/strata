import { useState } from 'react';
import { Field, NumberInput } from '@iluisa/strata/kit';

export default function UnitsAndLimits() {
  const [ttl, setTtl] = useState<number | null>(604800);
  const [disk, setDisk] = useState<number | null>(20 * 1024 ** 3);
  const [cores, setCores] = useState<number | null>(4);
  return (
    <div className="page-content-read grid grid-cols-3 gap-4">
      <Field label="Cache lifetime">
        <NumberInput value={ttl} onChange={setTtl} unit="duration" min={0} max={604800} step={3600} />
      </Field>
      <Field label="Disk">
        <NumberInput value={disk} onChange={setDisk} unit="bytes" min={1024 ** 3} step={1024 ** 3} />
      </Field>
      <Field label="CPU">
        <NumberInput value={cores} onChange={setCores} unit="cores" min={1} max={64} />
      </Field>
    </div>
  );
}
