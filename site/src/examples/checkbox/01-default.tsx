import { useState } from 'react';
import { Checkbox } from '@iluisa/strata/kit';

export default function Default() {
  const [review, setReview] = useState(true);
  const [checks, setChecks] = useState(false);
  return (
    <div className="page-content-read space-y-3">
      <Checkbox
        checked={review}
        onChange={setReview}
        label="Require a review"
        help="Before a branch can merge."
      />
      <Checkbox checked={checks} onChange={setChecks} label="Require checks to pass" />
    </div>
  );
}
