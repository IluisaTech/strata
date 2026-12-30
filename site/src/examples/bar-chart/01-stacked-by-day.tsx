import { BarChart, type ChartSeries } from '@iluisa/strata/kit';

const days = Array.from({ length: 14 }, (_, i) => Date.UTC(2026, 9, 1 + i));
const series: ChartSeries[] = [
  { id: 'compute', label: 'Compute', values: days.map((_, i) => 40 + ((i * 7) % 20)) },
  { id: 'storage', label: 'Storage', values: days.map((_, i) => 12 + ((i * 3) % 6)) },
  { id: 'egress', label: 'Egress', values: days.map((_, i) => 5 + ((i * 5) % 4)) },
];

export default function StackedByDay() {
  return (
    <BarChart
      as="h4"
      title="Usage by day"
      x={{ kind: 'time', values: days, timeZone: 'UTC', granularity: 'day' }}
      series={series}
      formatValue={(v) => `$${v}`}
    />
  );
}
