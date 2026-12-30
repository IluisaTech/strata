import { KeyValue, KeyValues, SectionDisclosure } from '@iluisa/strata/kit';

export default function OpenByDefault() {
  return (
    <SectionDisclosure title="Environment details" defaultOpen>
      <KeyValues>
        <KeyValue label="Region">US East</KeyValue>
        <KeyValue label="Network">Private</KeyValue>
      </KeyValues>
    </SectionDisclosure>
  );
}
