import { useState } from 'react';
import { Button, Popover, SegmentedControl } from '@iluisa/strata/kit';

export default function ASmallControlSurface() {
  const [range, setRange] = useState('24h');
  return (
    <Popover label={`Last ${range}`} chevron panelClassName="w-64 p-3">
      {(close) => (
        <div className="space-y-3">
          <SegmentedControl
            label="Time range"
            value={range}
            onChange={setRange}
            segments={[
              { value: '1h', label: '1h' },
              { value: '24h', label: '24h' },
              { value: '7d', label: '7d' },
            ]}
          />
          <Button size="sm" onClick={close}>
            Done
          </Button>
        </div>
      )}
    </Popover>
  );
}
