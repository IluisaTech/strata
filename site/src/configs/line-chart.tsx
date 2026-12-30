import { LineChart, type LineSeries } from '@iluisa/strata/kit';
import { UNSET, type ConfiguratorConfig } from './types';

// The demo data, written into the snippet as the same consts.
const t0 = Date.UTC(2026, 8, 30, 12, 0);
const times = Array.from({ length: 36 }, (_, i) => t0 + i * 60_000);
const series: LineSeries[] = [
  { id: 'api', label: 'api', values: times.map((_, i) => Math.round(80 + 20 * Math.sin(i / 5))) },
  { id: 'web', label: 'web', values: times.map((_, i) => Math.round(50 + 12 * Math.sin(i / 5 + 1.5))) },
];
const DATA = `const t0 = Date.UTC(2026, 8, 30, 12, 0);
const times = Array.from({ length: 36 }, (_, i) => t0 + i * 60_000);
const series: LineSeries[] = [
  { id: 'api', label: 'api', values: times.map((_, i) => Math.round(80 + 20 * Math.sin(i / 5))) },
  { id: 'web', label: 'web', values: times.map((_, i) => Math.round(50 + 12 * Math.sin(i / 5 + 1.5))) },
];`;

type Curve = 'step' | 'linear' | 'smooth';

export const config: ConfiguratorConfig = {
  slug: 'line-chart',
  tag: 'LineChart',
  imports: "import { LineChart, type LineSeries } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', required: true, kind: 'text', default: 'Latency by service' },
    { name: 'curve', kind: 'enum', options: [UNSET, 'linear', 'smooth', 'step'], default: UNSET },
    { name: 'variant', kind: 'enum', options: ['full', 'spark'], default: 'full' },
    { name: 'area', kind: 'boolean', default: false },
    { name: 'stacked', kind: 'boolean', default: false },
    { name: 'zero', kind: 'boolean', default: false },
  ],
  fixed: ["x={{ kind: 'time', values: times, timeZone: 'UTC' }}", 'series={series}'],
  render: (v) => (
    <div className="w-[32rem]">
      <LineChart
        title={String(v.title)}
        x={{ kind: 'time', values: times, timeZone: 'UTC' }}
        series={series}
        curve={v.curve === UNSET ? undefined : (v.curve as Curve)}
        variant={v.variant as 'full' | 'spark'}
        area={Boolean(v.area)}
        stacked={Boolean(v.stacked)}
        zero={Boolean(v.zero)}
      />
    </div>
  ),
  wrap: (jsx) => `${DATA}\n\nexport default function Latency() {\n  return (\n${jsx.split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
};
