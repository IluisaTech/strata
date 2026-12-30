/**
 * Records as rows, each with one action.
 *
 * One list replaces what `AttentionList` (what needs you, worst first), `CheckList`
 * (steps that pass or fail), `DiffRows` (what a change does), `ReorderList`
 * (an order a person sets) and inbox and feed rows each draw. Every row has
 * the same four slots — **lead** (a dot, a mark, a glyph), **title**, **meta**
 * (one muted line) and **action** (one control, at the right) — and a preset
 * fills the lead from the item:
 *
 *  - `attention`: a tone dot (`tone`), the title as the link;
 *  - `checks`: ✓ ✗ ⊖ or the under-way ring, from `check`;
 *  - `diff`: + ~ − from `change`, the title in mono;
 *  - `feed`: a small initial (`actor`) and the time (`at`) at the right.
 *
 * Use a `DataTable` when the reader compares records across fields; a List
 * is for scanning down one column and acting on one row.
 *
 * `state` draws its own placeholder rows (a lead dot, a title bar and a meta
 * bar) and the empty, failed and refused messages inside its frame.
 */
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, Check, CircleDashed, MinusCircle, X } from 'lucide-react';
import { Button } from './Button';
import { useKit } from './KitProvider';
import { Progress } from './Progress';
import { StateMessage } from './StateMessage';
import { TONE_DOT, type Tone } from './Surfaces';
import {
  BACKGROUND_SENTENCE, PlaceholderPart, RefreshLine, RegionStatus, SkeletonBar, busyProps, useRegionState, type KitState,
} from './state';

export type ListPreset = 'attention' | 'checks' | 'diff' | 'feed';
export type ListCheck = 'passed' | 'failed' | 'waived' | 'checking' | 'waiting';
export type ListChange = 'added' | 'changed' | 'removed';

export interface ListItem {
  id: string;
  title: ReactNode;
  /** One muted line under the title. */
  meta?: ReactNode;
  /** The lead slot, drawn as given (a preset fills it otherwise). */
  lead?: ReactNode;
  /** One control at the right (a `Button size="sm"`, a `Menu`). */
  action?: ReactNode;
  /** The row's address: the title becomes a link. */
  href?: string;
  /** The row's action: the title becomes a button. */
  onSelect?: () => void;
  /** `grouped`: the group heading this row sits under. */
  group?: string;
  /** `attention`: the dot's tone. */
  tone?: Tone;
  /** `checks`: the step's state. */
  check?: ListCheck;
  /** `diff`: what the change does to this row. */
  change?: ListChange;
  /** `feed`: who did it (the initial is drawn from it). */
  actor?: string;
  /** `feed`: when, as words ("4 min ago"), at the right. */
  at?: ReactNode;
}

export interface ListProps {
  /** The rows, in display order. Each `id` must be unique. */
  items: ListItem[];
  /** Names the list for assistive technology: "Needs you", "Checks". */
  label: string;
  /**
   * How each row's lead is filled from its item: `attention` (a tone dot from
   * `tone`), `checks` (a mark from `check`), `diff` (+ ~ − from `change`,
   * the title in mono) or `feed` (an initial from `actor`, the time `at` at
   * the right). Without a preset the lead is `lead` as given, or a tone dot
   * when the item has `tone`.
   */
  preset?: ListPreset;
  /** Group rows under their `group` heading, in first-seen order. */
  grouped?: boolean;
  /** Up and down buttons on each row; `onReorder` gets the new order of ids. */
  reorderable?: boolean;
  /** Called with every row's id in the new order after an up or down press. The list does not reorder `items` itself. */
  onReorder?: (ids: string[]) => void;
  /** Tighter rows, for a list inside a box beside other content. */
  dense?: boolean;
  /** The list's state; inside an `AsyncRegion` the region's is used when unset. */
  state?: KitState;
  /** The read failed: the list shows the failure, with Retry when `onRetry` is set, in place of its rows. */
  error?: unknown;
  /** Called by the Retry button shown with a failed read. */
  onRetry?: () => void;
  /** What to say when there are no rows. A bare string is fine. */
  empty?: ReactNode;
  /** How many placeholder rows `state="loading"` draws. */
  placeholderRows?: number;
  className?: string;
}

