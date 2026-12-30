import { useState } from 'react';
import { TimeRangePicker, type TimeRange, type TimeZoneChoice } from '@iluisa/strata/kit/datetime';

export default function StepAndRefresh() {
  const [range, setRange] = useState<TimeRange>({ from: 'now-1h', to: 'now' });
  const [zone, setZone] = useState<TimeZoneChoice>('UTC');
  const [every, setEvery] = useState('off');
  return (
    <TimeRangePicker
      value={range}
      onChange={setRange}
      zone={zone}
      onZoneChange={setZone}
      quickRanges="observability"
      step
      maxSpan={{ days: 30 }}
      minFrom="now-90d"
      refresh={{ value: every, onChange: setEvery, onRefreshNow: () => {} }}
    />
  );
}
