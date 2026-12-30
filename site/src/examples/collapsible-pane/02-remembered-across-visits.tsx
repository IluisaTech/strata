import { CollapsiblePane, KeyValue, KeyValues, Surface } from '@iluisa/strata/kit';

export default function RememberedAcrossVisits() {
  // Hide the pane, leave this page and come back: it stays hidden. The choice
  // is kept for this person in the KitProvider storage under the key.
  return (
    <div style={{ height: 200 }}>
      <Surface className="h-full">
      <CollapsiblePane
        className="h-full"
        label="Owners"
        persistKey="site.collapsible-pane.owners"
        paneWidth={260}
        pane={
          <KeyValues variant="rows">
            <KeyValue label="Team">Platform</KeyValue>
            <KeyValue label="On call">Lee Wong</KeyValue>
          </KeyValues>
        }
      >
        <p className="text-sm text-ink-muted">The service's page, with its owners beside it.</p>
      </CollapsiblePane>
      </Surface>
    </div>
  );
}