const CHECK_WORD: Record<ListCheck, string> = { passed: 'Passed', failed: 'Failed', waived: 'Waived', checking: 'Checking', waiting: 'Waiting' };
const CHANGE_WORD: Record<ListChange, string> = { added: 'Added', changed: 'Changed', removed: 'Removed' };

function CheckMark({ check }: { check: ListCheck }) {
  const cls = 'h-3.5 w-3.5 shrink-0';
  if (check === 'passed') return <Check aria-hidden className={`${cls} text-success`} />;
  if (check === 'failed') return <X aria-hidden className={`${cls} text-danger`} />;
  if (check === 'waived') return <MinusCircle aria-hidden className={`${cls} text-warning`} />;
  if (check === 'checking') return <CircleDashed aria-hidden className={`${cls} text-violet`} />;
  return <span aria-hidden className="block h-2 w-2 rounded-full border border-edge-strong" />;
}

function ChangeMark({ change }: { change: ListChange }) {
  const glyph = change === 'added' ? '+' : change === 'removed' ? '−' : '~';
  const tone = change === 'added' ? 'text-success' : change === 'removed' ? 'text-danger' : 'text-warning';
  return <span aria-hidden className={`font-mono text-sm font-semibold leading-none ${tone}`}>{glyph}</span>;
}

function initialOf(name: string): string {
  return (name.trim().charAt(0) || '?').toUpperCase();
}

function leadOf(item: ListItem, preset?: ListPreset): { node: ReactNode; said?: string } {
  if (item.lead !== undefined) return { node: item.lead };
  if (preset === 'attention' || (!preset && item.tone)) {
    return { node: <span aria-hidden className={`block h-2 w-2 rounded-full ${TONE_DOT[item.tone ?? 'neutral']}`} /> };
  }
  if (preset === 'checks' && item.check) return { node: <CheckMark check={item.check} />, said: CHECK_WORD[item.check] };
  if (preset === 'diff' && item.change) return { node: <ChangeMark change={item.change} />, said: CHANGE_WORD[item.change] };
  if (preset === 'feed' && item.actor) {
    return {
      node: <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-neutral-bg text-xs font-medium text-ink-muted">{initialOf(item.actor)}</span>,
    };
  }
  return { node: null };
}

function Title({ item, mono }: { item: ListItem; mono: boolean }) {
  const { Link } = useKit();
  const cls = `min-w-0 text-left text-sm text-ink ${mono ? 'font-mono' : ''}`;
  if (item.href) return <Link to={item.href} className={`${cls} hover:underline focus-visible:underline`}>{item.title}</Link>;
  if (item.onSelect) {
    return <button type="button" onClick={item.onSelect} className={`${cls} hover:underline focus-visible:underline`}>{item.title}</button>;
  }
  return <span className={cls}>{item.title}</span>;
}

