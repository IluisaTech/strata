/**
 * The bar over a list while rows are selected: how many, the step from this
 * page to every matching row, Clear selection, and the bulk actions.
 *
 *   <SelectionBar list={list} total={view.total} noun={['run', 'runs']}>
 *     <Button size="sm" variant="danger" onClick={…}>Delete</Button>
 *   </SelectionBar>
 *
 * Nothing is drawn while nothing is selected. The count is said through the
 * kit announcer, politely, as it changes.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from '../Button';
import { announce } from '../announce';
import type { ListState } from './useListState';

export function SelectionBar<T>({ list, total, noun = ['row', 'rows'], children, className = '' }: {
  /** The list's state, from `useListState`. */
  list: ListState<T>;
  /** How many rows match the search and filters, across every page. */
  total: number;
  /** The rows' noun, singular and plural. Default `['row', 'rows']`. */
  noun?: readonly [string, string];
  /** The bulk actions. They read what to act on from `list.target()`. */
  children?: ReactNode;
  className?: string;
}) {
  const count = list.selectedCount(total);
  const mode = list.selection.mode;
  const word = (n: number) => (n === 1 ? noun[0] : noun[1]);
  const said = mode === 'matching' ? `All ${total} ${word(total)} selected` : `${count} ${word(count)} selected`;
  const clear = useRef<HTMLButtonElement>(null);

  const last = useRef(0);
  useEffect(() => {
    if (count === last.current) return;
    last.current = count;
    announce(count === 0 ? 'Selection cleared' : said);
  }, [count, said]);

  if (count === 0) return null;
  const widen = mode === 'page' && total > count;
  return (
    <div className={`strata-selbar ${className}`.trim()} role="region" aria-label="Selection" data-selection-bar>
      <span className="strata-selbar__count">{said}</span>
      {widen && (
        <Button
          size="sm"
          variant="link"
          // It goes once pressed: focus moves on to Clear selection, not to the page.
          onClick={() => { list.selectAllMatching(); clear.current?.focus(); }}
        >
          {`Select all ${total} ${word(total)}`}
        </Button>
      )}
      <Button ref={clear} size="sm" variant="link" tone="neutral" onClick={list.clearSelection}>Clear selection</Button>
      {children && <span className="strata-selbar__actions">{children}</span>}
    </div>
  );
}
