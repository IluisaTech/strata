import { Progress } from '@iluisa/strata/kit';

// Every byte is sent and the server is writing the file: there is no amount
// left to show, so the bar is indeterminate and the label names the phase.
export default function SavingToStorage() {
  return (
    <div className="page-content-read">
      <Progress label="Saving orders.csv to storage" />
    </div>
  );
}
