import { BarChart, type ChartSeries } from '@iluisa/strata/kit';

const days = Array.from({ length: 7 }, (_, i) => Date.UTC(2026, 9, 8 + i));
const series: ChartSeries[] = [
  { id: 'cpu', label: 'CPU hours', values: [42, 38, 51, 47, 55, 22, 19] },
  { id: 'gpu', label: 'GPU hours', values: [12, 16, 14, 20, 18, 6, 4] },
];

export default function Grouped() {
  return (
    <BarChart
      as="h4"
      title="Compute"
      layout="grouped"
      x={{ kind: 'time', values: days, timeZone: 'UTC', granularity: 'day' }}
      series={series}
    />
  );
}
