import { useState } from 'react';
import { Radio, RadioGroup, Section } from '@iluisa/strata/kit';

// RadioGroup: inside a section whose heading is already louder than a legend,
// the choice is named like a field label, and its radios share one group.
export default function UnderAFieldLabel() {
  const [mode, setMode] = useState('recent');
  return (
    <Section title="Scan policy" weight="group">
      <RadioGroup label="Recall mode" help="How far back a scan looks." className="page-content-read">
        <Radio checked={mode === 'recent'} onChange={() => setMode('recent')} label="Recent pushes" />
        <Radio checked={mode === 'full'} onChange={() => setMode('full')} label="Full history" />
      </RadioGroup>
    </Section>
  );
}
