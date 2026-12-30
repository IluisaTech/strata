import { KeyValue, KeyValues, Timestamp } from '@iluisa/strata/kit';

export default function RelativeAndExact() {
  return (
    <KeyValues>
      <KeyValue label="Finished"><Timestamp value="2026-06-15T10:27:00Z" /></KeyValue>
      <KeyValue label="Created"><Timestamp value="2026-05-02" format="date" /></KeyValue>
      <KeyValue label="Rotated"><Timestamp value="2026-06-14T21:04:09Z" format="datetime" seconds zone="UTC" /></KeyValue>
    </KeyValues>
  );
}
