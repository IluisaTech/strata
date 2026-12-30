import { Toast } from '@iluisa/strata/kit';
import type { ComponentEntry } from './types';

export const entries: ComponentEntry[] = [
  {
    slug: 'state-message',
    name: 'StateMessage',
    category: 'Feedback and states',
    summary: 'The one message for a region with nothing to show: empty, nothing matches, failed, refused, not set up, or off. What, why, who can fix it, one action.',
    usage: {
      when: [
        'Inside a kit component you rarely write it: its state draws it in the frame.',
        'On its own for a region the kit does not draw: a canvas, a custom panel.',
        'compact in a table body, a list or a section of a longer page.',
      ],
      whenNot: [
        { text: 'For a page-level note about the page.', to: 'callout' },
        { text: 'For a field\'s own failure.', to: 'inline-error' },
      ],
      useInsteadOf: [
        { name: 'EmptyState', note: 'folded in 0.2.0: kind="empty" (or "empty-filtered" with onClear).' },
        { name: 'NotAvailable', note: 'folded in 0.2.0: kind="unconfigured" gate={…}.' },
        { name: 'UnconfiguredState', note: 'folded in 0.2.0: kind="unconfigured".' },
        { name: 'A local access-denied state', note: 'kind="denied".' },
      ],
    },
    props: ['StateMessage'],
  },
  {
    slug: 'progress',
    name: 'Progress',
    category: 'Feedback and states',
    summary: 'How far along a piece of work is: a bar or a spinner, determinate with a value, with time left.',
    usage: {
      when: [
        'A build, an import, a migration: work that can say how far it is.',
        'shape="spinner" in a control\'s own place, where a bar does not fit.',
      ],
      whenNot: [
        { text: 'For data loading; pass the component state="loading".', to: 'async-region' },
        { text: 'For an amount of a limit.', to: 'meter' },
      ],
      useInsteadOf: [
        { name: 'TransferProgress', note: 'folded in 0.2.0: value and eta (kept for uploads until Progress draws the storage phase).' },
        { name: 'Local spinners', note: 'one motion, off under reduced motion.' },
      ],
    },
    props: ['Progress'],
  },
  {
    slug: 'toast',
    name: 'Toast',
    category: 'Feedback and states',
    summary: 'A passing acknowledgement, bottom end on a desktop by default, at most three, the newest in front: success and info leave after six seconds, a failure stays.',
    usage: {
      when: [
        'Something already happened: "Saved", "Token revoked", with an Undo where it can be undone.',
        'Raise it with `useNotice()` (`success`, `info`, `failure`) or `pushToast`; mount one `ToastRegion` at the app root.',
        '`ToastRegion` sits bottom end on a desktop (bottom right in a left-to-right page), inset by the page gutter, where it covers nothing a person is working on; on a list page it is the placement to use. `placement` takes six places, top or bottom at the start, centre or end, mirrored in a right-to-left page; set the app\'s once with `KitConfig.toastPlacement`. A top placement lies over the page\'s content and is for pages whose top band is empty under the heading: it sits under the heading row and below any row you mark `data-toast-avoid`. On a phone the stack stays at the top, away from a form\'s submit.',
        'The newest toast is in front and the older ones tuck behind it; a pointer or focus on the stack spreads them out and holds their timers. Swipe one towards its edge to dismiss it.',
        'For work the person starts and can leave running, `useNotice().promise` shows one toast with a spinner and turns it into the success or the failure in the same place.',
        'The `useNotice()` table below lists what it returns: `success` and `info` leave after six seconds; `failure` takes the thrown value and stays.',
      ],
      whenNot: [
        { text: 'For a question or a form.', to: 'dialog' },
        { text: 'For a failure the page already shows in place.', to: 'state-message' },
      ],
      useInsteadOf: [
        { name: 'A hand-rolled toast container or notice hook', note: 'raise toasts with `useNotice()` or `pushToast` and mount one `ToastRegion`.' },
      ],
    },
    props: ['useNotice', 'pushToast', 'ToastRegion', 'Toast', 'ToastList'],
    preview: () => <Toast toast={{ id: 1, kind: 'success', message: 'Token revoked' }} />,
  },
  {
    slug: 'empty-state',
    deprecated: { use: 'StateMessage kind="empty"', to: 'state-message' },
    name: 'EmptyState',
    category: 'Feedback and states',
    summary: 'Nothing here yet: a short left-aligned message (what, then why if it helps) with at most one action.',
    usage: {
      when: [
        'After a read that succeeded and returned nothing; AsyncRegion and DataTable guarantee the order.',
        'Say what will appear here: "No access keys yet." Add a why on how to make the first one.',
        'Use compact for a section of a longer page that simply has nothing yet. The examples below are written as StateMessage, which replaces EmptyState.',
      ],
      whenNot: [
        { text: 'While the read is still running.', to: 'async-region' },
        { text: 'When the read failed; never beside an ErrorState.', to: 'error-state' },
        { text: 'When the feature is off or not set up.', to: 'state-message' },
      ],
      useInsteadOf: [
        { name: 'Hand-written "No … yet" / "Nothing …" lines', note: 'the sentence, hint and one action come with StateMessage kind="empty".' },
        { name: 'A centred glyph over two grey lines', note: 'an empty-state illustration; the empty state is words and one action.' },
      ],
    },
    props: ['EmptyState'],
  },
  {
    slug: 'skeleton',
    deprecated: { use: 'state="loading" on the component', to: 'async-region' },
    name: 'Skeleton',
    category: 'Feedback and states',
    summary: 'Placeholder rows the shape of the rows that are coming, so the page does not jump when they land.',
    usage: {
      when: [
        'A screen that already draws `Skeleton` while its rows load; it keeps compiling until a later major.',
        'For new code, pass `state="loading"` to the `List`, `DataTable` or `Section` that will hold the rows; it draws this shape itself.',
        'For a whole read, `AsyncRegion` with a `placeholder` renders the component in its loading state.',
      ],
      whenNot: [
        { text: 'For a whole read with its loading, error and empty states; AsyncRegion draws the skeleton for you.', to: 'async-region' },
        { text: 'For an upload in flight.', to: 'progress' },
        { text: 'For a table; DataTable takes loading itself.', to: 'data-table' },
      ],
      useInsteadOf: [
        { name: 'Hand `animate-pulse` blocks', note: 'a component draws its own loading shape through `state="loading"`.' },
        { name: 'Bare spinners for a list', note: 'a spinner gives no shape; the rows land where the skeleton was.' },
      ],
    },
    props: ['Skeleton'],
  },
  {
    slug: 'error-state',
    name: 'ErrorState',
    category: 'Feedback and states',
    summary: 'A region that failed to load, drawn where the content would have been, with Retry and the details behind a disclosure.',
    usage: {
      when: [
        'A page or a region\'s read failed: pass the thrown value, not its message.',
        'Offer onRetry whenever reading again could help; add secondary when Retry cannot fix it.',
        'Use framed for a failure in a table\'s or a panel\'s place.',
      ],
      whenNot: [
        { text: 'Inside a form, a card footer or a small panel.', to: 'inline-error' },
        { text: 'For a feature that is off or not set up: that is a known state, not a failure.', to: 'state-message' },
        { text: 'For a read that succeeded with nothing in it.', to: 'state-message' },
      ],
      useInsteadOf: [
        { name: 'A hand-drawn line of red text', note: 'the status, code and trace id live in ErrorState\'s Details.' },
      ],
    },
    props: ['ErrorState'],
  },
  {
    slug: 'inline-error',
    name: 'InlineError',
    category: 'Feedback and states',
    summary: 'The error surface at the size of a form, a card footer or a dashboard panel.',
    usage: {
      when: [
        'A save or a small read failed inside a form or a tight panel.',
        'Pass the thrown value; add onRetry for a small text action beside the message.',
      ],
      whenNot: [
        { text: 'For a page or a whole region that failed to load.', to: 'error-state' },
        { text: 'For a field\'s own validation message; use Field\'s error.', to: 'field' },
        { text: 'For a note that is not a failure.', to: 'callout' },
      ],
      useInsteadOf: [],
    },
    props: ['InlineError'],
  },
  {
    slug: 'callout',
    name: 'Callout',
    category: 'Feedback and states',
    summary: 'One sentence about the whole surface, in a tone, on an evenly framed panel with a light tint.',
    usage: {
      when: [
        'A fact the reader should know before acting on the page: a limit, a consequence, a change.',
        'Choose the tone for what the reader should make of it.',
        'One per page, one sentence; put more behind a disclosure.',
      ],
      whenNot: [
        { text: 'For a feature the reader cannot use here.', to: 'state-message' },
        { text: 'For a failed load or a failed action.', to: 'inline-error' },
        { text: 'For a state of one thing.', to: 'status-tag' },
      ],
      useInsteadOf: [],
    },
    props: ['Callout'],
  },
  {
    slug: 'not-available',
    deprecated: { use: 'StateMessage kind="unconfigured"', to: 'state-message' },
    name: 'NotAvailable',
    category: 'Feedback and states',
    summary: 'A feature that is off: what it needs, who can do it and where, as a link when this viewer can act.',
    usage: {
      when: [
        'A feature is off or not set up for this organization or platform.',
        'Pass the gate as the adapter returned it; set canAct when this viewer\'s role allows the step.',
        'Use compact inside a table cell or a card row.',
      ],
      whenNot: [
        { text: 'For a read that failed with 403; that is an error, with Details.', to: 'error-state' },
        { text: 'For a note about the page; a Callout is never a can\'t-use state.', to: 'callout' },
        { text: 'For a read that succeeded with nothing in it.', to: 'state-message' },
      ],
      useInsteadOf: [
        { name: 'UnconfiguredState', note: 'folded in 0.2.0: StateMessage kind="unconfigured".' },
        { name: 'A local access-denied state', note: 'StateMessage kind="denied" covers it.' },
      ],
    },
    props: ['NotAvailable'],
    note: 'StateMessage takes every kind (off, unconfigured, denied); use it instead.',
  },
  {
    slug: 'async-region',
    name: 'AsyncRegion',
    category: 'Feedback and states',
    summary: 'One read in its states (failed, loading, refreshing, empty, data) on the kit clock, handed to the kit components inside.',
    usage: {
      when: [
        'Any region that renders the result of one read.',
        'Pass placeholder (the data shape, empty) and the kit components inside draw their own loading shapes: a table its header, a section its title.',
        'Nothing shows for the first second, a placeholder is held 400 ms, Progress joins at 3 s and a background sentence at 10 s; a reload with data on screen draws a line, never a placeholder.',
        'Pair it with useResource, which aborts stale reads and keeps the last data while reloading.',
        'Give it the empty state; it shows only after a read that succeeded.',
      ],
      whenNot: [
        { text: 'For one table that is the whole region; pass the table state.', to: 'data-table' },
        { text: 'For a chart; the charts take loading and error too.', to: 'line-chart' },
      ],
      useInsteadOf: [
        { name: 'Hand-written loading ? … : error ? … : empty ? … ternaries', note: 'the loading-ternary rule finds them; codemod-states rewrites the plain ones.' },
        { name: 'Skeleton', note: 'folded in 0.2.0: the components draw their own placeholder.' },
        { name: 'loadingFallback', note: 'deprecated in 0.2.0: pass placeholder.' },
      ],
    },
    props: ['AsyncRegion', 'RegionState', 'useResource', 'KitProvider', 'useKit'],
    note: '`KitProvider` sets the kit clock (`timing`) for everything under it; the states examples on other pages wrap theirs in one, from `useKit()`, so each state shows at once.',
  },
  {
    slug: 'transfer-progress',
    deprecated: { use: 'Progress', to: 'progress' },
    name: 'TransferProgress',
    category: 'Feedback and states',
    summary: 'An upload in flight: the bytes sent and how fast, then the wait while the server stores it.',
    usage: {
      when: [
        'Every upload: mount it beside the form; it renders nothing without a state.',
        'Feed it from useTransferProgress, whose handlers go into the upload call.',
      ],
      whenNot: [
        { text: 'For how much of a limit is used.', to: 'meter' },
        { text: 'For a list that is loading.', to: 'async-region' },
        { text: 'For a multi-step job\'s progress.', to: 'stepper' },
      ],
      useInsteadOf: [],
    },
    props: ['TransferProgress', 'useTransferProgress', 'formatTransferBytes'],
  },
];
