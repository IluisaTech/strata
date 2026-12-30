import { Button, KeyValue, KeyValues, Section } from '@iluisa/strata/kit';

export default function WeightsAndNesting() {
  return (
    <Section
      title="Access"
      description="Who can reach this environment and how."
      actions={<Button size="sm">Edit</Button>}
    >
      <div className="grid grid-cols-2 gap-8">
        <Section title="Members" count={3} weight="group">
          <KeyValues variant="rows">
            <KeyValue label="Admins">Ada Lovelace</KeyValue>
            <KeyValue label="Members">Grace Hopper, Lee Wong</KeyValue>
          </KeyValues>
        </Section>
        <Section title="Network" weight="legend">
          <KeyValues variant="rows">
            <KeyValue label="Ingress">Public, TLS</KeyValue>
            <KeyValue label="Egress">Allow list (4)</KeyValue>
          </KeyValues>
        </Section>
      </div>
    </Section>
  );
}
