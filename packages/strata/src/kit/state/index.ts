/**
 * `@iluisa/strata/kit/state`: the kit's behaviour for state that every
 * product gets wrong in its own way. What goes in the address, what is kept
 * for the person, one list shape, one action shape, and never losing an edit.
 *
 * Not a state library: fetching, caching and shared stores stay the app's
 * (the docs pair it with TanStack Query). See the `State and links` page.
 *
 * The drawn parts (`SelectionBar`, the selection column) are plain CSS in the
 * kit's stylesheet (`strata-selbar*`, `strata-selcell`).
 */

export {
  historyRouter, browserStorage, memoryStorage, STORAGE_PREFIX, useKitRouter, useKitStorage,
  type HistoryMode, type KitRouter, type KitSearch, type KitStorage,
} from './adapters';
export { url, encodeQueryText, getParam, parseQuery, setParams, type MapViewValue, type UrlCodec } from './codecs';
export { useUrlState, useUrlStates, type UrlField, type UrlStateOptions, type UrlStateSetter } from './useUrlState';
export { usePersistedState, readPersisted, type PersistedStateOptions, type PersistedStateSetter } from './usePersistedState';
export {
  useListState, type Filters, type ListApplyOptions, type ListState, type ListStateOptions, type ListTarget, type ListView,
  type SelectionMode,
} from './useListState';
export { SelectionBar } from './SelectionBar';
export { useAction, type ActionHandle, type ActionOptions } from './useAction';
export { useUnsavedChanges, leaveQuestion, type UnsavedChangesOptions } from './useUnsavedChanges';
