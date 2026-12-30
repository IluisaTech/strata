import { Button, Progress, formatTransferBytes, useTransferProgress } from '@iluisa/strata/kit';

const TOTAL = 52_428_800;

export default function WithUseTransferProgress() {
  const { state, handlers, reset } = useTransferProgress();
  // An upload call takes `handlers` (onProgress, onPhase); these buttons stand in for it.
  const storing = state?.phase === 'storing';
  const known = !!state && state.total > 0 && !storing;
  return (
    <div className="page-content-read space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => handlers.onProgress(TOTAL / 4, TOTAL)}>
          Sent a quarter
        </Button>
        <Button size="sm" onClick={() => handlers.onProgress(TOTAL, TOTAL)}>
          Sent all
        </Button>
        <Button size="sm" onClick={() => handlers.onPhase('storing')}>
          Server storing
        </Button>
        <Button size="sm" variant="ghost" onClick={reset}>
          Reset
        </Button>
      </div>
      {state ? (
        <Progress
          label={
            storing ? 'Saving weights.safetensors to storage' : 'Uploading weights.safetensors'
          }
          value={known ? Math.round((state.loaded / state.total) * 100) : undefined}
          eta={
            known
              ? `${formatTransferBytes(state.loaded)} of ${formatTransferBytes(state.total)}`
              : undefined
          }
        />
      ) : (
        <p className="text-small text-ink-muted">Nothing is uploading.</p>
      )}
    </div>
  );
}
