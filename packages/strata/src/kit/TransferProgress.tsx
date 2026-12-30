/**
 * TransferProgress.
 *
 * An upload is two waits on the server's side, and each gets its own words:
 * the browser sends the body ("Uploading 42.1 MB of
 * 150.0 MB", with a bar and a speed), then the backend writes it to object
 * storage before it answers ("Saving to storage…", no bar — nothing reports
 * how far that has got). Whatever follows the answer (a lakehouse import's
 * steps) is the caller's to render after this.
 *
 * A session with no in-memory bearer uploads over `fetch`, which reports no
 * bytes; `total` is then 0 and the bar is indeterminate
 * rather than a bar stuck at nothing.
 */
import { useCallback, useMemo, useRef, useState } from 'react';

export type TransferPhase = 'uploading' | 'storing';

export interface TransferState {
  phase: TransferPhase;
  loaded: number;
  total: number;
  /** Average since the first byte; null until there is one. */
  bytesPerSecond: number | null;
}

/** A byte count in binary units: 1 KB = 1024 B ("3.2 MB"). */
export function formatTransferBytes(n: number): string {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

/** The one sentence the component prints. */
export function transferSentence(state: TransferState, name?: string): string {
  if (state.phase === 'storing') return name ? `Saving ${name} to storage…` : 'Saving to storage…';
  const what = name ? `Uploading ${name}` : 'Uploading';
  if (!(state.total > 0)) return `${what}…`;
  const sent = `${what}${name ? ':' : ''} ${formatTransferBytes(Math.min(state.loaded, state.total))} of ${formatTransferBytes(state.total)}`;
  return state.bytesPerSecond && state.bytesPerSecond > 0
    ? `${sent} · ${formatTransferBytes(Math.round(state.bytesPerSecond))}/s`
    : sent;
}

/**
 * The state an upload call's `onProgress`/`onPhase` feed. `handlers` goes
 * straight into your upload call (any API that forwards it); `reset` clears
 * it when the upload has answered.
 */
export function useTransferProgress(now: () => number = Date.now) {
  const [state, setState] = useState<TransferState | null>(null);
  const started = useRef<number | null>(null);
  const reset = useCallback(() => {
    started.current = null;
    setState(null);
  }, []);
  const handlers = useMemo(
    () => ({
      onPhase: (phase: TransferPhase) =>
        setState(old => ({ loaded: 0, total: 0, bytesPerSecond: null, ...old, phase })),
      onProgress: (loaded: number, total: number) => {
        const t = now();
        if (started.current === null) started.current = t;
        const seconds = (t - started.current) / 1000;
        setState(old => ({
          phase: old?.phase ?? 'uploading',
          loaded,
          total,
          bytesPerSecond: seconds > 0 ? loaded / seconds : (old?.bytesPerSecond ?? null),
        }));
      },
    }),
    [now]
  );
  return { state, handlers, reset };
}

/**
 * A bar and a sentence for one upload. Renders nothing without a state, so a
 * caller can mount it unconditionally beside its form.
 *
 * @deprecated Since 0.2.0: use `Progress value=… eta=…`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function TransferProgress({
  state,
  name,
  className = '',
}: {
  state: TransferState | null;
  name?: string;
  className?: string;
}) {
  if (!state) return null;
  const sentence = transferSentence(state, name);
  const determinate = state.phase === 'uploading' && state.total > 0;
  return (
    <div className={`relative space-y-1 min-w-0 ${className}`}>
      <p className="text-xs text-ink-muted tabular-nums break-words">{sentence}</p>
      {/* The phase is announced once; the byte count is not read out on every event. */}
      <span className="sr-only" role="status">
        {state.phase === 'storing' ? 'Saving to storage' : name ? `Uploading ${name}` : 'Uploading'}
      </span>
      {determinate ? (
        <progress
          className="w-full h-1"
          max={state.total}
          value={Math.min(state.loaded, state.total)}
          aria-label={name ? `Upload of ${name}` : 'Upload progress'}
          aria-valuetext={sentence}
        />
      ) : (
        <progress className="w-full h-1" aria-label={name ? `Upload of ${name}` : 'Upload progress'} aria-valuetext={sentence} />
      )}
    </div>
  );
}
