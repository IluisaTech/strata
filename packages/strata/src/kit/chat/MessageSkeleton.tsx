/**
 * Placeholder messages the shape of the ones coming (an avatar, a name line,
 * one or two text lines), so the timeline does not jump when they land. The
 * region is busy and says "Loading messages…" once; the shapes are inert.
 */
import { ANNOUNCER, SkeletonBar } from '../state';

const WIDTHS = [['w-24', 'w-4/5', ''], ['w-20', 'w-3/5', 'w-2/5'], ['w-28', 'w-2/3', ''], ['w-16', 'w-1/2', 'w-3/4']];

export interface MessageSkeletonProps {
  /** How many placeholder messages to draw. Defaults to 4. */
  rows?: number;
  /** What a screen reader hears. Defaults to "Loading messages…". */
  label?: string;
  className?: string;
}

/** Message-shaped placeholders. See the module comment. */
export function MessageSkeleton({ rows = 4, label = 'Loading messages…', className = '' }: MessageSkeletonProps) {
  return (
    <div className={`strata-msg-skeleton ${className}`} aria-busy="true">
      <span className="sr-only" role="status" style={ANNOUNCER}>{label}</span>
      {Array.from({ length: rows }).map((_, i) => {
        const [name, line1, line2] = WIDTHS[i % WIDTHS.length];
        return (
          <div key={i} className="strata-msg" aria-hidden data-skeleton-message>
            <div className="strata-msg__gutter"><span className="strata-msg-skeleton__avatar" /></div>
            <div className="strata-msg__body strata-msg-skeleton__body">
              <SkeletonBar className={name} tall />
              <SkeletonBar className={line1} />
              {line2 && <SkeletonBar className={line2} />}
            </div>
          </div>
        );
      })}
    </div>
  );
}
