/**
 * Callout. A dismissible note in the flow of a page. Drawn with the kit's shapes, not only its tokens:
 *  - the dismiss is the kit's icon button, with a name and a real target.
 */
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';
import { TONE_DOT, TONE_TEXT, type Tone } from './Surfaces';

/**
 * A sentence the page wants you to read, in a plain bordered box.
 *
 * The box is the same for every tone: the panel and one even border, as wide as
 * its place (on a page, as wide as the table under it). No tint and no edge
 * rule. The tone colours only the icon, or a status dot when there is none.
 * The dismiss is the kit's icon button (`size="icon-sm"`), with a name and a
 * real hit target, not a bare `×` glyph.
 */
export function Callout({
  tone = 'neutral', icon, title, onDismiss, className = '', children,
}: {
  /** The colour of the icon or dot: `success`, `danger`, `warning`, `info`, `violet` or `neutral` (default, no dot). */
  tone?: Tone;
  /** `rule` is deprecated and draws the same panel as `box`; the value stays so callers keep compiling. */
  variant?: 'box' | 'rule';
  /** A leading glyph, drawn in the tone's colour. */
  icon?: ReactNode;
  /**
   * A short bold first line: what happened, before why.
   */
  title?: ReactNode;
  /** Shows a Dismiss icon button at the top right, which calls this. Omit it for a callout that stays. */
  onDismiss?: () => void;
  className?: string;
  /** The message, in muted body text under the title. */
  children: ReactNode;
}) {
  return (
    <div data-callout={tone} className={`flex items-start gap-2.5 rounded-lg border border-edge bg-panel px-3 py-2.5 text-small text-ink-muted ${className}`}>
      {icon
        ? <span className={`shrink-0 mt-0.5 ${TONE_TEXT[tone]}`}>{icon}</span>
        : tone !== 'neutral' && <span aria-hidden data-callout-dot className={`shrink-0 mt-2 h-1.5 w-1.5 rounded-full ${TONE_DOT[tone]}`} />}
      <div className="flex-1 min-w-0 leading-relaxed">
        {title && <p className="font-medium text-ink">{title}</p>}
        {children}
      </div>
      {onDismiss && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="-mr-1 -mt-1"
          icon={<X className="w-3.5 h-3.5" />}
        />
      )}
    </div>
  );
}
