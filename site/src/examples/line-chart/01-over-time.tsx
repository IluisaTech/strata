import { LineChart, type LineSeries } from '@iluisa/strata/kit';

const t0 = Date.UTC(2026, 8, 30, 12, 0);
const times = Array.from({ length: 48 }, (_, i) => t0 + i * 60_000);
const wave = (base: number, amp: number, phase: number) =>
  times.map((_, i) => Math.round(base + amp * Math.sin(i / 5 + phase)));

const series: LineSeries[] = [{ id: 'rpm', label: 'Requests', values: wave(120, 30, 0) }];

export default function OverTime() {
  return (
    <LineChart
      as="h4"
      title="Requests per minute"
      x={{ kind: 'time', values: times, timeZone: 'UTC' }}
      series={series}
      area
    />
  );
}
