import { KeyValue, KeyValues, PaneSheet } from '@iluisa/strata/kit';

export default function APaneButtonOnItsOwn() {
  // The folded form alone: a button that opens the pane in a drawer, for a
  // layout that never docks it.
  return (
    <PaneSheet label="Filters">
      <KeyValues variant="rows">
        <KeyValue label="State">Running</KeyValue>
        <KeyValue label="Zone">us-central1-b</KeyValue>
      </KeyValues>
    </PaneSheet>
  );
}
