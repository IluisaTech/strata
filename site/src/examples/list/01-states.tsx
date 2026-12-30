import {
  Button,
  KitProvider,
  List,
  useKit,
  type KitState,
  type ListItem,
} from '@iluisa/strata/kit';

const items: ListItem[] = [
  {
    id: 'a',
    title: 'Approve deploy to prod',
    meta: 'payments · requested by Ada',
    tone: 'warning',
    href: '#/',
    action: <Button size="sm">Review</Button>,
  },
  {
    id: 'b',
    title: 'Credentials expire in 6 days',
    meta: 'registry-pull',
    tone: 'danger',
    href: '#/',
  },
];

const STATES: KitState[] = ['ready', 'loading', 'refreshing', 'stale', 'empty', 'error', 'denied'];

// The list draws every state in its own frame.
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
            <List
              label={`Needs you (${s})`}
              preset="attention"
              items={s === 'empty' ? [] : items}
              state={s}
              error={new Error('The inbox could not be read.')}
              onRetry={() => {}}
              placeholderRows={2}
              empty="Nothing needs you."
            />
          </div>
        ))}
      </div>
    </KitProvider>
  );
}
