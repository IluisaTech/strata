import { Sparkline } from '@iluisa/strata/kit';

const t0 = Date.UTC(2026, 8, 30, 12, 0);
const times = Array.from({ length: 48 }, (_, i) => t0 + i * 60_000);
const values = times.map((_, i) => Number((0.4 + 0.3 * Math.sin(i / 5)).toFixed(2)));

export default function BesideANumber() {
  return (
    <div className="page-content-read">
      <Sparkline title="Error rate, trend" x={times} values={values} formatValue={(v) => `${v}%`} />
    </div>
  );
}
