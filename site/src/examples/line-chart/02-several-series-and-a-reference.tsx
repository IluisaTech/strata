import { LineChart, type LineSeries } from '@iluisa/strata/kit';

const t0 = Date.UTC(2026, 8, 30, 12, 0);
const times = Array.from({ length: 48 }, (_, i) => t0 + i * 60_000);
const wave = (base: number, amp: number, phase: number) =>
  times.map((_, i) => Math.round(base + amp * Math.sin(i / 6 + phase)));

const series: LineSeries[] = [
  { id: 'api', label: 'api', values: wave(80, 20, 0) },
  { id: 'web', label: 'web', values: wave(55, 12, 1.5) },
  { id: 'worker', label: 'worker', values: wave(30, 8, 3) },
  { id: 'slo', label: 'SLO', values: times.map(() => 120), reference: true, endLabel: 'SLO 120' },
];

export default function SeveralSeriesAndAReference() {
  return (
    <LineChart
      as="h4"
      title="Latency by service"
      x={{ kind: 'time', values: times, timeZone: 'UTC' }}
      series={series}
      zero
      formatValue={(v) => `${v} ms`}
    />
  );
}
