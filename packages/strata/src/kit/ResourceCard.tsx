/**
 * `ResourceCard` — a destination you open: an environment, and any
 * other object a list shows as a place rather than as a row to compare.
 *
 * One anatomy, so every card of this kind reads the same way:
 *
 *   title                                    ● status
 *   one line: where it is
 *   [summary: a bar-only `StatusBar`, "2 blocked"]  (optional)
 *   label value · label value · label value      (2–4 facts)
 *   footer meta (faint)
 *
 * The whole card is one link (an `<a href>`, so it opens in a new tab and its
 * address can be copied); a plain click goes through `onOpen`. It is a subtle
 * plane with the 4px row radius and no shadow: a deployment destination may
 * use a subtle background plane. No ids, no namespaces and
 * no trust tags belong in it: an identifier is never the primary text.
 */
import type { ReactNode } from 'react';

export interface ResourceCardFact { label: string; value: ReactNode }

/**
 * @deprecated Since 0.2.0: use `Surface href=… title=… status=…`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function ResourceCard({
  title, href, onOpen, where, status, summary, facts = [], meta, as: Heading = 'h2', mark, badge, surface = 'plane', selected = false,
}: {
  title: string;
  /**
   * The mark of whoever made the thing (a `ProviderMark` or a `BrandMark`),
   * drawn before the title. Decorative: the title names it.
   */
  mark?: ReactNode;
  /** One `TypeTag` after the title: what kind of thing it is. */
  badge?: ReactNode;
  /**
   * `plane` (the default) is the subtle background plane of a destination.
   * `edge` is a white card with one hairline edge, for a long list of cards
   * read one after another, where stacked planes would read as one grey slab.
   */
  surface?: 'plane' | 'edge';
  href: string;
  onOpen?: () => void;
  /** One line: where this runs or lives ("Shared · us-east"). */
  where?: ReactNode;
  /** A `StatusTag`. */
  status?: ReactNode;
  /**
   * One line of how the thing's members stand, drawn above the facts: a
   * bar-only `StatusBar` and a word for what needs a person. Put nothing
   * interactive here; the whole card is the link.
   */
  summary?: ReactNode;
  /** Two to four facts; extras are dropped rather than wrapping the card. */
  facts?: ResourceCardFact[];
  /** Footer metadata: "reported 5 min ago". */
  meta?: ReactNode;
  /** The card title's heading level under the page's one h1. */
  as?: 'h2' | 'h3';
  /**
   * Marks the card as the one a readout beside the list is showing: the
   * selection tint and `aria-current`, like a selected `DataTable` row.
   */
  selected?: boolean;
}) {
  const shown = facts.slice(0, 4);
  return (
    <a
      href={href}
      data-resource-card
      aria-current={selected ? 'true' : undefined}
      onClick={(e) => {
        if (!onOpen || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onOpen();
      }}
      className={`flex h-full min-w-0 flex-col gap-3 s-corner-surface p-4 text-left no-underline text-ink transition-colors ${
        selected ? 'border border-edge-strong bg-accent-weak'
          : surface === 'edge' ? 'border border-edge bg-panel hover:border-edge-hover' : 'bg-sunken hover:bg-raised'}`}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          {/* With a badge the row wraps rather than truncating the name: a long
              model name on a phone stays readable, the badge moves down. */}
          <div className={`flex min-w-0 items-center gap-x-2 gap-y-1 ${badge ? 'flex-wrap' : ''}`}>
            {mark}
            <Heading className={`${badge ? 'min-w-0 break-words' : 'truncate'} text-base font-medium text-ink`}>{title}</Heading>
            {badge && <span className="shrink-0">{badge}</span>}
          </div>
          {where && <p className="mt-0.5 truncate text-sm text-ink-muted">{where}</p>}
        </div>
        {status && <span className="shrink-0">{status}</span>}
      </div>
      {summary && <div className="min-w-0">{summary}</div>}
      {shown.length > 0 && (
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
          {shown.map((f) => (
            <div key={f.label} className="flex min-w-0 items-baseline gap-1.5">
              <dt className="text-ink-faint">{f.label}</dt>
              <dd className="tabular-nums text-ink">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {meta && <p className="mt-auto text-xs text-ink-faint">{meta}</p>}
    </a>
  );
}
