import {
  Button,
  KeyValue,
  KeyValues,
  KitProvider,
  Section,
  useKit,
  type KitState,
} from '@iluisa/strata/kit';

const STATES: KitState[] = ['ready', 'loading', 'refreshing', 'empty', 'error', 'denied'];

// Loading keeps the real title; empty, error and denied replace the content.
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
      <div className="grid grid-cols-2 gap-x-8 gap-y-6" data-states-matrix>
        {STATES.map((s) => (
          <div key={s} className="min-w-0 space-y-1.5">
            <div className="font-mono text-xs text-ink-muted">state="{s}"</div>
            <Section
              title="Members"
              count={s === 'ready' || s === 'refreshing' ? 3 : undefined}
              description="Who can sign in to this organization."
              actions={<Button size="sm">Invite</Button>}
              state={s}
              error={new Error('The members could not be read.')}
              onRetry={() => {}}
              empty="No members yet."
            >
              <KeyValues variant="rows">
                <KeyValue label="Admins">Ada Lovelace</KeyValue>
                <KeyValue label="Members">Grace Hopper, Lee Wong</KeyValue>
              </KeyValues>
            </Section>
          </div>
        ))}
      </div>
    </KitProvider>
  );
}
