import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'AsyncRegion',
  components: ['AsyncRegion', 'RegionState', 'useResource'],
  summary: 'One read with four exclusive states (failed, loading, empty, data), fed by `useResource`. The empty state can only render after a read that succeeded, and a failure renders nothing else.',
  variants: [
    { name: 'empty', use: 'What a successful read with nothing in it says; usually a `StateMessage kind="empty"`.' },
    { name: 'isEmpty', use: 'When "nothing" is not `null` or an empty array (an object with an empty list inside).' },
    { name: 'placeholder', use: 'The data the children render with while the first read runs, so the kit components inside draw their own shapes.' },
    { name: 'loadingFallback', use: 'Deprecated: a loading shape of your own, drawn after the delay.' },
    { name: 'RegionState', use: 'Hands an already-timed state to the components inside (AsyncRegion does this for you).' },
    { name: 'onRetry', use: 'Defaults to `resource.reload`; pass one when retry means more than reading again.' },
  ],
  states: ['failed (ErrorState with Retry)', 'loading: nothing for 1 s, then placeholders (held 400 ms), Progress after 3 s, a background sentence after 10 s', 'refreshing (last data stays, header line)', 'empty', 'data', 'disabled read (renders nothing until data arrives)'],
  do: [
    'Read with `useResource` and render with `AsyncRegion`, so the four states cannot overlap.',
    'Keep the thrown value as the error; `ErrorState` reads the trace id off it.',
    'Use `DataTable`\'s own `error` prop when the region is a single table.',
  ],
  dont: [
    'Catch a failed read into an empty list.',
    'Render an empty state in the same pass as an `ErrorState`.',
    'Write your own loading spinner beside it.',
  ],
  a11y: [
    'Its root (`display: contents`) carries `aria-busy` while loading or refreshing, and it renders the one visually hidden `role="status"`; placeholder parts are `inert` and `aria-hidden`.',
    'Only one state is in the DOM at a time, so a screen reader never hears "failed" and "there are none" together.',
  ],
};
