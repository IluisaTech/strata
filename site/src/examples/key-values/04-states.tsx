import { KeyValue, KeyValues, KitProvider, useKit, type KitState } from '@iluisa/strata/kit';

const STATES: KitState[] = ['ready', 'loading', 'empty', 'error', 'denied'];

// Loading keeps the labels and draws a bar for each value.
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
      <div className="grid grid-cols-2 gap-x-8 gap-y-5" data-states-matrix>
        {STATES.map((s) => (
          <div key={s} className="min-w-0 space-y-1.5">
            <div className="font-mono text-xs text-ink-muted">state="{s}"</div>
            <KeyValues
              variant="rows"
              state={s}
              error={new Error('The cluster could not be read.')}
              onRetry={() => {}}
              empty="No facts recorded."
            >
              <KeyValue label="Region">us-east</KeyValue>
              <KeyValue label="Owner">Platform team</KeyValue>
              <KeyValue label="Replicas">3 of 3</KeyValue>
            </KeyValues>
          </div>
        ))}
      </div>
    </KitProvider>
  );
}
