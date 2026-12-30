import { Button, StateMessage } from '@iluisa/strata/kit';

export default function Kinds() {
  return (
    <div className="grid grid-cols-2 gap-x-10 gap-y-8">
      <StateMessage
        kind="empty"
        what="No buckets yet."
        why="Buckets hold the objects this organization stores."
        action={
          <Button size="sm" variant="secondary">
            Create bucket
          </Button>
        }
      />
      <StateMessage kind="empty-filtered" what="No runs match these filters." onClear={() => {}} />
      <StateMessage
        kind="error"
        error={new Error('The runs could not be read.')}
        onRetry={() => {}}
      />
      <StateMessage
        kind="denied"
        what="You cannot see this project's secrets."
        why="Secrets are visible to project admins."
      />
      <StateMessage
        kind="unconfigured"
        what="Object storage is not set up."
        why="Connect an S3-compatible store to keep artifacts."
      />
      <StateMessage kind="off" what="Secret scanning is off." who="an org admin" />
    </div>
  );
}
