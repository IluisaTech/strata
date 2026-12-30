import { createContext, useContext, useEffect, useId, useState, useSyncExternalStore } from 'react';
import { Clock, RefreshCw } from 'lucide-react';
import { Button } from './Button.js';
import { useKit, useKitTiming } from './KitProvider.js';

// Several loading states can be on a page; only the oldest late one speaks.
const queue: string[] = [];
const watchers = new Set<() => void>();
const watch = (watcher: () => void) => { watchers.add(watcher); return () => { watchers.delete(watcher); }; };
const first = () => queue[0];
const notify = () => watchers.forEach((watcher) => watcher());

/** Around an inert placeholder, whose own offer could not be pressed. */
export const Silenced = createContext(false);

/** Whether this loading state should now offer to send the unanswered reads again. */
export function useStillLoading(): boolean {
  const { reads } = useKit();
  const { stillLoadingAfterMs } = useKitTiming();
  const id = useId();
  const [waiting, setWaiting] = useState(false);
  const oldest = useSyncExternalStore(watch, first, first);
  const offered = !useContext(Silenced) && !!reads;

  useEffect(() => {
    if (!offered) return undefined;
    let poll: ReturnType<typeof setInterval> | undefined;
    const late = setTimeout(() => {
      queue.push(id);
      notify();
      const read = () => setWaiting(reads!.waiting());
      read();
      poll = setInterval(read, 1000);
    }, stillLoadingAfterMs);
    return () => {
      clearTimeout(late);
      clearInterval(poll);
      const at = queue.indexOf(id);
      if (at >= 0) { queue.splice(at, 1); notify(); }
    };
  }, [id, offered, stillLoadingAfterMs]);

  return waiting && oldest === id;
}

/** A row the height of a placeholder row, ruled off like one. */
export function StillLoading() {
  const { reads, strings } = useKit();
  return (
    <div role="status" data-still-loading className="flex h-9 items-center gap-2 border-b border-edge text-sm last:border-b-0">
      <Clock className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
      <span className="text-ink">{strings.stillLoading}</span>
      <Button size="sm" onClick={() => reads?.resend()}>
        <RefreshCw className="mr-1.5 inline-block h-3 w-3 align-[-0.125em]" aria-hidden />{strings.tryAgain}
      </Button>
    </div>
  );
}
