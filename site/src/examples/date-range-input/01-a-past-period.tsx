import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { DateRangeInput, type DateRange } from '@iluisa/strata/kit/datetime';

export default function APastPeriod() {
  const [period, setPeriod] = useState<DateRange>({ start: '2026-06-01', end: '2026-06-15' });
  return (
    <div className="page-content-read">
      <Field label="Period" help="Up to 31 days.">
        <DateRangeInput value={period} onChange={setPeriod} presets="past" maxSpan={{ days: 31 }} />
      </Field>
    </div>
  );
}
