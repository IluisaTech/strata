import { Button, KeyValue, KeyValues, StatusTag, Surface } from '@iluisa/strata/kit';

export default function Frames() {
  return (
    <div className="grid grid-cols-3 gap-4">
      <Surface
        title="Bordered"
        status={<StatusTag state="ready" />}
        actions={<Button size="sm">Open</Button>}
      >
        <Surface frame="sunken">
          <KeyValues variant="rows">
            <KeyValue label="Requests">1.2k/min</KeyValue>
            <KeyValue label="p95">84 ms</KeyValue>
          </KeyValues>
        </Surface>
      </Surface>
      <Surface frame="sunken" label="Readout">
        <KeyValues variant="rows">
          <KeyValue label="Sunken">a readout well</KeyValue>
          <KeyValue label="Use">inside a bordered box</KeyValue>
        </KeyValues>
      </Surface>
      <Surface frame="none" title="No frame">
        <p className="text-sm text-ink-muted">A group on the page's own paper.</p>
      </Surface>
    </div>
  );
}
