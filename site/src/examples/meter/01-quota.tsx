import { Meter } from '@iluisa/strata/kit';

export default function Quota() {
  return (
    <div className="page-content-read space-y-3">
      <Meter label="CPU" value={2.5} max={8} valueText="2.5 of 8 cores" />
      <Meter label="Memory" value={14} max={16} valueText="14Gi of 16Gi" />
    </div>
  );
}
