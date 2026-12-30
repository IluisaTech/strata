import { Progress, formatTransferBytes } from '@iluisa/strata/kit';

const loaded = 44_145_049;
const total = 157_286_400;
const bytesPerSecond = 3_355_443;

export default function Sending() {
  const secondsLeft = Math.ceil((total - loaded) / bytesPerSecond);
  return (
    <div className="page-content-read">
      <Progress
        label="Uploading orders.csv"
        value={Math.round((loaded / total) * 100)}
        eta={`${formatTransferBytes(loaded)} of ${formatTransferBytes(total)} · about ${secondsLeft} s left`}
      />
    </div>
  );
}
