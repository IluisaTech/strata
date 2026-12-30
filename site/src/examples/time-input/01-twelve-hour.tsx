import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { TimeInput } from '@iluisa/strata/kit/datetime';

export default function TwelveHour() {
  const [at, setAt] = useState('14:30');
  return (
    <div className="page-content-read">
      <Field label="Daily backup at">
        <TimeInput value={at} onChange={setAt} hourCycle={12} />
      </Field>
    </div>
  );
}
