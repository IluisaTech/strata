import { useEffect, useState } from 'react';
import { DataTable, SegmentedControl, type Column } from '@iluisa/strata/kit';
import { SelectionBar, useListState } from '@iluisa/strata/kit/state';
import type { ComponentEntry } from './types';

type TileRun = { id: string; name: string; minutes: number };
const TILE_RUNS: TileRun[] = [
  { id: 'r1', name: 'gateway #1237', minutes: 13 },
  { id: 'r2', name: 'payments #1215', minutes: 12 },
  { id: 'r3', name: 'search #1209', minutes: 11 },
];
const TILE_COLUMNS: Column<TileRun>[] = [
  { key: 'name', header: 'Run', render: (r) => r.name },
  { key: 'minutes', header: 'Minutes', width: '6rem', align: 'right', mono: true, render: (r) => r.minutes },
];

/** The url-state Overview tile: two views, so it fits the tile (it does not write the address). */
function UrlStateTile() {
  const [view, setView] = useState('runs');
  return (
    <SegmentedControl
      label="View"
      value={view}
      onChange={setView}
      segments={[{ value: 'runs', label: 'Runs' }, { value: 'logs', label: 'Logs' }]}
    />
  );
}

/** The Overview tile: two of three rows selected, with the selection bar. */
function ListStateTile() {
  const list = useListState<TileRun>({ pageSize: 3, selectable: true, rowLabel: (r) => r.name });
  const { selectPage } = list;
  useEffect(() => { selectPage(['r1', 'r2']); }, [selectPage]);
  return (
    <div>
      <SelectionBar list={list} total={TILE_RUNS.length} noun={['run', 'runs']} />
      <DataTable caption="Runs" columns={TILE_COLUMNS} rows={TILE_RUNS} rowKey={(r) => r.id} list={list.table} />
    </div>
  );
}

/** The behaviour hooks from `@iluisa/strata/kit/state`. The rules behind them: the State and links page. */
export const entries: ComponentEntry[] = [
  {
    slug: 'url-state',
    name: 'useUrlState',
    category: 'Navigation',
    summary: 'State that belongs in the address (a tab, a filter, a sort, a page, a map view), typed by a codec, with defaults left out of the link.',
    usage: {
      when: [
        'What a person would send a colleague, or expect Back to undo.',
        'Refining what is shown (filter text, a filter, the sort, a map\'s pan and zoom) replaces the entry; going somewhere (a tab, a page, an opened item) pushes one.',
        'Import it from @iluisa/strata/kit/state. With a router, pass KitProvider a router adapter (React Router, Next.js: the State and links page has both).',
      ],
      whenNot: [
        { text: 'For a person\'s own choice that should hold next visit; use usePersistedState.', to: 'persisted-state' },
        { text: 'For a whole list (search, filters, sort, page and selection) in one shape; use useListState.', to: 'list-state' },
        { text: 'For a selection, a draft or anything secret: keep it in component state.' },
      ],
      useInsteadOf: [
        { name: 'useState plus a hand-written URLSearchParams effect', note: 'it writes defaults into links, pushes on every keystroke and breaks Back.' },
      ],
    },
    preview: UrlStateTile,
    props: ['useUrlState', 'useUrlStates'],
  },
  {
    slug: 'persisted-state',
    name: 'usePersistedState',
    category: 'Forms',
    summary: 'A person\'s own choice kept across visits (a collapsed panel, a density), versioned, validated, and safe when storage is blocked.',
    usage: {
      when: [
        'A choice about how this person sees a screen, not what is on it.',
        'Raise version and pass migrate when the stored shape changes; pass validate so a stale value never reaches the screen.',
        'Pass KitProvider a storage adapter to keep choices on your server instead of this browser.',
      ],
      whenNot: [
        { text: 'For a view someone would share; use useUrlState.', to: 'url-state' },
        { text: 'For server data; that is your data layer\'s (for example TanStack Query).' },
      ],
      useInsteadOf: [
        { name: 'localStorage.getItem in a useState initialiser', note: 'it throws where storage is blocked, renders differently on the server and has no version.' },
      ],
    },
    props: ['usePersistedState'],
  },
  {
    slug: 'list-state',
    name: 'useListState',
    category: 'Data display',
    summary: 'One shape for a list\'s search, filters, sort, page and selection, taken by DataTable in one prop, with SelectionBar for "Select all" and bulk actions.',
    usage: {
      when: [
        'A list with a search, filters, paging or bulk actions.',
        'Pass list.table to DataTable, list.pager(total) to Pager, and act on list.target(): picked keys, or the search and filters when every matching row is selected.',
        'url: true keeps the search, filters, sort and page in the address; the selection never is.',
      ],
      whenNot: [
        { text: 'For one value in the address; use useUrlState.', to: 'url-state' },
      ],
      useInsteadOf: [
        { name: 'a selection Set beside the table and a hand-drawn select-all', note: 'it keeps rows selected after a filter hides them, and "select all" means a different thing on every page.' },
      ],
    },
    preview: ListStateTile,
    props: ['useListState', 'SelectionBar'],
  },
  {
    slug: 'action',
    name: 'useAction',
    category: 'Actions',
    summary: 'Every save, delete and run the same way: one at a time, optimistic with rollback, the kit\'s toasts, and Undo.',
    usage: {
      when: [
        'Any button that changes something on the server.',
        'Offer Undo (deferred: true) instead of a confirm for a delete that can be reversed.',
        'failure: \'inline\' for a form, so the error sits beside the field.',
      ],
      whenNot: [
        { text: 'For reading data; that is your data layer\'s.' },
        { text: 'For a delete that cannot be undone; confirm it, with the name typed.', to: 'dialog' },
      ],
      useInsteadOf: [
        { name: 'a busy flag, a try/catch and a toast per handler', note: 'each one words success, failure and double clicks differently.' },
      ],
    },
    props: ['useAction'],
  },
  {
    slug: 'unsaved-changes',
    name: 'useUnsavedChanges',
    category: 'Forms',
    summary: 'Changes not applied are never lost without a question: closing the tab, a link and your own Close all ask first.',
    usage: {
      when: [
        'A form or an editor whose changes wait for Apply or Save.',
        'Show PendingChangesBar while there are changes, so the question is never the first sign of them.',
        'Pass KitProvider a router adapter with useBlocker so every in-app navigation, Back included, is held.',
      ],
      whenNot: [
        { text: 'For edits that save as they are made: there is nothing to lose.' },
      ],
      useInsteadOf: [
        { name: 'window.confirm in a beforeunload handler', note: 'browsers ignore its words, and it does not hold in-app navigation.' },
      ],
    },
    props: ['useUnsavedChanges', 'PendingChangesBar'],
  },
];
