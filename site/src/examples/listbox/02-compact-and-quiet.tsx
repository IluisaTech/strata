import { useState } from 'react';
import { Listbox } from '@iluisa/strata/kit';

export default function CompactAndQuiet() {
  const [range, setRange] = useState('24h');
  return (
    <div className="flex items-center gap-3">
      <Listbox
        compact
        value={range}
        onChange={setRange}
        ariaLabel="Time range"
        options={[
          { value: '1h', label: 'Last hour' },
          { value: '24h', label: 'Last 24 hours' },
          { value: '7d', label: 'Last 7 days' },
        ]}
      />
      <Listbox
        quiet
        value="main"
        onChange={() => {}}
        ariaLabel="Branch"
        options={[
          { value: 'main', label: 'main' },
          { value: 'dev', label: 'dev' },
        ]}
      />
      <Listbox
        disabled
        value="eu"
        onChange={() => {}}
        ariaLabel="Region"
        options={[{ value: 'eu', label: 'eu-west-1' }]}
      />
    </div>
  );
}