export function List({
  items, label, preset, grouped = false, reorderable = false, onReorder, dense = false,
  state, error, onRetry, empty, placeholderRows = 4, className = '',
}: ListProps) {
  const view = useRegionState(state, { error, onRetry });
  const row = dense ? 'py-1.5' : 'py-2.5';
  const frame = (body: ReactNode, kind: string) => (
    <div data-list={preset ?? 'plain'} data-list-state={kind} className={`relative min-w-0 ${className}`} {...busyProps(view)}>
      <RegionStatus view={view} label={label} />
      {body}
    </div>
  );

  if (view.state === 'loading') {
    return frame(
      <>
        <PlaceholderPart phase={view.phase}>
          <ul className="divide-y divide-edge" data-row-box>
            {Array.from({ length: placeholderRows }).map((_, i) => (
              <li key={i} className={`flex items-start gap-3 ${row}`}>
                <span className="flex h-5 w-4 shrink-0 items-center justify-center"><span className="block h-2 w-2 rounded-full bg-neutral-bg" /></span>
                <span className="min-w-0 flex-1 space-y-1.5 pt-1">
                  <SkeletonBar className={i % 2 ? 'w-1/2' : 'w-2/5'} />
                  <SkeletonBar className={i % 2 ? 'w-1/4' : 'w-1/3'} />
                </span>
              </li>
            ))}
          </ul>
        </PlaceholderPart>
        {(view.phase === 'slow' || view.phase === 'background') && <Progress className="mt-2" label="Loading" hideLabel />}
        {view.phase === 'background' && <p className="mt-1.5 text-small text-ink-muted">{BACKGROUND_SENTENCE}</p>}
      </>,
      'loading',
    );
  }
  if (view.state === 'error') return frame(<StateMessage kind="error" compact error={view.error} onRetry={view.onRetry} />, 'error');
  if (view.state === 'denied') return frame(<StateMessage kind="denied" compact />, 'denied');
  if (view.state === 'empty' || items.length === 0) {
    return frame(typeof empty === 'string' || empty == null ? <StateMessage kind="empty" compact what={(empty as string) ?? undefined} /> : empty, 'empty');
  }

  const move = (index: number, by: -1 | 1) => {
    const ids = items.map((i) => i.id);
    const to = index + by;
    if (to < 0 || to >= ids.length) return;
    [ids[index], ids[to]] = [ids[to], ids[index]];
    onReorder?.(ids);
  };

  const rowOf = (item: ListItem, index: number) => {
    const lead = leadOf(item, preset);
    const titleText = typeof item.title === 'string' ? item.title : `row ${index + 1}`;
    return (
      <li key={item.id} data-list-row={item.id} className={`flex items-start gap-3 ${row}`}>
        {lead.node != null && <span className="flex h-5 w-4 shrink-0 items-center justify-center">{lead.node}</span>}
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-baseline gap-2">
            {lead.said && <span className="sr-only">{lead.said}: </span>}
            <Title item={item} mono={preset === 'diff'} />
          </div>
          {item.meta && <div className="mt-0.5 text-small text-ink-muted">{item.meta}</div>}
        </div>
        {preset === 'feed' && item.at && <span className="shrink-0 pt-0.5 text-small tabular-nums text-ink-faint">{item.at}</span>}
        {item.action && <div className="flex shrink-0 items-center gap-2">{item.action}</div>}
        {reorderable && (
          <div className="flex shrink-0 items-center gap-0.5">
            <Button size="icon-sm" variant="ghost" aria-label={`Move ${titleText} up`} disabled={index === 0} onClick={() => move(index, -1)}>
              <ArrowUp aria-hidden className="h-3.5 w-3.5" />
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label={`Move ${titleText} down`} disabled={index === items.length - 1} onClick={() => move(index, 1)}>
              <ArrowDown aria-hidden className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </li>
    );
  };

  const body = grouped
    ? (() => {
      const order: string[] = [];
      const by = new Map<string, { item: ListItem; index: number }[]>();
      items.forEach((item, index) => {
        const g = item.group ?? '';
        if (!by.has(g)) { by.set(g, []); order.push(g); }
        by.get(g)!.push({ item, index });
      });
      return (
        <div className="space-y-3">
          {order.map((g) => (
            <div key={g || '_'} data-list-group={g}>
              {g && <div className="pb-1 text-xs font-medium text-ink-muted">{g}</div>}
              <ul aria-label={g ? `${label}: ${g}` : label} className="divide-y divide-edge" data-row-box>
                {by.get(g)!.map(({ item, index }) => rowOf(item, index))}
              </ul>
            </div>
          ))}
        </div>
      );
    })()
    : <ul aria-label={label} className="divide-y divide-edge" data-row-box>{items.map(rowOf)}</ul>;

  return frame(
    <>
      {view.state === 'refreshing' && <RefreshLine className="mb-1" />}
      {view.state === 'stale' && (
        <p data-stale-note className="flex items-center gap-1.5 pb-1.5 text-small text-ink-muted">
          <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-ink-faint" />This may be out of date.
        </p>
      )}
      {body}
    </>,
    view.state,
  );
}
