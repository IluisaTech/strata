import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { DateInput } from '@iluisa/strata/kit/datetime';

export default function InAField() {
  const [expires, setExpires] = useState('2026-12-31');
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <Field label="Expires" help="Tokens stop working at the end of this day.">
        <DateInput value={expires} onChange={setExpires} minValue="2026-06-15" maxValue="2027-06-15" />
      </Field>
      <Field label="Start">
        <DateInput defaultValue="" calendar={false} />
      </Field>
    </div>
  );
}
