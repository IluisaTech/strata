/**
 * `SectionCard` — a section of a long reference page: a glyph and a title, one muted line
 * about what the numbers mean, and then the section's content in **one**
 * bordered 4px card. Framing each section's figures lets a long page read as
 * a stack of answers.
 *
 * Rules it keeps:
 *  - **One frame.** It may hold `StatTile`s and `ChartCard`s (one edge
 *    inside it) and flat tables (hairlines only), never another
 *    `SectionCard` — so no box ever has more than one bordered ancestor.
 *  - **An empty state is never fenced.** `bare` drops the frame, for the
 *    section whose read failed or found nothing: the sentence sits on the
 *    canvas where the content would have been.
 *  - **No shadow, 4px radius**: a purposeful task group, not a floating thing.
 *  - **A table runs edge to edge of the card**, as it does of the page: the
 *    card sets `--gutter` to its own padding, so the full-bleed table rule
 *    (`.dt`) stops at the card's border and its outer cells line up with the
 *    card's content.
 *  - **Its siblings follow it.** A non-bare
 *    card carries `data-section-boxed`; a `DataTable` that is its sibling
 *    (directly, or under a `DetailSection` heading) is boxed by CSS with the
 *    same border, radius, fill and padding, so a page of bordered sections
 *    has no lone full-bleed table. Better still, put the table in its own
 *    `SectionCard` so its heading matches too.
 *  - The line under the title is capped at about 65 characters a line, so it
 *    reads as one thought and not as a banner across a 1920 px page.
 *
 * Side-effect free and outside the first paint.
 */
import type { ReactNode } from 'react';
import { useAbout } from './Surfaces';

/**
 * @deprecated Since 0.2.0: use `Surface title=… description=… actions=…`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function SectionCard({
  id, title, icon, description, action, bare = false, className = '', children, explain, ...rest
}: {
  /** The anchor an on-this-page nav jumps to; the heading is `${id}-title`. */
  id: string;
  title: ReactNode;
  /** A monochrome glyph in the muted ink, 16 px. Decorative. */
  icon?: ReactNode;
  /** One muted line about the section's figures. Behind the "?" unless it is a fact, a status or a consequence (see `explainsInline`). */
  description?: ReactNode;
  explain?: 'toggle' | 'inline';
  /** A control that belongs to the whole section, at the heading's right. */
  action?: ReactNode;
  /** Content on the canvas, no frame: a loading, failed or empty section. */
  bare?: boolean;
  className?: string;
  children: ReactNode;
} & { [data: `data-${string}`]: string | boolean | undefined }) {
  const about = useAbout(description, explain);
  return (
    <section id={id} aria-labelledby={`${id}-title`} data-section-card data-section-boxed={bare ? undefined : true} className={`scroll-mt-4 ${className}`} {...rest}>
      {/* With an action, the row is top-aligned and the title line and the
          action box share one 32 px line box, centred — `items-end` would sit
          a 29 px control 4.5 px above the 14 px title's centre. Without one,
          the title line keeps its height. */}
      <div className={`mb-block flex flex-wrap ${action ? 'items-start' : 'items-end'} justify-between gap-x-4 gap-y-2`}>
        <div className="min-w-0">
          <div className={`flex min-w-0 items-center gap-1 ${action ? 'min-h-8' : ''}`} data-section-title-row>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-sm font-semibold text-ink">
              {icon && <span aria-hidden className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-ink-muted">{icon}</span>}
              {title}
            </h2>
            {about.button}
          </div>
          {about.paragraph('mt-1 max-w-[65ch] text-small text-ink-muted')}
        </div>
        {action && <div className="flex min-h-8 shrink-0 flex-wrap items-center gap-2" data-section-action>{action}</div>}
      </div>
      {bare ? children : (
        <div data-section-card-body className="min-w-0 s-corner-surface border border-edge bg-panel p-4 [--gutter:1rem] [--table-bg:var(--bg-surface)] sm:p-5 sm:[--gutter:1.25rem]">
          {children}
        </div>
      )}
    </section>
  );
}
