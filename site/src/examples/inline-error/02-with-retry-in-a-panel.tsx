import { InlineError, Surface } from '@iluisa/strata/kit';

export default function WithRetryInAPanel() {
  return (
    <Surface className="page-content-read">
      <div className="text-sm font-semibold text-ink">Requests</div>
      <InlineError
        className="mt-2"
        error={new Error('The chart could not be read.')}
        onRetry={() => {}}
      />
    </Surface>
  );
}
