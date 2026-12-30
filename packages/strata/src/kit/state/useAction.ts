/**
 * Every save, delete and run behaves the same way.
 *
 *   const remove = useAction((id: string) => api.deleteRun(id), {
 *     success: 'Run deleted',
 *     optimistic: (id) => hideRow(id),      // returns the rollback
 *     deferred: true,                        // Undo before it is sent
 *   });
 *   <Button {...remove.buttonProps} onClick={() => remove.run(run.id)}>Delete</Button>
 *
 * The rules it holds:
 *
 *  - **One at a time.** While it runs, another `run()` is ignored (a double
 *    click sends one request), and `pending` / `buttonProps.busy` say so. A
 *    deferred action is only held, so a different one (the next row's delete)
 *    still acts; the same one again is ignored.
 *  - **Confirm first** when `confirm` is given (the kit's confirm dialog).
 *  - **Optimistic, with rollback.** `optimistic(...args)` changes the screen
 *    at once and returns how to put it back; a failure calls that.
 *  - **Success** raises a toast in the kit's wording (or, with no toast
 *    region, is said through the announcer). It also takes down an earlier
 *    failure toast for the same error.
 *  - **Failure** raises the kit's failure toast, or with `failure: 'inline'`
 *    leaves `error` for an `InlineError` beside the control. Either way the
 *    error is claimed, so it is announced once.
 *  - **Undo.** `undo(result, ...args)` puts an Undo on the success toast that
 *    reverses a finished action. `deferred: true` holds the action itself
 *    while the toast is up (Gmail's Undo Send): Undo then just rolls the
 *    screen back, and the action is sent when the toast leaves any other way
 *    (it times out, is dismissed, is pushed out, the component unmounts or the
 *    page is hidden).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { confirmDialog, type ConfirmOptions } from '../Dialog';
import { announce } from '../announce';
import { useKit } from '../KitProvider';
import {
  claimAnnouncement, dismissToast, getToasts, hasToastHost, pushToast, rememberFailureToast,
  resolveFailureToast, subscribeToasts,
} from '../Toast';

export interface ActionOptions<A extends unknown[], R> {
  /** The success toast's sentence, naming the thing done ("Run deleted"). Without it a plain action raises no toast. */
  success?: string | ((result: R | undefined, ...args: A) => string);
  /** Where a failure is shown: the kit's failure `toast` (default), or `inline` (render `error` in an `InlineError`). */
  failure?: 'toast' | 'inline';
  /** The sentence for a failure the product's `errorFacts` cannot name. */
  fallback?: string;
  /** Ask first. A function may return `null` to skip the question for these arguments. */
  confirm?: ConfirmOptions | ((...args: A) => ConfirmOptions | null);
  /** Change the screen now; return how to put it back if the action fails or is undone. */
  optimistic?: (...args: A) => (() => void) | void;
  /** Reverse a finished action from the success toast's Undo. */
  undo?: (result: R, ...args: A) => unknown;
  /** The Undo button's label. Default "Undo". */
  undoLabel?: string;
  /** Hold the action while its Undo toast is up; send it when the toast leaves any way but Undo. */
  deferred?: boolean;
  /** Called after the action succeeds. */
  onSuccess?: (result: R, ...args: A) => void;
  /** Called after the action fails (after the rollback). */
  onError?: (error: unknown, ...args: A) => void;
}

export interface ActionHandle<A extends unknown[], R> {
  /** Runs the action. Resolves the result, or `undefined` when it was ignored, cancelled, deferred or failed. */
  run: (...args: A) => Promise<R | undefined>;
  /** The action is in flight. */
  pending: boolean;
  /** The last failure, until the next run or `reset()`. */
  error: unknown;
  reset: () => void;
  /** Spread on the button that runs it: `busy` while in flight. */
  buttonProps: { busy: boolean };
}

interface Held<A> { args: A; key: string; commit: () => void; toastId: number | null }

function argsKey(args: unknown[]): string {
  try { return JSON.stringify(args); } catch { return String(Math.random()); }
}

