import { useState } from 'react';
import { Button, CollapsiblePane, KeyValue, KeyValues, SegmentedControl, Surface } from '@iluisa/strata/kit';

type Frame = 'wide' | 'narrow';

const LINES = [
  '12:04:01 pulling image registry.local/train:4.2',
  '12:04:09 image ready (1.8 GB)',
  '12:04:10 scheduling on gpu-node-3',
  '12:04:12 step 1/400 loss 2.913',
  '12:04:18 step 2/400 loss 2.871',
];

export default function ADetailsPaneBesideARunLog() {
  // The pane folds by the width of its own container, not the window: narrow
  // the frame and the pane becomes a "Details" button that opens a drawer.
  const [frame, setFrame] = useState<Frame>('wide');
  return (
    <div className="space-y-4">
      <SegmentedControl
        label="Frame width"
        value={frame}
        onChange={setFrame}
        segments={[
          { value: 'wide', label: '840 px' },
          { value: 'narrow', label: '520 px' },
        ]}
      />
      <div style={{ width: frame === 'wide' ? 840 : 520, maxWidth: '100%', height: 260 }}>
        <Surface className="h-full">
        <CollapsiblePane
          className="h-full"
          label="Details"
          paneWidth={280}
          pane={
            <div className="space-y-3">
              <KeyValues variant="rows">
                <KeyValue label="Run">4812</KeyValue>
                <KeyValue label="Node">gpu-node-3</KeyValue>
                <KeyValue label="Started">12:04:01</KeyValue>
              </KeyValues>
              <Button size="sm" variant="secondary">Copy run id</Button>
            </div>
          }
        >
          <ol aria-label="Run 4812 log" className="space-y-1 font-mono text-xs text-ink-muted">
            {LINES.map((l) => <li key={l}>{l}</li>)}
          </ol>
        </CollapsiblePane>
        </Surface>
      </div>
    </div>
  );
}
