import { useState } from 'react';
import { SegmentedControl, SplitPane, Surface } from '@iluisa/strata/kit';

type Frame = 'wide' | 'narrow';

export default function FoldsBelowAContainerWidth() {
  // With collapseBelow, the side pane folds by the width of its container:
  // under 720 px it is a "Preview" button that opens it in a drawer.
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
      <div style={{ width: frame === 'wide' ? 840 : 520, maxWidth: '100%', height: 220 }}>
        <Surface flush className="h-full">
        <SplitPane
          className="h-full"
          label="Preview width"
          paneLabel="Preview"
          collapseBelow={720}
          defaultWidth={300}
          secondary={<p className="p-3 text-sm text-ink-muted">The page as a visitor sees it.</p>}
        >
          <p className="flex-1 p-3 text-sm text-ink-muted">Chat</p>
        </SplitPane>
        </Surface>
      </div>
    </div>
  );
}
