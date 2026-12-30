import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { TimeZoneSelect } from '@iluisa/strata/kit/datetime';

export default function AnUnknownZone() {
  const [zone, setZone] = useState('Europe/Atlantis');
  return (
    <div className="page-content-read">
      <Field label="Time zone">
        <TimeZoneSelect value={zone} onChange={setZone} />
      </Field>
    </div>
  );
}
