import { Button, KeyValue, KeyValues, Section } from '@iluisa/strata/kit';

export default function ASectionWithItsBody() {
  return (
    <Section title="Connection" actions={<Button size="sm">Edit</Button>}>
      <KeyValues>
        <KeyValue label="Host">db.internal:5432</KeyValue>
        <KeyValue label="Database">invoices</KeyValue>
        <KeyValue label="Pool">20 connections</KeyValue>
      </KeyValues>
    </Section>
  );
}
