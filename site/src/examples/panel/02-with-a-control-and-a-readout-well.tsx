import { useState } from 'react';
import { KeyValue, KeyValues, SegmentedControl, Surface } from '@iluisa/strata/kit';

export default function WithAControlAndAReadoutWell() {
  const [mode, setMode] = useState('async');
  return (
    <Surface
      title="Checkpoint interval"
      className="page-content-read"
      actions={
        <SegmentedControl
          label="Save mode"
          value={mode}
          onChange={setMode}
          segments={[
            { value: 'async', label: 'Async · 6 s' },
            { value: 'block', label: 'Blocking · 60 s' },
          ]}
        />
      }
    >
      <p className="text-sm text-ink">Every 30 minutes, on all 20 nodes.</p>
      <Surface frame="sunken">
        <KeyValues variant="rows">
          <KeyValue label="Time lost overall">{mode === 'async' ? '0.3%' : '3.3%'}</KeyValue>
          <KeyValue label="Next checkpoint">in 15 min</KeyValue>
        </KeyValues>
      </Surface>
    </Surface>
  );
}
