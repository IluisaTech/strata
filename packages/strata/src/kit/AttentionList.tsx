/**
 * `AttentionList` — what needs a person, one action per row.
 *
 * Each row names the thing, its state as a dot and a word, one sentence of
 * why, where it came from, and the one action that fixes it ("Rotate",
 * "Rerun with more memory", "Show how to connect"). There is no dismiss: a
 * row leaves when the thing is fixed. When an action reports success the row
 * is removed at once, before the next read confirms it. With nothing to do the
 * list draws nothing, or `empty` when given.
 */
import { useState, type ReactNode } from 'react';
import { Button, LinkButton } from './Button';
import { StatusTag } from './StatusTag';
import type { StatusState } from './status';

export interface AttentionItem {
  id: string;
  state: StatusState;
  /** Better words than the state's: "Credentials expire in 6 days". */
  stateLabel?: string;
  /** The thing: "invoices in prod", "rack-07". */
  title: ReactNode;
  /** One sentence of why: "OOMKilled 3 times in 1 h". */
  detail?: ReactNode;
  /** Where it came from: "Job · batch · Ada Park", or an `ActorLine`. */
  source?: ReactNode;
  /**
   * A second, quieter way in ("Logs" beside "Open run"), drawn as a ghost
   * small button before the action.
   */
  secondary?: { label: string; href?: string; onClick?: () => void };
  /** The one action. */
  action: {
    label: string;
    /** The one row that leads (a case that needs you): drawn as the primary button. */
    primary?: boolean;
    /** `ghost`: a quiet action ("Open") on a row that only points somewhere. Ignored with `primary`. */
    variant?: 'ghost';
    /** A navigation: the row stays until the next read. */
    href?: string;
    /**
     * Runs the fix. Resolving to anything but `false` removes the row; a
     * rejection keeps it and shows nothing here (the caller reports it).
     */
    onClick?: () => void | boolean | Promise<void | boolean>;
  };
}

const actionVariant = (item: AttentionItem) => (item.action.primary ? 'primary' : item.action.variant);

