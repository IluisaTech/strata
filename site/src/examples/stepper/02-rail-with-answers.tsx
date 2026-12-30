import { useState } from 'react';
import { Stepper } from '@iluisa/strata/kit';

const ORDER = ['source', 'compute', 'review'];

export default function RailWithAnswers() {
  const [current, setCurrent] = useState('compute');
  return (
    <div className="page-content-read">
      <Stepper
        variant="rail"
        label="Training run"
        current={current}
        onSelect={setCurrent}
        canSelect={(id) => ORDER.indexOf(id) <= ORDER.indexOf(current)}
        steps={[
          { id: 'source', label: 'Source', summary: 'acme/llm-ft @ main' },
          { id: 'compute', label: 'Compute', summary: '2 nodes × 8 H100' },
          { id: 'review', label: 'Review' },
        ]}
      />
    </div>
  );
}
