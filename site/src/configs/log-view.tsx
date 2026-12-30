import { LogView, type LogLine } from '@iluisa/strata/kit';
import { type ConfiguratorConfig } from './types';

// The demo data, written into the snippet as the same consts.
const t0 = Date.UTC(2026, 9, 30, 12, 0, 0);
const lines: LogLine[] = [
  { id: '1', ts: t0, text: 'Pulling image registry.acme.dev/payments:1.4.2' },
  { id: '2', ts: t0 + 2_000, text: 'Image pulled in 1.8s' },
  { id: '3', ts: t0 + 4_000, text: 'Starting server on :8080' },
  { id: '4', ts: t0 + 9_000, text: 'warning: connection pool at 80%', level: 'warn' },
  { id: '5', ts: t0 + 12_000, text: 'error: could not reach invoices: connection refused', level: 'error' },
  { id: '6', ts: t0 + 13_000, text: 'Retrying in 5s' },
];
const DATA = `const t0 = Date.UTC(2026, 9, 30, 12, 0, 0);
const lines: LogLine[] = [
  { id: '1', ts: t0, text: 'Pulling image registry.acme.dev/payments:1.4.2' },
  { id: '2', ts: t0 + 2_000, text: 'Image pulled in 1.8s' },
  { id: '3', ts: t0 + 4_000, text: 'Starting server on :8080' },
  { id: '4', ts: t0 + 9_000, text: 'warning: connection pool at 80%', level: 'warn' },
  { id: '5', ts: t0 + 12_000, text: 'error: could not reach invoices: connection refused', level: 'error' },
  { id: '6', ts: t0 + 13_000, text: 'Retrying in 5s' },
];`;

export const config: ConfiguratorConfig = {
  slug: 'log-view',
  tag: 'LogView',
  imports: "import { LogView, type LogLine } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', kind: 'text', default: 'Run log' },
    { name: 'live', kind: 'boolean', default: false },
    { name: 'loading', kind: 'boolean', default: false },
  ],
  fixed: ['lines={lines}'],
  render: (v) => (
    <div className="w-full max-w-2xl">
      <LogView lines={lines} label={v.label === '' ? undefined : String(v.label)} live={v.live === true} loading={v.loading === true} />
    </div>
  ),
  wrap: (jsx) => `${DATA}\n\nexport default function RunLog() {\n  return (\n${jsx.split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
};
