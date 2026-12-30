import { useState } from 'react';
import { TimeRangePicker } from '@iluisa/strata/kit/datetime';

export default function AFewFixedWindows() {
  const [few, setFew] = useState('24h');
  const [many, setMany] = useState('1h');
  return (
    <div className="flex flex-wrap items-center gap-4">
      <TimeRangePicker variant="windows" value={few} options={['1h', '24h', '7d']} onChange={setFew} />
      <TimeRangePicker variant="windows" label="Chart window" value={many} options={['5m', '15m', '1h', '6h', '24h', '7d']} onChange={setMany} />
    </div>
  );
}
