import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { TimeZoneSelect } from '@iluisa/strata/kit/datetime';

export default function InAField() {
  const [zone, setZone] = useState('Europe/Madrid');
  return (
    <div className="page-content-read">
      <Field label="Time zone" help="Schedules run on this zone's clock.">
        <TimeZoneSelect value={zone} onChange={setZone} />
      </Field>
    </div>
  );
}