/**
 * @deprecated Since 0.2.0: use `List preset="attention"`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function AttentionList({
  items, title = 'Needs attention', hideTitle = false, showCount = false, noun = ['item', 'items'], empty, className = '', stack: stackAsked, as: Tag = 'h3',
}: {
  items: AttentionItem[];
  /** The list's heading. */
  title?: string;
  /** The heading's level: `h2` where the list is a page's first section (outline order). Default `h3`. */
  as?: 'h2' | 'h3';
  /**
   * Keep the heading for assistive tech only: the rows with no visible
   * title, where the page's own heading already says it.
   */
  hideTitle?: boolean;
  /**
   * Shows the count after the title ("· 3 items"). Off by default: the rows
   * already show how many there are.
   */
  showCount?: boolean;
  /** The count's noun, singular and plural. Default `['item', 'items']`. */
  noun?: [string, string];
  /** What to draw when nothing needs attention. Default: nothing. */
  empty?: ReactNode;
  /** @deprecated Ignored: rows fill the content column and never bleed. */
  bleed?: boolean;
  /**
   * Where a phone puts the actions: under the text (`true`) or beside it.
   * Decided from this list's own items by default; two lists on one page
   * pass one decision, `attentionStacks([...a, ...b])`, so they lay out
   * alike.
   */
  stack?: boolean;
  className?: string;
}) {
  const [done, setDone] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const shown = items.filter((i) => !done.includes(i.id));

  if (shown.length === 0) return empty ? <>{empty}</> : null;

  const run = async (item: AttentionItem) => {
    const fn = item.action.onClick;
    if (!fn) return;
    setBusy(item.id);
    try {
      const ok = await fn();
      if (ok !== false) setDone((d) => [...d, item.id]);
    } catch {
      // The caller owns the failure message; the row stays.
    } finally {
      setBusy(null);
    }
  };

  // On a phone the action sits beside the text when every action in the list
  // is short, and under it for every row when any is long — one layout per
  // list either way. Always stacking would cost a third of the first screen
  // for "Open".
  const stack = stackAsked ?? attentionStacks(shown);

  return (
    // One treatment: a section title, then its rows in one box, as a table's.
    <section aria-label={title} data-attention-list data-stack={stack ? 'phone' : undefined} className={`relative min-w-0 ${className}`}>
      <Tag className={hideTitle ? 'sr-only' : 'flex flex-wrap items-baseline gap-x-1.5 pb-1 text-sm font-semibold text-ink'}>
        <span>{title}</span>
        {showCount && (
          <span className="text-small font-normal tabular-nums text-ink-muted">
            <span aria-hidden>· </span><span className="sr-only">, </span>{shown.length} {shown.length === 1 ? noun[0] : noun[1]}
          </span>
        )}
      </Tag>
      <ul data-row-box>
        {shown.map((item) => (
          <li
            key={item.id}
            // A rule between rows; the box draws the outside.
            className={`flex min-w-0 gap-2 border-t border-edge py-2.5 first:border-t-0 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3 ${
              stack ? 'flex-col items-start' : 'flex-row items-start justify-between gap-x-3'}`}
          >
            <div className={`min-w-0 sm:w-auto sm:flex-[1_1_16rem] ${stack ? 'w-full' : 'flex-1'}`}>
              {/* One line of running text in one type. The state is an *inline* tag (no box, no size of
                  its own), so its word is 13 px on the title's baseline; the
                  "·" has one space each side (a no-break space before it, so
                  it never starts a line, and a breaking space after). */}
              {/* A hanging indent — a
                  wrapped title runs on under the state word, not back under
                  the dot (dot 6 px + its 6 px margin = 12 px). */}
              {/* `text-indent` inherits, and an inline-block or inline-flex
                  child (a kind chip, a TypeTag) would indent its own first line
                  by −12 px, sliding the chip's fill off its word. Every
                  descendant resets to 0 (strata.css
                  `[data-attention-row-title] *`); only the paragraph's own
                  first line hangs. */}
              <p className="min-w-0 break-words pl-3 -indent-3 text-small text-ink" data-attention-row-title>
                <span className="whitespace-nowrap">
                  <StatusTag inline state={item.state} label={item.stateLabel} />
                  {'\u00a0'}<span aria-hidden className="text-ink-faint">·</span>
                </span>
                {' '}<span data-attention-name className="font-medium text-ink">{item.title}</span>
              </p>
              {item.detail != null && <p className="mt-0.5 text-small text-ink-muted">{item.detail}</p>}
              {item.source != null && <p className="mt-0.5 text-xs text-ink-faint">{item.source}</p>}
            </div>
            {/* Stacked under the text on a phone, the row starts on the
                text's column. A leading ghost would put its label 12 px (its
                padding) right of that column while the outlined action drew
                its edge on it, so the outlined action leads on a phone and the
                ghost follows: the first visible edge is a drawn one. Wider
                screens keep the trailing primary. */}
            <div className={`flex shrink-0 items-center gap-2 ${stack ? '' : 'max-sm:-my-1'}`}>
            {item.secondary && (item.secondary.href ? (
              <LinkButton href={item.secondary.href} size="sm" variant="ghost" className={stack ? 'max-sm:order-last' : undefined} data-attention-secondary>{item.secondary.label}</LinkButton>
            ) : (
              <Button size="sm" variant="ghost" onClick={item.secondary.onClick} className={stack ? 'max-sm:order-last' : undefined} data-attention-secondary>{item.secondary.label}</Button>
            ))}
            {item.action.href ? (
              <LinkButton href={item.action.href} size="sm" variant={actionVariant(item)}>{item.action.label}</LinkButton>
            ) : (
              <Button size="sm" variant={actionVariant(item)} onClick={() => void run(item)} busy={busy === item.id} disabled={busy != null && busy !== item.id}>
                {item.action.label}
              </Button>
            )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Whether a phone stacks a list's actions under its text: when any row has a
 * second action or a long one ("Review 3 runs"). One answer per list — or,
 * given every list's items, one per page.
 */
export function attentionStacks(items: AttentionItem[]): boolean {
  return items.some((i) => !!i.secondary || i.action.label.length > 12);
}
