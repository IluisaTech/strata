import { KitProvider, StatTile, useKit, type KitState } from '@iluisa/strata/kit';

const STATES: KitState[] = ['ready', 'loading', 'empty', 'error', 'denied'];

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
      <div className="grid grid-cols-5 gap-3" data-states-matrix>
        {STATES.map((s) => (
          <div key={s} className="grid min-w-0 grid-rows-[auto_1fr] gap-1.5">
            <div className="font-mono text-xs text-ink-muted">state="{s}"</div>
            <StatTile
              label="Spend, this month"
              value="$1,240"
              state={s}
              error={new Error('Billing is not answering.')}
              onRetry={() => {}}
            />
          </div>
        ))}
      </div>
    </KitProvider>
  );
}
