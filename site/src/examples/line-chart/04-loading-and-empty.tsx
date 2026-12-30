import { LineChart } from '@iluisa/strata/kit';

export default function LoadingAndEmpty() {
  return (
    <div className="grid grid-cols-2 gap-4">
      <LineChart as="h4" title="Loading" x={{ kind: 'time', values: [] }} series={[]} loading />
      <LineChart
        as="h4"
        title="Empty"
        x={{ kind: 'time', values: [] }}
        series={[]}
        emptyMessage="No samples in this range."
      />
    </div>
  );
}
