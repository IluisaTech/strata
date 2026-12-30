import { LineChart, type ChartMarker, type LineSeries } from '@iluisa/strata/kit';

const minutes = Array.from({ length: 42 }, (_, i) => i * 10);
const training = minutes.map((t) => (t < 20 ? 0 : t < 260 ? 19 : t < 280 ? 0 : t < 380 ? 20 : 0));
const joining = minutes.map((t) => (t < 20 ? 17 : t >= 260 && t < 280 ? 19 : 0));

const series: LineSeries[] = [
  { id: 'training', label: 'Training', values: training, tone: 'info' },
  { id: 'joining', label: 'Checking, joining, restarting', values: joining, tone: 'violet' },
  {
    id: 'target',
    label: 'Target',
    values: minutes.map(() => 20),
    reference: true,
    endLabel: 'target 20',
  },
];
const markers: ChartMarker[] = [
  { x: 20, label: 'training starts' },
  { x: 260, label: 'node lost', tone: 'danger' },
];
const hm = (v: number) =>
  v < 60 ? `${v} min` : `${Math.floor(v / 60)} h${v % 60 ? ` ${v % 60} min` : ''}`;

export default function StepsStackedWithMarkers() {
  return (
    <LineChart
      as="h4"
      title="Nodes held"
      x={{ kind: 'linear', values: minutes, format: hm, ticks: [0, 60, 120, 180, 240, 300, 360] }}
      series={series}
      curve="step"
      stacked
      markers={markers}
      formatValue={(v) => `${v} nodes`}
    />
  );
}
