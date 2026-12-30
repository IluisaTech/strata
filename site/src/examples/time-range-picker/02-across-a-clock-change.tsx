import { useState } from 'react';
import { TimeRangePicker, type TimeRange } from '@iluisa/strata/kit/datetime';

export default function AcrossAClockChange() {
  // The night the clocks go back in Madrid: the range shows both offsets.
  const [range, setRange] = useState<TimeRange>({ from: '2026-10-24T22:00:00Z', to: '2026-10-25T04:00:00Z' });
  return <TimeRangePicker value={range} onChange={setRange} zone="Europe/Madrid" />;
}
