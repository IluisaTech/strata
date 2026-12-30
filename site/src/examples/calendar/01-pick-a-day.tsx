import { useState } from 'react';
import { Calendar } from '@iluisa/strata/kit/datetime';

const weekend = (iso: string) => [0, 6].includes(new Date(`${iso}T00:00:00Z`).getUTCDay());

export default function PickADay() {
  const [day, setDay] = useState('2026-06-17');
  return <Calendar value={day} onChange={setDay} minValue="2026-06-01" maxValue="2026-07-31" isDateUnavailable={weekend} firstDayOfWeek="mon" />;
}
