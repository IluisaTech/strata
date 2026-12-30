import { useState } from 'react';
import { SegmentedControl } from '@iluisa/strata/kit';

export default function TwoLenses() {
  const [view, setView] = useState('edit');
  return (
    <SegmentedControl
      label="Editor view"
      value={view}
      onChange={setView}
      segments={[
        { value: 'edit', label: 'Edit' },
        { value: 'preview', label: 'Preview', count: 2 },
      ]}
    />
  );
}
