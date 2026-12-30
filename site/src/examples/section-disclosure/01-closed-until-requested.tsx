import { KeyValue, KeyValues, SectionDisclosure } from '@iluisa/strata/kit';

export default function ClosedUntilRequested() {
  return (
    <SectionDisclosure title="Build diagnostics">
      <KeyValues>
        <KeyValue label="Runner">Shared runner</KeyValue>
        <KeyValue label="Queue time">12 seconds</KeyValue>
      </KeyValues>
    </SectionDisclosure>
  );
}
