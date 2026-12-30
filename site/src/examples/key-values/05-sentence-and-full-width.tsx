import { KeyValue, KeyValues } from '@iluisa/strata/kit';

export default function SentenceAndFullWidth() {
  return (
    <div className="space-y-6">
      <KeyValues variant="sentence">
        <KeyValue label="Region">us-east</KeyValue>
        <KeyValue label="Nodes">3</KeyValue>
        <KeyValue label="GPU">8 × H100</KeyValue>
      </KeyValues>
      <KeyValues>
        <KeyValue label="Owner">Platform team</KeyValue>
        <KeyValue label="Created">12 Oct 2026</KeyValue>
        <KeyValue label="Description" span="full">
          The training pool for the fine-tuning runs; jobs queue here when the shared pool is full.
        </KeyValue>
      </KeyValues>
    </div>
  );
}
