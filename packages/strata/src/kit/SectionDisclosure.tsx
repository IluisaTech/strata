import { useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { flowHeight, motionReduced } from './motion';

/**
 * The one disclosure idiom.
 *
 * A right-pointing chevron that turns down when open, sitting on the content
 * edge, with the label after it. A trailing "⌄" reads as a dropdown next to
 * selects and breaks alignment across stacked disclosures. The HTML
 * `<details>`/`<summary>` marker leads too. Trailing chevrons are the
 * full-width accordion-row idiom (Radix Accordion); ours are inline section
 * labels.
 *
 * On the content edge: lucide's chevron draws inside a 24-unit box, so at
 * 16 px its ink starts about 4–5 px in. The glyph box takes `-ml-1` (−4 px),
 * so the ink, not the empty side bearing, meets the edge.
 *
 * The gap from the chevron's ink to its label: the closed glyph's ink is
 * x 8–16 of 24 units (`m9 18 6-6-6-6`, a 2-unit stroke), so a 16 px box has
 * 5.33 px of empty side bearing on each side; a plain 6 px gap would leave
 * 5.33 + 6 + the label's own side bearing ≈ 12–13 px of air. The box takes
 * the same pull on its right as on its left (`-mr`, 4/13 em, ≤ 4 px), and the
 * label's gap is 5 px: box model 5.33 − 4 + 5 = 6.33 px from ink to the
 * label's box (12 px label: 4.92 − 3.69 + 5 = 6.23), about 7 px to its ink.
 * A caller's own `gap` gets the same 4 px back.
 *
 * Every disclosure — `SectionDisclosure`, `DisclosureToggle`, the native
 * `<details>` `Disclosure` (Meta.tsx) and `ErrorDetails` — draws
 * this chevron and this label type, so they read as one control.
 */
export const DISCLOSURE_LABEL =
  'inline-flex max-w-full items-center gap-[0.3125rem] rounded-md text-left text-small font-medium text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent';

/**
 * The label of a disclosure that sits *in* a line — an error's "Details"
 * beside its way out ("← All boards"), a meta line's "More about this" — is
 * regular muted text, so the diagnostic toggle never outweighs the action
 * next to it. Medium ink (`DISCLOSURE_LABEL`) is for a disclosure that heads a
 * section.
 *
 * Its baseline is its text's: the label's items align on their baselines and
 * the chevron centres itself (`self-center`, set by this label). With
 * `items-center` the summary would have no baseline-aligned item, so its
 * baseline would be the chevron SVG's synthesised one (its bottom edge, CSS
 * Flexbox §8.5), 1 px high beside Retry.
 */
export const DISCLOSURE_LABEL_QUIET =
  'inline-flex max-w-full items-baseline gap-[0.3125rem] rounded-md text-left text-small font-normal text-ink-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent [&>[data-disclosure-chevron]]:self-center';

/**
 * The chevron's box scales with its label:
 * 16/13 em, so the kit label (`text-small`, 13 px) and a 14 px label keep the
 * 16 px chevron (capped at `max-*-4`), while a chat-sized 11–12 px summary
 * gets a 13.5–14.8 px one instead of a 16 px glyph towering over it. Floor
 * 12 px. The edge pull is the same 4/13 em, never more than 4 px.
 */
export const CHEVRON_BOX =
  'h-[1.2308em] w-[1.2308em] max-h-4 max-w-4 min-h-3 min-w-3 -ml-[min(0.3077em,0.25rem)] -mr-[min(0.3077em,0.25rem)]';

/**
 * The chevron. With `open` it follows that state (a button toggle); without
 * it, it follows the nearest enclosing `<details>` (`details[open]>summary`),
 * which a nested closed `<details>` inside an open one does not inherit.
 *
 * The chevron takes its cross-axis place from its label, never sets its own:
 * a `self-center` here would outrank a multi-line summary's `align-items:
 * flex-start` and pull the chevron off its title to the middle of the block. The quiet label
 * (an `items-baseline` row) centres it itself; `DISCLOSURE_LABEL` is
 * `items-center` already.
 */
export function DisclosureChevron({ open }: { open?: boolean }) {
  const turn = open === undefined ? '[details[open]>summary_&]:rotate-90' : open ? 'rotate-90' : '';
  return (
    <ChevronRight aria-hidden data-disclosure-chevron
      style={{ transitionDuration: 'var(--duration-quick)', transitionTimingFunction: 'var(--ease-move)' }}
      className={`${CHEVRON_BOX} shrink-0 text-ink-muted motion-safe:transition-transform ${turn}`} />
  );
}

/**
 * A disclosure toggle for content the caller places itself (a picker under a
 * "Where" row, "2 more settings" inside a form). It is a native button with
 * `aria-expanded`; pass `aria-controls` with the region's id. Use
 * `SectionDisclosure` when the toggle owns its content.
 */
export function DisclosureToggle({ open, onOpenChange, onClick, children, className = '', quiet = false, dense = false, ...rest }: {
  /** Whether the content is open; sets `aria-expanded` and turns the chevron. The toggle is always controlled. */
  open: boolean;
  /** Called with the next value on click, unless an `onClick` handler called `preventDefault()`. */
  onOpenChange?: (open: boolean) => void;
  /** The label, drawn after the chevron. */
  children: ReactNode;
  /**
   * Draws the quiet label (regular weight, muted, on the row's baseline) for
   * a toggle that sits in an action row ("Logs" beside Redeploy), so it never
   * outweighs the actions beside it. Default: the section-head label.
   */
  quiet?: boolean;
  /**
   * No 36px minimum height: the toggle is as tall as its label, for a summary row inside a dense list (a
   * tool-call row, an activity line). Default `false`.
   */
  dense?: boolean;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'type'>) {
  return (
    <button type="button" {...rest} aria-expanded={open} data-disclosure-toggle
      onClick={(e) => { onClick?.(e); if (!e.defaultPrevented) onOpenChange?.(!open); }}
      className={`${quiet ? DISCLOSURE_LABEL_QUIET : DISCLOSURE_LABEL} ${dense ? '' : 'min-h-9'} ${className}`}>
      <DisclosureChevron open={open} />
      {children}
    </button>
  );
}

/** Optional tools belong after the task. Closed sections do not mount their
 * content or start its reads. Required fields and failures stay outside. */
export function SectionDisclosure({ title, children, open, onOpenChange, defaultOpen = false, className = '' }: {
  /** The toggle's label. */
  title: string;
  /** No effect: the chevron's ink sits on the content edge at every width. Accepted so callers that pass it compile. */
  hang?: boolean;
  /** The content shown when open. It is not mounted while closed, so its reads do not start. */
  children: ReactNode;
  /** Controls the open state. Leave unset to let the section keep its own state from `defaultOpen`. */
  open?: boolean;
  /** Called with the next value whenever the toggle is clicked, controlled or not. */
  onOpenChange?: (open: boolean) => void;
  /** Whether an uncontrolled section starts open. Default `false`. */
  defaultOpen?: boolean;
  className?: string;
}) {
  const id = useId();
  const [localOpen, setLocalOpen] = useState(defaultOpen);
  // Opened by a press, the body eases in below the heading (`reveal`); open on arrival, it is simply there.
  const [pressed, setPressed] = useState(false);
  const expanded = open ?? localOpen;
  // A press eases the section's height between closed and open (`flowHeight`, `motion.ts`), so what is
  // below moves instead of jumping; a closing body is unmounted at once (its reads stop) and its picture
  // fades inside the clip. Measured at the press, applied in the commit that changes `expanded`.
  const sectionRef = useRef<HTMLElement>(null);
  const pending = useRef<{ from: number; next: boolean; picture: HTMLElement | null } | null>(null);
  useLayoutEffect(() => {
    const p = pending.current;
    pending.current = null;
    if (p && p.next === expanded && sectionRef.current) flowHeight(sectionRef.current, p.from, { picture: p.picture });
  });
  return (
    <section ref={sectionRef} className={className} data-section-disclosure>
      <DisclosureToggle open={expanded} aria-controls={id}
        onOpenChange={(next) => {
          const el = sectionRef.current;
          if (el && !motionReduced() && typeof el.animate === 'function') {
            const found = expanded ? document.getElementById(id) : null;
            const body = found && el.contains(found) ? found : null;
            let picture: HTMLElement | null = null;
            if (body && body.getBoundingClientRect().height > 0) {
              const sr = el.getBoundingClientRect();
              const br = body.getBoundingClientRect();
              picture = body.cloneNode(true) as HTMLElement;
              const s = picture.style;
              s.position = 'absolute';
              s.left = `${br.left - sr.left - el.clientLeft}px`;
              s.top = `${br.top - sr.top - el.clientTop}px`;
              s.width = `${br.width}px`;
              s.margin = '0';
              s.animation = 'none';
            }
            pending.current = { from: el.getBoundingClientRect().height, next, picture };
          }
          setPressed(true); setLocalOpen(next); onOpenChange?.(next);
        }}>
        {title}
      </DisclosureToggle>
      <div id={id} hidden={!expanded} data-motion={pressed && expanded ? 'reveal' : undefined} className="pt-3">
        {expanded ? children : null}
      </div>
    </section>
  );
}
