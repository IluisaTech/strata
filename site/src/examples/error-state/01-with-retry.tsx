import { ErrorState } from '@iluisa/strata/kit';

export default function WithRetry() {
  return (
    <ErrorState
      error={new Error('The bucket could not be read: permission denied.')}
      onRetry={() => {}}
    />
  );
}
