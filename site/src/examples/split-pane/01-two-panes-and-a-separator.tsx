import { SplitPane, Surface } from '@iluisa/strata/kit';

export default function TwoPanesAndASeparator() {
  // Drag the separator, or focus it and use the arrow keys.
  return (
    <div style={{ height: 220 }}>
      <Surface flush className="h-full">
      <SplitPane
        className="h-full"
        label="Preview width"
        defaultWidth={320}
        min={200}
        max={480}
        secondary={<p className="p-3 text-sm text-ink-muted">Preview</p>}
      >
        <p className="flex-1 p-3 text-sm text-ink-muted">Chat</p>
      </SplitPane>
      </Surface>
    </div>
  );
}
