import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { DateInput } from '@iluisa/strata/kit/datetime';

/** Saturdays and Sundays: no maintenance window opens on a weekend. */
const weekend = (iso: string) => [0, 6].includes(new Date(`${iso}T00:00:00Z`).getUTCDay());

export default function UnavailableDays() {
  const [day, setDay] = useState('2026-06-17');
  return (
    <div className="w-72">
      <Field label="Maintenance day" help="Weekdays only.">
        <DateInput value={day} onChange={setDay} isDateUnavailable={weekend} firstDayOfWeek="mon" />
      </Field>
    </div>
  );
}
