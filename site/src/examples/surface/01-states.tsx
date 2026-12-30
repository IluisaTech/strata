import {
  Button,
  KeyValue,
  KeyValues,
  KitProvider,
  StatusTag,
  Surface,
  useKit,
  type KitState,
} from '@iluisa/strata/kit';

const STATES: KitState[] = ['ready', 'loading', 'refreshing', 'empty', 'error', 'denied'];

// The box hands its state to the kit components inside, and draws
// empty, error and denied in its own frame.
// The matrix shows the loading shape at once; a page keeps the 1 s delay.
export default function States() {
  const kit = useKit();
  return (
    <KitProvider
      value={{
        ...kit,
        timing: { loadingDelayMs: 0, progressAfterMs: 1e9, backgroundAfterMs: 1e9 },
      }}
    >
      <div className="grid grid-cols-2 gap-x-6 gap-y-5" data-states-matrix>
        {STATES.map((s) => (
          <div key={s} className="min-w-0 space-y-1.5">
            <div className="font-mono text-xs text-ink-muted">state="{s}"</div>
            <Surface
              title="GPU pool"
              status={
                s === 'ready' || s === 'loading' || s === 'refreshing' ? (
                  <StatusTag state="ready" />
                ) : undefined
              }
              actions={<Button size="sm">Resize</Button>}
              state={s}
              error={new Error('The pool could not be read.')}
              onRetry={() => {}}
              empty="No nodes in this pool."
            >
              <KeyValues variant="rows">
                <KeyValue label="Nodes">8 × H100</KeyValue>
                <KeyValue label="Queued">2 runs</KeyValue>
              </KeyValues>
            </Surface>
          </div>
        ))}
      </div>
    </KitProvider>
  );
}
