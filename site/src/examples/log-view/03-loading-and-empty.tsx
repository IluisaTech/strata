import { LogView } from '@iluisa/strata/kit';

export default function LoadingAndEmpty() {
  return (
    <div className="grid grid-cols-2 gap-4">
      <LogView label="Loading" lines={[]} loading />
      <LogView label="Empty" lines={[]} empty={<span>No lines in this range.</span>} />
    </div>
  );
}
