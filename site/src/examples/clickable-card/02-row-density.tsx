import { Surface } from '@iluisa/strata/kit';

export default function RowDensity() {
  return (
    <div className="page-content-read space-y-2">
      <Surface density="row" onClick={() => {}}>payments</Surface>
      <Surface density="row" selected onClick={() => {}}>invoices</Surface>
      <Surface density="row" disabled onClick={() => {}}>archive (read only)</Surface>
    </div>
  );
}
