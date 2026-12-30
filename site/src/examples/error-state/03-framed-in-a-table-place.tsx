import { ErrorState } from '@iluisa/strata/kit';

export default function FramedInATablePlace() {
  return (
    <ErrorState
      framed
      error={new Error('The events could not be read.')}
      traceId="4bf92f3577b34da6a3ce929d0e0e4736"
      onRetry={() => {}}
    />
  );
}
