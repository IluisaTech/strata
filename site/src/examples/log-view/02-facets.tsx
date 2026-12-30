import { LogView, type LogLine } from '@iluisa/strata/kit';

const t0 = Date.UTC(2026, 9, 30, 12, 0, 0);
const lines: LogLine[] = Array.from({ length: 8 }, (_, i) => ({
  id: String(i),
  ts: t0 + i * 1_500,
  text: i === 5 ? 'error: request timed out after 30s' : `GET /api/orders 200 ${12 + i}ms`,
  facets: { replica: i % 2 === 0 ? 'web-1' : 'web-2' },
}));

export default function Facets() {
  return (
    <LogView
      label="App log"
      lines={lines}
      facets={[
        {
          key: 'replica',
          label: 'Replica',
          values: [
            { value: 'web-1', label: 'web-1' },
            { value: 'web-2', label: 'web-2' },
          ],
        },
      ]}
    />
  );
}
