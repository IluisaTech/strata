import { Button, ErrorState } from '@iluisa/strata/kit';

export default function LeadAndASecondWayOut() {
  return (
    <ErrorState
      lead="The board could not be read."
      error={new Error('It may have been moved or deleted.')}
      onRetry={() => {}}
      secondary={<Button variant="ghost" size="sm">All boards</Button>}
    />
  );
}
