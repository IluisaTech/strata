import { LogView, type LogLine } from '@iluisa/strata/kit';

const t0 = Date.UTC(2026, 9, 30, 12, 0, 0);
const lines: LogLine[] = [
  { id: '1', ts: t0, text: 'Pulling image registry.acme.dev/payments:1.4.2' },
  { id: '2', ts: t0 + 2_000, text: 'Image pulled in 1.8s' },
  { id: '3', ts: t0 + 4_000, text: 'Starting server on :8080' },
  { id: '4', ts: t0 + 9_000, text: 'warning: connection pool at 80%', level: 'warn' },
  {
    id: '5',
    ts: t0 + 12_000,
    text: 'error: could not reach invoices: connection refused',
    level: 'error',
  },
  { id: '6', ts: t0 + 13_000, text: 'Retrying in 5s' },
];

export default function ARunLog() {
  return <LogView label="Run log" lines={lines} />;
}
