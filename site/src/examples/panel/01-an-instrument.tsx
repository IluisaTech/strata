import { KeyValue, KeyValues, StatusTag, Surface } from '@iluisa/strata/kit';

export default function AnInstrument() {
  return (
    <Surface
      title="pretrain-7b"
      status={<StatusTag state="running" />}
      description="Running on 17 of 20 nodes · 2 join in 15 min"
      className="page-content-read"
    >
      <KeyValues variant="rows">
        <KeyValue label="Step">2,720 of 12,800</KeyValue>
        <KeyValue label="Tokens/s">2.54 M</KeyValue>
        <KeyValue label="Finish">est. 6 h 20 min</KeyValue>
      </KeyValues>
    </Surface>
  );
}
