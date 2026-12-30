import { Button, useNotice } from '@iluisa/strata/kit';

// The app root mounts one ToastRegion (Get started, step 5); any component
// under it raises toasts with useNotice.
export default function RunActions() {
  const notice = useNotice();
  return (
    <div className="flex gap-2">
      <Button onClick={() => notice.success('Token revoked', { undo: async () => {} })}>
        Success
      </Button>
      <Button onClick={() => notice.info('Queued behind 2 runs')}>Info</Button>
      <Button onClick={() => notice.failure(new Error('The deploy could not start.'))}>
        Failure
      </Button>
    </div>
  );
}