/** Runs a save, delete or run the kit's way: one at a time, toasts, rollback, Undo. */
export function useAction<A extends unknown[], R>(
  fn: (...args: A) => Promise<R> | R,
  options: ActionOptions<A, R> = {},
): ActionHandle<A, R> {
  const { errorFacts } = useKit();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(undefined);
  /* Sends in flight (a deferred commit can overlap the next run), and a confirm open. */
  const inflight = useRef(0);
  const confirming = useRef(false);
  const mounted = useRef(true);
  const live = useRef({ fn, options, errorFacts });
  live.current = { fn, options, errorFacts };
  const lastError = useRef<unknown>(undefined);
  const held = useRef<Held<A> | null>(null);

  const say = useCallback((message: string, kind: 'success' | 'info', extra: { undo?: () => Promise<unknown>; undoLabel?: string } = {}) => {
    if (hasToastHost()) return pushToast({ kind, message, ...extra });
    announce(message);
    return null;
  }, []);

  const fail = useCallback((e: unknown) => {
    const { options: o, errorFacts: facts } = live.current;
    lastError.current = e;
    if (mounted.current) setError(e);
    if ((o.failure ?? 'toast') === 'inline') return;
    const f = facts(e);
    const message = f.message || o.fallback || 'Something went wrong.';
    if (hasToastHost()) {
      claimAnnouncement(e);
      const id = pushToast({ kind: 'failure', message, facts: f });
      rememberFailureToast(e, id);
    } else if (claimAnnouncement(e)) {
      announce(message, 'assertive');
    }
  }, []);

  /** Sends the action: the shared path of a plain run and a deferred commit. */
  const send = useCallback(async (args: A, rollback: (() => void) | void, toast: boolean): Promise<R | undefined> => {
    const { fn: f, options: o } = live.current;
    inflight.current += 1;
    if (mounted.current) { setPending(true); setError(undefined); }
    try {
      const result = await f(...args);
      if (lastError.current !== undefined) { resolveFailureToast(lastError.current); lastError.current = undefined; }
      if (toast && o.success) {
        const message = typeof o.success === 'function' ? o.success(result, ...args) : o.success;
        const reverse = o.undo;
        say(message, 'success', reverse ? {
          undoLabel: o.undoLabel,
          undo: async () => {
            await reverse(result, ...args);
            if (rollback) rollback();
            announce('Undone');
          },
        } : {});
      }
      o.onSuccess?.(result, ...args);
      return result;
    } catch (e) {
      if (rollback) rollback();
      fail(e);
      o.onError?.(e, ...args);
      return undefined;
    } finally {
      inflight.current -= 1;
      if (mounted.current) setPending(inflight.current > 0);
    }
  }, [fail, say]);

  /** Sends the held action now (its toast left, another run came, the page is going). */
  const flush = useCallback(() => {
    const h = held.current;
    if (!h) return;
    held.current = null;
    if (h.toastId !== null) dismissToast(h.toastId);
    h.commit();
  }, []);

  const run = useCallback(async (...args: A): Promise<R | undefined> => {
    const o = live.current.options;
    // One at a time: a run in flight blocks the next. A deferred run is only
    // held, so the next one (another row's delete) acts; the same one is ignored below.
    if (confirming.current || (!o.deferred && inflight.current > 0)) return undefined;
    const key = argsKey(args);
    if (held.current && held.current.key === key) return undefined;

    const ask = typeof o.confirm === 'function' ? o.confirm(...args) : o.confirm;
    if (ask) {
      confirming.current = true;
      let ok = false;
      try { ok = await confirmDialog(ask); } finally { confirming.current = false; }
      if (!ok) return undefined;
    }

    if (!o.deferred) {
      const rollback = o.optimistic?.(...args);
      return send(args, rollback, true);
    }

    // Deferred: a different action waiting is sent first, then this one waits.
    flush();
    const rollback = o.optimistic?.(...args);
    let done = false;
    const h: Held<A> = {
      args, key, toastId: null,
      commit: () => { if (done) return; done = true; void send(args, rollback, false); },
    };
    held.current = h;
    const message = typeof o.success === 'function' ? o.success(undefined, ...args) : (o.success ?? 'Done');
    if (!hasToastHost()) {
      // Nothing to press Undo on: send it now and say so.
      held.current = null;
      announce(message);
      return send(args, rollback, false);
    }
    h.toastId = pushToast({
      kind: 'success',
      message,
      undoLabel: o.undoLabel,
      undo: async () => {
        done = true;
        if (held.current === h) held.current = null;
        if (rollback) rollback();
        announce('Undone');
      },
    });
    const off = subscribeToasts(() => {
      if (getToasts().some((t) => t.id === h.toastId)) return;
      off();
      // Undo marks the action done before the toast goes; any other exit sends it.
      queueMicrotask(() => { if (held.current === h) held.current = null; h.commit(); });
    });
    return undefined;
  }, [send, flush]);

  useEffect(() => {
    mounted.current = true;
    const onHide = () => flush();
    if (typeof window !== 'undefined') window.addEventListener('pagehide', onHide);
    return () => {
      mounted.current = false;
      if (typeof window !== 'undefined') window.removeEventListener('pagehide', onHide);
      flush();
    };
  }, [flush]);

  const reset = useCallback(() => {
    if (lastError.current !== undefined) resolveFailureToast(lastError.current);
    lastError.current = undefined;
    setError(undefined);
  }, []);

  return useMemo(() => ({ run, pending, error, reset, buttonProps: { busy: pending } }), [run, pending, error, reset]);
}
