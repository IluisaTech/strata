import { useState } from 'react';
import { Stepper } from '@iluisa/strata/kit';

export default function Segments() {
  const [stage, setStage] = useState('running');
  return (
    <Stepper
      variant="segments"
      label="Run stages"
      current={stage}
      onSelect={setStage}
      steps={[
        { id: 'plan', label: 'Plan' },
        { id: 'waiting', label: 'Waiting' },
        { id: 'checks', label: 'Checks' },
        { id: 'running', label: 'Running' },
        { id: 'scores', label: 'Scores' },
        { id: 'done', label: 'Done' },
      ]}
    />
  );
}
