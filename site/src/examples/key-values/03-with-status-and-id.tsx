import { IdMeta, KeyValue, KeyValues, StatusTag } from '@iluisa/strata/kit';

export default function WithStatusAndId() {
  return (
    <KeyValues>
      <KeyValue label="State"><StatusTag state="running" /></KeyValue>
      <KeyValue label="Provider id"><IdMeta value="okta-acme" /></KeyValue>
      <KeyValue label="Protocol">SAML 2.0</KeyValue>
    </KeyValues>
  );
}
