import { useState } from 'react';
import { AsyncRegion, List, SegmentedControl } from '@iluisa/strata/kit';

const buckets = ['payments-archive', 'invoices-exports', 'model-weights'];

// With a placeholder, the region renders the list itself while the read runs,
// and the list draws its own placeholder rows.
// Choose Loading: the rows appear after 1 s, so a fast read never flashes them.
export default function InPlaceOfAList() {
  const [state, setState] = useState<'loading' | 'loaded'>('loaded');
  const resource = {
    data: state === 'loaded' ? buckets : undefined,
    error: null,
    loading: state === 'loading',
  };
  return (
    <div className="page-content-read space-y-3">
      <SegmentedControl
        label="State"
        value={state}
        onChange={setState}
        segments={[
          { value: 'loading', label: 'Loading' },
          { value: 'loaded', label: 'Loaded' },
        ]}
      />
      <AsyncRegion resource={resource} label="Buckets" placeholder={[] as string[]}>
        {(names) => (
          <List
            label="Buckets"
            items={names.map((b) => ({ id: b, title: b }))}
            placeholderRows={buckets.length}
          />
        )}
      </AsyncRegion>
    </div>
  );
}
