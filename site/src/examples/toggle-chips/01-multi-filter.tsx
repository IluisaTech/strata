import { useState } from 'react';
import { ToggleChips } from '@iluisa/strata/kit';

export default function MultiFilter() {
  const [suites, setSuites] = useState(['tb', 'swe', 'mmlu']);
  return (
    <ToggleChips
      label="Benchmarks"
      value={suites}
      onChange={setSuites}
      onAdd={() => {}}
      addLabel="Add suite"
      options={[
        { value: 'tb', label: 'Terminal-Bench 2.1' },
        // eslint-disable-next-line strata/sentence-case -- the benchmark's own name.
        { value: 'swe', label: 'SWE-bench Verified' },
        { value: 'mmlu', label: 'MMLU-Pro' },
        { value: 'gsm', label: 'GSM8K' },
      ]}
    />
  );
}
