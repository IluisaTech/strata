import { BarChart, type ChartSeries } from '@iluisa/strata/kit';
import { type ConfiguratorConfig } from './types';

// The demo data, written into the snippet as the same consts.
const days = Array.from({ length: 7 }, (_, i) => Date.UTC(2026, 9, 8 + i));
const series: ChartSeries[] = [
  { id: 'cpu', label: 'CPU hours', values: [42, 38, 51, 47, 55, 22, 19] },
  { id: 'gpu', label: 'GPU hours', values: [12, 16, 14, 20, 18, 6, 4] },
];
const DATA = `const days = Array.from({ length: 7 }, (_, i) => Date.UTC(2026, 9, 8 + i));
const series: ChartSeries[] = [
  { id: 'cpu', label: 'CPU hours', values: [42, 38, 51, 47, 55, 22, 19] },
  { id: 'gpu', label: 'GPU hours', values: [12, 16, 14, 20, 18, 6, 4] },
];`;

export const config: ConfiguratorConfig = {
  slug: 'bar-chart',
  tag: 'BarChart',
  imports: "import { BarChart, type ChartSeries } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', required: true, kind: 'text', default: 'Compute by day' },
    { name: 'layout', kind: 'enum', options: ['stacked', 'grouped'], default: 'stacked' },
    { name: 'orientation', kind: 'enum', options: ['vertical', 'horizontal'], default: 'vertical' },
    { name: 'patterns', kind: 'boolean', default: false },
  ],
  fixed: ["x={{ kind: 'time', values: days, timeZone: 'UTC', granularity: 'day' }}", 'series={series}'],
  render: (v) => (
    <div className="w-[32rem]">
      <BarChart
        title={String(v.title)}
        x={{ kind: 'time', values: days, timeZone: 'UTC', granularity: 'day' }}
        series={series}
        layout={v.layout as 'stacked' | 'grouped'}
        orientation={v.orientation as 'vertical' | 'horizontal'}
        patterns={v.patterns === true}
      />
    </div>
  ),
  wrap: (jsx) => `${DATA}\n\nexport default function Compute() {\n  return (\n${jsx.split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
};
