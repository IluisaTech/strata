import { Progress } from '@iluisa/strata/kit';

// A session that uploads over fetch reports no bytes: without a value the bar is indeterminate.
export default function NoByteCount() {
  return (
    <div className="page-content-read">
      <Progress label="Uploading orders.csv" />
    </div>
  );
}
