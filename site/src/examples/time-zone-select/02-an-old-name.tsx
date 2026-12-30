import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { TimeZoneSelect } from '@iluisa/strata/kit/datetime';

export default function AnOldName() {
  const [zone, setZone] = useState('Asia/Calcutta');
  return (
    <div className="page-content-read">
      <Field label="Time zone" help="A stored old name shows as its current one.">
        <TimeZoneSelect value={zone} onChange={setZone} />
      </Field>
    </div>
  );
}
