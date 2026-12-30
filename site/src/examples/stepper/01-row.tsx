import { Stepper } from '@iluisa/strata/kit';

export default function Row() {
  return (
    <Stepper
      label="New environment"
      current="details"
      steps={[
        { id: 'source', label: 'Source' },
        { id: 'details', label: 'Details' },
        { id: 'review', label: 'Review' },
      ]}
    />
  );
}
