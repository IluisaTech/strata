import { KeyValue, KeyValues } from '@iluisa/strata/kit';

export default function Rows() {
  return (
    <div className="page-content-read">
      <KeyValues variant="rows">
        <KeyValue label="Code">acme/pretrain @ 4e1c9a2</KeyValue>
        <KeyValue label="GPUs">17 × 8 B300</KeyValue>
        <KeyValue label="Billed">$2,975</KeyValue>
        <KeyValue label="Cap">$14,000</KeyValue>
      </KeyValues>
    </div>
  );
}
