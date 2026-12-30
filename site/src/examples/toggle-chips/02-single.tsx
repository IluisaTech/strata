import { useState } from 'react';
import { ToggleChips } from '@iluisa/strata/kit';

export default function Single() {
  const [level, setLevel] = useState<string[]>([]);
  return (
    <ToggleChips
      single
      label="Level"
      value={level}
      onChange={setLevel}
      options={[
        { value: 'error', label: 'Errors' },
        { value: 'warn', label: 'Warnings' },
        { value: 'info', label: 'Info' },
      ]}
    />
  );
}
