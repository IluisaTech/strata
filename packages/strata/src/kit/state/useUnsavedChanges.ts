/**
 * Changes not applied are never lost without a question.
 *
 *   const leave = useUnsavedChanges(draft.dirty, { count: draft.count });
 *   <PendingChangesBar count={draft.count} onPrimary={save} onDiscard={discard} />
 *
 * While `dirty`:
 *
 *  - closing the tab, reloading or following a link to another document asks
 *    through the browser's own prompt (`beforeunload`; browsers no longer show
 *    a page's own words there);
 *  - a navigation inside the app asks through the kit's confirm dialog, held
 *    by the `KitProvider` router's `useBlocker` (React Router's own, or, with
 *    the default History router, a plain click on a link within this page);
 *  - `confirmLeave()` asks the same question, for a Close or Cancel the page
 *    draws itself.
 *
 * The question names what is lost: "Discard 3 changes?", "They are not
 * applied. Leaving discards them.", Discard and leave (danger) or Stay, with
 * focus on Stay. Two holds asking at once share one dialog.
 *
 * `release()` lets the next navigation through without asking: call it after
 * a save that navigates, before the dirty flag has re-rendered to false.
 */
import { useCallback, useEffect, useRef } from 'react';
import { confirmDialog } from '../Dialog';
import { useKitRouter } from './adapters';

export interface UnsavedChangesOptions {
  /** How many changes are not applied, for the question ("Discard 3 changes?"). */
  count?: number;
  /** The changes' noun, singular and plural, as `PendingChangesBar` takes it. Default `['change', 'changes']`. */
  noun?: readonly [string, string];
}

/** The question's words. Exported for the docs and the tests. */
export function leaveQuestion(count?: number, noun: readonly [string, string] = ['change', 'changes']) {
  const n = count && count > 0 ? count : undefined;
  return {
    title: n === undefined ? `Discard ${noun[1]}?` : `Discard ${n} ${n === 1 ? noun[0] : noun[1]}?`,
    body: `${n === 1 ? 'It is' : 'They are'} not applied. Leaving discards ${n === 1 ? 'it' : 'them'}.`,
    confirmLabel: 'Discard and leave',
    cancelLabel: 'Stay',
    tone: 'danger' as const,
    focusCancel: true,
  };
}

/* One question at a time: a blocker and a Close pressed together ask once. */
let asking: Promise<boolean> | null = null;
function askOnce(count?: number, noun?: readonly [string, string]): Promise<boolean> {
  if (!asking) asking = confirmDialog(leaveQuestion(count, noun)).finally(() => { asking = null; });
  return asking;
}

/** Holds leaving (closing the tab, an in-app navigation) while `dirty`, with the kit's leave question. */
export function useUnsavedChanges(dirty: boolean, options: UnsavedChangesOptions = {}): {
  /** Asks whether to leave; resolves `true` at once when nothing is unsaved. */
  confirmLeave: () => Promise<boolean>;
  /** Lets the next navigation through without asking (after a save that navigates). */
  release: () => void;
} {
  const released = useRef(false);
  const live = useRef({ dirty, options });
  live.current = { dirty, options };
  if (!dirty) released.current = false;
  const holding = dirty && !released.current;

  useEffect(() => {
    if (!holding || typeof window === 'undefined') return undefined;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (released.current) return;
      e.preventDefault();
      // Older browsers need a value set; the words are not shown.
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [holding]);

  const confirmLeave = useCallback(async () => {
    const l = live.current;
    if (!l.dirty || released.current) return true;
    const ok = await askOnce(l.options.count, l.options.noun);
    if (ok) released.current = true;
    return ok;
  }, []);

  // The router's hold, called every render (it is a hook) with the current state.
  const router = useKitRouter();
  router.useBlocker?.(holding, confirmLeave);

  const release = useCallback(() => { released.current = true; }, []);
  return { confirmLeave, release };
}
