import { StatusDot } from '@iluisa/strata/kit';

export default function StatusDotExample() {
  return (
    <div className="flex flex-wrap items-center gap-4 text-sm text-ink">
      <span className="inline-flex items-center gap-1.5">
        <StatusDot state="running" />
        wg-edge-1
      </span>
      <span className="inline-flex items-center gap-1.5">
        <StatusDot state="failed" />
        wg-edge-2
      </span>
      <span className="inline-flex items-center gap-2">
        <StatusDot state="degraded" size="md" />
        Degraded
      </span>
    </div>
  );
}
