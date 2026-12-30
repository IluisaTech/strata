/**
 * `UptimeBar`: three short segments beside an uptime figure — how each of the
 * last few days (or any few periods) went, at a glance, in a table cell.
 *
 * Each segment takes the tone of its state — the same four words as an
 * availability strip: up, degraded, down, and no calls (which is not a state,
 * so it is the strong edge, not a tone). Colour never carries it alone: the
 * whole bar is one image whose name says every segment in words
 * ("Oct 7: up, 99.9% answered; Oct 8: degraded, 91.2% answered; …").
 *
 * Side-effect free and outside the first paint.
 */
export type UptimeState = 'up' | 'degraded' | 'down' | 'idle';

export interface UptimeSegment {
  state: UptimeState;
  /** The segment in words, for the image's name ("Oct 7: up, 99.9% answered"). */
  label: string;
}

const FILL: Record<UptimeState, string> = {
  up: 'bg-success',
  degraded: 'bg-warning',
  down: 'bg-danger',
  idle: 'bg-fill-strong',
};

export function UptimeBar({ segments, label, className = '' }: {
  segments: UptimeSegment[];
  /** What the segments are ("Anthropic, last 3 days"). */
  label: string;
  className?: string;
}) {
  const name = `${label}: ${segments.map((s) => s.label).join('; ')}`;
  return (
    <span role="img" aria-label={name} title={name} data-uptime-bar className={`inline-flex h-3.5 shrink-0 items-stretch gap-0.5 ${className}`}>
      {segments.map((s, i) => (
        <span key={i} data-state={s.state} className={`w-1.5 rounded-sm ${FILL[s.state]}`} />
      ))}
    </span>
  );
}
